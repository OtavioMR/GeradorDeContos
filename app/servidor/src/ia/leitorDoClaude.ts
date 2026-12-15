import type { Cota, JanelaDeCota } from '@gc/compartilhado';
import { ErroDeIA, type Ouvinte, type Resposta } from './provedor.ts';

type Objeto = Record<string, unknown>;

const ehObjeto = (valor: unknown): valor is Objeto =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);
const numero = (valor: unknown): number => (typeof valor === 'number' ? valor : 0);

/** Converte `resetsAt` (segundos desde 1970) em data e hora. */
function renovacao(valor: unknown): string | undefined {
  return typeof valor === 'number' ? new Date(valor * 1000).toISOString() : undefined;
}

/** Lê o evento `rate_limit_event` do `claude` (04_ia.md, seção 3.2). */
export function lerCotaDoClaude(info: unknown, agora: Date = new Date()): Cota | undefined {
  if (!ehObjeto(info)) return undefined;
  const janelas: JanelaDeCota[] = [];
  const todas = ehObjeto(info.unifiedWindows) ? info.unifiedWindows : {};
  for (const [chave, nome] of [
    ['five_hour', 'cinco_horas'],
    ['seven_day', 'semana'],
  ] as const) {
    const janela = todas[chave];
    if (!ehObjeto(janela) || typeof janela.utilization !== 'number') continue;
    const renovaEm = renovacao(janela.resetsAt);
    janelas.push({
      nome,
      usado: Math.min(1, Math.max(0, janela.utilization)),
      ...(renovaEm ? { renovaEm } : {}),
    });
  }
  if (janelas.length === 0) return undefined;
  return { provedor: 'claude', janelas, atualizadaEm: agora.toISOString() };
}

/**
 * Lê a saída do `claude` (uma linha JSON por evento). Eventos que o app não conhece são
 * ignorados sem erro: versões novas do programa podem trazer eventos novos.
 */
export class LeitorDoClaude {
  modeloReal = '';
  versao = '';
  origemDaChave: string | undefined;
  /** Texto recebido ao vivo. O texto oficial é o `result`. */
  textoAoVivo = '';
  cota: Cota | undefined;
  /** O programa avisou que a cota acabou (`rate_limit_event` que não é `allowed`). */
  cotaEsgotada = false;
  linhasIgnoradas = 0;

  private resultado: Objeto | undefined;
  private readonly ouvinte: Ouvinte;
  private readonly agora: () => Date;
  private pensando = false;

  constructor(ouvinte: Ouvinte, agora: () => Date = () => new Date()) {
    this.ouvinte = ouvinte;
    this.agora = agora;
  }

  get terminou(): boolean {
    return this.resultado !== undefined;
  }

  /** Processa uma linha. Quem chama confere `origemDaChave` depois do `init`. */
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

    switch (evento.type) {
      case 'system':
        if (evento.subtype === 'init') {
          this.modeloReal = typeof evento.model === 'string' ? evento.model : '';
          this.versao =
            typeof evento.claude_code_version === 'string' ? evento.claude_code_version : '';
          this.origemDaChave =
            typeof evento.apiKeySource === 'string' ? evento.apiKeySource : undefined;
        }
        break;
      case 'stream_event':
        this.lerEventoDeFluxo(evento.event);
        break;
      case 'rate_limit_event':
        this.lerLimite(evento.rate_limit_info);
        break;
      case 'result':
        this.resultado = evento;
        break;
      default:
        break;
    }
  }

  private lerEventoDeFluxo(evento: unknown): void {
    if (!ehObjeto(evento)) return;
    if (evento.type === 'content_block_start' && ehObjeto(evento.content_block)) {
      if (evento.content_block.type === 'thinking') this.avisarQuePensa();
      return;
    }
    if (evento.type !== 'content_block_delta' || !ehObjeto(evento.delta)) return;
    const delta = evento.delta;
    if (delta.type === 'text_delta' && typeof delta.text === 'string') {
      this.pensando = false;
      this.textoAoVivo += delta.text;
      this.ouvinte.aoReceberTexto(delta.text);
    } else if (delta.type === 'thinking_delta') {
      this.avisarQuePensa();
    }
  }

  private avisarQuePensa(): void {
    if (this.pensando) return;
    this.pensando = true;
    this.ouvinte.aoPensar();
  }

  private lerLimite(info: unknown): void {
    const cota = lerCotaDoClaude(info, this.agora());
    if (cota) {
      this.cota = cota;
      this.ouvinte.aoAtualizarCota(cota);
    }
    // `allowed_warning` (perto do limite) ainda deixa escrever; só `rejected` ou parecido para.
    if (ehObjeto(info) && typeof info.status === 'string' && !info.status.startsWith('allowed')) {
      this.cotaEsgotada = true;
    }
  }

  /** O que sobrou do pedido quando a chamada acabou. Lança `ErroDeIA` se não deu certo. */
  concluir(segundos: number): Resposta {
    const resultado = this.resultado;
    if (!resultado) {
      if (this.cotaEsgotada) {
        throw new ErroDeIA('COTA_ESGOTADA', 'A cota do Claude acabou.', this.detalhesDaCota());
      }
      throw new ErroDeIA(
        this.textoAoVivo ? 'RESPOSTA_CORTADA' : 'RESPOSTA_VAZIA',
        'O Claude terminou sem entregar a resposta.',
        { textoParcial: this.textoAoVivo },
      );
    }

    const texto = typeof resultado.result === 'string' ? resultado.result : '';
    if (resultado.is_error === true) throw this.classificarErro(resultado, texto);
    if (this.cotaEsgotada) {
      throw new ErroDeIA('COTA_ESGOTADA', 'A cota do Claude acabou.', this.detalhesDaCota());
    }

    const estruturado = resultado.structured_output;
    if (texto.trim() === '' && estruturado === undefined) {
      throw new ErroDeIA('RESPOSTA_VAZIA', 'O Claude respondeu sem texto.');
    }
    if (resultado.stop_reason === 'max_tokens') {
      throw new ErroDeIA('RESPOSTA_CORTADA', 'A resposta do Claude foi cortada.', {
        textoParcial: texto,
      });
    }

    const uso = ehObjeto(resultado.usage) ? resultado.usage : {};
    return {
      texto,
      ...(estruturado !== undefined ? { estruturado } : {}),
      tokens: {
        entrada: numero(uso.input_tokens) + numero(uso.cache_creation_input_tokens),
        saida: numero(uso.output_tokens),
        cacheLido: numero(uso.cache_read_input_tokens),
      },
      segundos,
      modeloReal: this.modeloReal,
      ...(this.origemDaChave !== undefined ? { origemDaChave: this.origemDaChave } : {}),
    };
  }

  private detalhesDaCota(): { renovaEm?: string } {
    const renovaEm = this.cota?.janelas.find((janela) => janela.usado >= 1)?.renovaEm;
    return renovaEm ? { renovaEm } : {};
  }

  private classificarErro(resultado: Objeto, texto: string): ErroDeIA {
    const status = resultado.api_error_status;
    const mensagem = texto || 'O Claude devolveu um erro.';
    const minuscula = mensagem.toLowerCase();
    if (status === 429 || /rate.?limit|usage limit|limit reached|quota/.test(minuscula)) {
      return new ErroDeIA('COTA_ESGOTADA', mensagem, this.detalhesDaCota());
    }
    if (status === 529 || status === 503 || minuscula.includes('overloaded')) {
      return new ErroDeIA('SOBRECARGA', mensagem);
    }
    if (
      status === 401 ||
      /not logged in|please run \/login|authenticat|invalid api key|oauth/.test(minuscula)
    ) {
      return new ErroDeIA('SEM_LOGIN', mensagem);
    }
    if (resultado.stop_reason === 'refusal') return new ErroDeIA('RECUSA', mensagem);
    return new ErroDeIA('DESCONHECIDO', mensagem);
  }
}
