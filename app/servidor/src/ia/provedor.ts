import type {
  CodigoDeErroDeIA,
  Cota,
  DiagnosticoDoProvedor,
  ModeloDoAgy,
  Provedor,
} from '@gc/compartilhado';

/** Erro de uma chamada de IA, com o código que o app entende (04_ia.md, seção 6). */
export class ErroDeIA extends Error {
  constructor(
    public readonly codigo: CodigoDeErroDeIA,
    mensagem: string,
    public readonly detalhes: { renovaEm?: string; textoParcial?: string } = {},
  ) {
    super(mensagem);
    this.name = 'ErroDeIA';
  }
}

export type EsforcoDaChamada = 'baixo' | 'medio' | 'alto';

export interface Chamada {
  /** O que vai para o programa (`--model`), por exemplo `sonnet`. */
  modelo: string;
  /** Camadas fixas: papel, guia e regras (camadas 1 a 3). */
  sistema: string;
  /** O resto do pedido (camadas 4 a 10), com a tarefa por último. */
  mensagem: string;
  /** JSON Schema, se a tarefa for estruturada. */
  esquema?: object;
  esforco?: EsforcoDaChamada;
  limites: { totalMs: number; semSaidaMs: number };
  /** Pasta do trabalho: o `claude` grava aqui o arquivo de instruções (`sistema.txt`). */
  pastaDoTrabalho: string;
  /** Só a IA de teste usa: quantas palavras escrever. */
  palavrasAlvo?: number;
}

export interface Ouvinte {
  aoReceberTexto(trecho: string): void;
  aoPensar(): void;
  aoAtualizarCota(cota: Cota): void;
}

export interface Resposta {
  texto: string;
  /** Validado depois com zod, por quem pediu. */
  estruturado?: unknown;
  tokens: { entrada: number; saida: number; cacheLido: number };
  segundos: number;
  modeloReal: string;
  /** `agy`: a conversa que o programa guardou (o app apaga). */
  idDaConversa?: string;
  /** `claude`: de onde vem o acesso (deve ser `none`). */
  origemDaChave?: string;
}

export interface ProvedorDeIA {
  id: Provedor;
  diagnosticar(): Promise<DiagnosticoDoProvedor>;
  listarModelos(): Promise<ModeloDoAgy[]>;
  /** `null`: não dá para saber sem chamar. */
  consultarCota(): Promise<Cota | null>;
  executar(chamada: Chamada, ouvinte: Ouvinte, sinal: AbortSignal): Promise<Resposta>;
}

/** Limites de tempo da seção 7: 5 minutos sem nenhum evento, ou 20 minutos no total. */
export const LIMITES_PADRAO = { totalMs: 20 * 60_000, semSaidaMs: 5 * 60_000 } as const;

export const ESFORCO_DO_CLAUDE: Record<EsforcoDaChamada, string> = {
  baixo: 'low',
  medio: 'medium',
  alto: 'high',
};

export function agoraIso(data: Date = new Date()): string {
  return data.toISOString();
}
