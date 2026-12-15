import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Cota, DiagnosticoDoProvedor, ModeloDoAgy } from '@gc/compartilhado';
import {
  ErroDeIA,
  agoraIso,
  type Chamada,
  type Ouvinte,
  type ProvedorDeIA,
  type Resposta,
} from './provedor.ts';

/** Texto de reserva, caso as amostras reais não estejam por perto. */
const TEXTO_DE_RESERVA = [
  'A chuva começou antes de ela chegar ao fim da rua, fina e persistente, do tipo que não molha de uma vez e por isso ninguém tem pressa de fugir.',
  '— Você veio — disse ele, sem se virar.',
  '— Eu disse que viria.',
  'Ele guardou o silêncio por mais um instante, como quem confere se o chão aguenta o peso de uma frase. Lá embaixo, um carro passou devagar e levou consigo a luz amarela do poste.',
  '* * *',
  'Na manhã seguinte, a casa tinha o cheiro de café requentado. Ninguém falou do que tinha sido dito, e talvez fosse essa a maneira de os dois continuarem ali.',
].join('\n\n');

export interface OpcoesDoFalso {
  /** Pausa entre os trechos. Zero nos testes; ~20 ms imita a velocidade do Sonnet. */
  msPorTrecho?: number;
  /** Pasta com as amostras reais (`planejamento/amostras/textos`). */
  pastaDeAmostras?: string;
  /** Para testar sem relógio de verdade. */
  esperar?: (ms: number) => Promise<void>;
}

const PALAVRAS_POR_MINUTO_DO_SONNET = 2000;
const CARACTERES_POR_PALAVRA = 6;

/**
 * Cria um valor de exemplo que passa no esquema JSON dado (só os recursos que os esquemas do app
 * usam). `indice` é a posição do item numa lista: assim três sugestões saem diferentes entre si.
 */
export function exemploDoEsquema(esquema: unknown, indice = 0): unknown {
  if (typeof esquema !== 'object' || esquema === null) return 'exemplo';
  const s = esquema as Record<string, unknown>;
  if (Array.isArray(s.enum) && s.enum.length > 0) return s.enum[indice % s.enum.length];
  if (s.const !== undefined) return s.const;
  const tipo: unknown = Array.isArray(s.type) ? (s.type as unknown[])[0] : s.type;
  switch (tipo) {
    case 'object': {
      const propriedades = (s.properties ?? {}) as Record<string, unknown>;
      const resultado: Record<string, unknown> = {};
      for (const [nome, sub] of Object.entries(propriedades))
        resultado[nome] = exemploDoEsquema(sub, indice);
      return resultado;
    }
    case 'array': {
      const minimo = typeof s.minItems === 'number' ? s.minItems : 1;
      return Array.from({ length: Math.max(1, minimo) }, (_, posicao) =>
        exemploDoEsquema(s.items, posicao),
      );
    }
    case 'integer':
      return typeof s.minimum === 'number' ? s.minimum : 1;
    case 'number':
      return typeof s.minimum === 'number' ? s.minimum : 0.5;
    case 'boolean':
      return true;
    case 'null':
      return null;
    default:
      return typeof s.minLength === 'number' && s.minLength > 7
        ? 'x'.repeat(s.minLength)
        : `Exemplo da IA de teste${indice > 0 ? ` ${indice + 1}` : ''}`;
  }
}

/**
 * A IA de mentira: sem cota, sem programa, sem internet. Devolve trechos das amostras reais e
 * obedece a marcas escritas no pedido (04_ia.md, seção 5): `#erro:cota`, `#erro:corte`,
 * `#erro:tempo`, `#erro:login`, `#erro:formato` e `#lento`.
 */
export class ProvedorFalso implements ProvedorDeIA {
  readonly id = 'falso' as const;

  private usado = 0.05;
  private texto: string | undefined;

  constructor(private readonly opcoes: OpcoesDoFalso = {}) {}

  diagnosticar(): Promise<DiagnosticoDoProvedor> {
    return Promise.resolve({
      provedor: 'falso',
      encontrado: true,
      versao: 'teste',
      login: 'ok',
      usaPlano: 'sim',
      verificadoEm: agoraIso(),
    });
  }

  listarModelos(): Promise<ModeloDoAgy[]> {
    return Promise.resolve([]);
  }

  consultarCota(): Promise<Cota | null> {
    return Promise.resolve(this.cota());
  }

  private cota(): Cota {
    return {
      provedor: 'falso',
      janelas: [
        {
          nome: 'cinco_horas',
          usado: this.usado,
          renovaEm: new Date(Date.now() + 3 * 3600_000).toISOString(),
        },
      ],
      atualizadaEm: agoraIso(),
    };
  }

  private async carregarTexto(): Promise<string> {
    if (this.texto !== undefined) return this.texto;
    const pasta =
      this.opcoes.pastaDeAmostras ??
      join(dirname(fileURLToPath(import.meta.url)), '../../../../planejamento/amostras/textos');
    let texto = '';
    for (const nome of ['claude_sonnet_capitulo_gigante.md', 'claude_sonnet_abertura.md']) {
      texto = await fs.readFile(join(pasta, nome), 'utf8').catch(() => '');
      if (texto.trim()) break;
    }
    // Só a prosa: sem títulos nem comentários do arquivo de amostra.
    texto = texto
      .split(/\r?\n/)
      .filter((linha) => !linha.startsWith('#') && !linha.startsWith('>'))
      .join('\n')
      .trim();
    this.texto = texto.length > 200 ? texto : TEXTO_DE_RESERVA;
    return this.texto;
  }

  private async esperar(ms: number): Promise<void> {
    if (ms <= 0) return;
    await (this.opcoes.esperar?.(ms) ?? new Promise<void>((resolver) => setTimeout(resolver, ms)));
  }

  async executar(chamada: Chamada, ouvinte: Ouvinte, sinal: AbortSignal): Promise<Resposta> {
    const pedido = `${chamada.sistema}\n${chamada.mensagem}`;
    const inicio = Date.now();
    const msPorTrecho = (this.opcoes.msPorTrecho ?? 0) * (pedido.includes('#lento') ? 20 : 1);

    const cancelado = () => {
      if (sinal.aborted) throw new ErroDeIA('CANCELADO', 'A chamada foi cancelada.');
    };
    cancelado();

    if (pedido.includes('#erro:login'))
      throw new ErroDeIA('SEM_LOGIN', 'A IA de teste está sem login.');
    if (pedido.includes('#erro:tempo')) {
      throw new ErroDeIA('TEMPO_ESGOTADO', 'A IA de teste demorou demais.');
    }

    this.usado = Math.min(1, this.usado + 0.01);
    ouvinte.aoAtualizarCota(this.cota());

    if (pedido.includes('#erro:cota')) {
      this.usado = 1;
      const cota = this.cota();
      ouvinte.aoAtualizarCota(cota);
      throw new ErroDeIA('COTA_ESGOTADA', 'A cota da IA de teste acabou.', {
        renovaEm: cota.janelas[0]?.renovaEm ?? new Date(Date.now() + 3600_000).toISOString(),
      });
    }

    ouvinte.aoPensar();
    await this.esperar(msPorTrecho * 5);
    cancelado();

    // Tarefa estruturada: um JSON de exemplo que passa no esquema.
    if (chamada.esquema) {
      const exemplo = pedido.includes('#erro:formato')
        ? { invalido: true }
        : exemploDoEsquema(chamada.esquema);
      const texto = JSON.stringify(exemplo);
      return {
        texto,
        estruturado: exemplo,
        tokens: {
          entrada: Math.ceil(pedido.length / 4),
          saida: Math.ceil(texto.length / 4),
          cacheLido: 0,
        },
        segundos: (Date.now() - inicio) / 1000,
        modeloReal: 'ia-de-teste',
      };
    }

    // Prosa: o tamanho pedido (ou um parágrafo curto), em pedaços de 2 a 8 caracteres.
    const base = await this.carregarTexto();
    const alvo = chamada.palavrasAlvo
      ? chamada.palavrasAlvo * CARACTERES_POR_PALAVRA
      : Math.min(base.length, 220);
    let texto = '';
    while (texto.length < alvo) texto += `${texto ? '\n\n' : ''}${base}`;
    texto = texto.slice(0, alvo);
    const corte = pedido.includes('#erro:corte');

    const limite = corte ? Math.floor(texto.length / 2) : texto.length;
    let emitido = '';
    let posicao = 0;
    let contador = 0;
    while (posicao < limite) {
      cancelado();
      const tamanho = 2 + ((contador++ * 5) % 7); // 2 a 8, sem sorteio: o teste fica repetível
      const trecho = texto.slice(posicao, Math.min(limite, posicao + tamanho));
      posicao += trecho.length;
      emitido += trecho;
      ouvinte.aoReceberTexto(trecho);
      await this.esperar(msPorTrecho);
    }

    if (corte) {
      throw new ErroDeIA('RESPOSTA_CORTADA', 'A IA de teste parou no meio.', {
        textoParcial: emitido,
      });
    }
    return {
      texto: emitido,
      tokens: {
        entrada: Math.ceil(pedido.length / 4),
        saida: Math.ceil(emitido.length / 4),
        cacheLido: 0,
      },
      segundos: (Date.now() - inicio) / 1000,
      modeloReal: 'ia-de-teste',
    };
  }
}

/** Quanto tempo o Sonnet levaria para escrever tantas palavras (para dar o ritmo ao falso). */
export function msPorTrechoParecidoComOSonnet(): number {
  const caracteresPorMinuto = PALAVRAS_POR_MINUTO_DO_SONNET * CARACTERES_POR_PALAVRA;
  return Math.round(60_000 / (caracteresPorMinuto / 5));
}
