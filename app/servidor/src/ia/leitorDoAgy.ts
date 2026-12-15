import type { Cota, JanelaDeCota, ModeloDoAgy, NomeDaJanelaDeCota } from '@gc/compartilhado';
import { ErroDeIA, type Ouvinte, type Resposta } from './provedor.ts';

type Objeto = Record<string, unknown>;

const ehObjeto = (valor: unknown): valor is Objeto =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);
const numero = (valor: unknown): number => (typeof valor === 'number' ? valor : 0);

/** O id que o `agy` dá às conversas. Conferido antes de ir para `conversations clean`. */
export const PADRAO_DE_ID_DE_CONVERSA =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Lê a saída do `agy` (04_ia.md, seção 4.2). Eventos desconhecidos são ignorados sem erro.
 */
export class LeitorDoAgy {
  modeloReal = '';
  idDaConversa: string | undefined;
  textoAoVivo = '';
  linhasIgnoradas = 0;

  private resultado: Objeto | undefined;
  private readonly ouvinte: Ouvinte;
  private pensando = false;
  private tokensDosPassos = { entrada: 0, saida: 0, cacheLido: 0 };

  constructor(ouvinte: Ouvinte) {
    this.ouvinte = ouvinte;
  }

  get terminou(): boolean {
    return this.resultado !== undefined;
  }

  alimentar(linha: string): void {
    let evento: unknown;
    try {
      evento = JSON.parse(linha);
    } catch {
      this.linhasIgnoradas++;
      return;
    }
    if (!ehObjeto(evento)) {
      this.linhasIgnoradas++;
      return;
    }

    switch (evento.event) {
      case 'init': {
        if (typeof evento.conversation_id === 'string') this.idDaConversa = evento.conversation_id;
        if (ehObjeto(evento.init) && typeof evento.init.model === 'string') {
          this.modeloReal = evento.init.model;
        }
        break;
      }
      case 'step_update':
        this.lerPasso(evento.step_update);
        break;
      case 'result':
        if (ehObjeto(evento.result)) {
          this.resultado = evento.result;
          if (typeof evento.result.conversation_id === 'string') {
            this.idDaConversa = evento.result.conversation_id;
          }
        }
        break;
      default:
        break;
    }
  }

  private lerPasso(passo: unknown): void {
    if (!ehObjeto(passo)) return;
    if (typeof passo.conversation_id === 'string') this.idDaConversa ??= passo.conversation_id;
    const tipo = typeof passo.step_type === 'string' ? passo.step_type : '';

    if (/think|reason/i.test(tipo) && passo.state === 'ACTIVE') {
      if (!this.pensando) {
        this.pensando = true;
        this.ouvinte.aoPensar();
      }
      return;
    }
    if (tipo === 'agent_response' && typeof passo.text_delta === 'string') {
      this.pensando = false;
      this.textoAoVivo += passo.text_delta;
      this.ouvinte.aoReceberTexto(passo.text_delta);
    }
    if (passo.state === 'DONE' && ehObjeto(passo.usage)) {
      this.tokensDosPassos.entrada += numero(passo.usage.input_tokens);
      this.tokensDosPassos.saida += numero(passo.usage.output_tokens);
      this.tokensDosPassos.cacheLido += numero(passo.usage.cache_read_tokens);
    }
  }

  concluir(segundos: number): Resposta {
    const resultado = this.resultado;
    if (!resultado) {
      throw new ErroDeIA(
        this.textoAoVivo ? 'RESPOSTA_CORTADA' : 'RESPOSTA_VAZIA',
        'O Antigravity terminou sem entregar a resposta.',
        { textoParcial: this.textoAoVivo },
      );
    }
    if (resultado.status !== 'SUCCESS') throw classificarErroDoAgy(resultado.error);

    const texto = typeof resultado.response === 'string' ? resultado.response : '';
    const estruturado = resultado.structured_output;
    if (texto.trim() === '' && estruturado === undefined) {
      throw new ErroDeIA('RESPOSTA_VAZIA', 'O Antigravity respondeu sem texto.');
    }

    const uso = ehObjeto(resultado.usage) ? resultado.usage : undefined;
    return {
      texto,
      ...(estruturado !== undefined ? { estruturado } : {}),
      tokens: uso
        ? {
            entrada: numero(uso.input_tokens),
            saida: numero(uso.output_tokens),
            cacheLido: numero(uso.cache_read_tokens),
          }
        : this.tokensDosPassos,
      segundos,
      modeloReal: this.modeloReal,
      ...(this.idDaConversa ? { idDaConversa: this.idDaConversa } : {}),
    };
  }
}

export function classificarErroDoAgy(erro: unknown): ErroDeIA {
  const mensagem =
    typeof erro === 'string' && erro.length > 0
      ? erro
      : ehObjeto(erro) && typeof erro.message === 'string'
        ? erro.message
        : 'O Antigravity devolveu um erro.';
  const minuscula = mensagem.toLowerCase();
  if (/quota|rate.?limit|resource.?exhausted|429|exhausted/.test(minuscula)) {
    return new ErroDeIA('COTA_ESGOTADA', mensagem);
  }
  if (/overloaded|unavailable|503|529/.test(minuscula)) {
    return new ErroDeIA('SOBRECARGA', mensagem);
  }
  if (/unauthenticated|not logged|sign.?in|log.?in|credential|401/.test(minuscula)) {
    return new ErroDeIA('SEM_LOGIN', mensagem);
  }
  if (/refus|safety|blocked/.test(minuscula)) return new ErroDeIA('RECUSA', mensagem);
  return new ErroDeIA('DESCONHECIDO', mensagem);
}

/** `agy models`: uma linha por modelo, com o id e o nome separados por tabulação. */
export function lerModelosDoAgy(texto: string): ModeloDoAgy[] {
  const modelos: ModeloDoAgy[] = [];
  for (const linha of texto.split(/\r?\n/)) {
    const [id, nome] = linha.split('\t');
    if (!id || !nome || /\s/.test(id.trim())) continue;
    modelos.push({ id: id.trim(), nome: nome.trim() });
  }
  return modelos;
}

/**
 * `agy usage`: `Gemini Models<TAB>Five Hour Limit Remaining<TAB>94%<TAB>2026-12-14T06:14:50Z`.
 * O `agy` informa o que RESTA; o app guarda o que foi USADO (04_ia.md, seção 4.3).
 */
export function lerCotaDoAgy(texto: string, agora: Date = new Date()): Cota | null {
  const janelas: JanelaDeCota[] = [];
  for (const linha of texto.split(/\r?\n/)) {
    const [grupo, tipo, restante, renovacao] = linha.split('\t').map((parte) => parte.trim());
    if (!grupo || !tipo || !restante) continue;
    const porcentagem = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(restante);
    if (!porcentagem?.[1]) continue;
    const resta = Number(porcentagem[1].replace(',', '.')) / 100;

    const doGemini = /gemini/i.test(grupo);
    const doClaude = /claude|gpt/i.test(grupo);
    const cinco = /five/i.test(tipo);
    const semana = /week/i.test(tipo);
    if ((!doGemini && !doClaude) || (!cinco && !semana)) continue;

    const nome: NomeDaJanelaDeCota = doGemini
      ? cinco
        ? 'gemini_cinco_horas'
        : 'gemini_semana'
      : cinco
        ? 'claude_agy_cinco_horas'
        : 'claude_agy_semana';
    janelas.push({
      nome,
      usado: Math.min(1, Math.max(0, 1 - resta)),
      ...(renovacao && !Number.isNaN(Date.parse(renovacao)) ? { renovaEm: renovacao } : {}),
    });
  }
  if (janelas.length === 0) return null;
  return { provedor: 'agy', janelas, atualizadaEm: agora.toISOString() };
}
