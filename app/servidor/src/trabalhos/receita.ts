import type { Passo, TarefaDeIA, Trabalho } from '@gc/compartilhado';

/** O que uma receita diz de cada passo antes de começar. */
export interface PassoPlanejado {
  /** "Cena 3 de 8" */
  rotulo: string;
  tarefa: TarefaDeIA;
}

export interface ContextoDoPasso {
  trabalho: Trabalho;
  passo: Passo;
  /** O texto dos passos que já terminaram, pelo número do passo. */
  anteriores: ReadonlyMap<number, string>;
  /** O que este passo já tinha escrito quando foi interrompido (vazio se começa do zero). */
  parcial: string;
}

/** O pedido de um passo, já montado, e como conferir a resposta. */
export interface PedidoDoPasso {
  /** A tarefa que de fato vai ser pedida (`continuar`, quando o passo retoma um parcial). */
  tarefa: TarefaDeIA;
  sistema: string;
  mensagem: string;
  esquema?: object;
  /** O passo não precisa de IA: este já é o resultado (uma cena que não muda). */
  pronto?: string;
  /** Só a IA de teste usa. */
  palavrasAlvo?: number;
  /** Confere a resposta estruturada (zod). Se lançar, o passo falha com `FORMATO_INVALIDO`. */
  validar?: (valor: unknown) => void;
  /** Este passo é prosa e passa pelo pós-processamento. */
  prosa: boolean;
  /** O texto que vem logo antes (a cena anterior): se a IA o repetir no começo, o app corta. */
  sobreposicaoCom?: string;
}

/** Uma receita: a sequência de passos de um tipo de trabalho (02_arquitetura.md, seção 8.1). */
export interface DefinicaoDeReceita {
  passos(trabalho: Trabalho): PassoPlanejado[];
  pedido(contexto: ContextoDoPasso): Promise<PedidoDoPasso>;
  /** Uma frase para o aviso de "pronto" (notificação e Atividade). */
  resumo?(trabalho: Trabalho, textos: ReadonlyMap<number, string>): string;
  /**
   * Chamado depois de cada passo que termina e sempre que o trabalho muda de estado (pausa,
   * cancelamento, falha, fim). É onde a receita guarda o que o trabalho produziu até aqui, para
   * nada ficar só na pasta de trabalhos.
   */
  aoMudar?(trabalho: Trabalho, textos: ReadonlyMap<number, string>): Promise<void>;
}
