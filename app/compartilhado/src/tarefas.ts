import type { GrupoDeTarefa } from './esquemas/comuns.ts';
import type { TarefaDeIA } from './esquemas/trabalho.ts';

export interface InfoDaTarefa {
  /** Define a IA e o esforço usados (04_ia.md, seção 2.1). */
  grupo: GrupoDeTarefa;
  /** Duas faixas na fila: uma tarefa longa de cada vez e uma rápida de cada vez. */
  faixa: 'longa' | 'rapida';
  /** A resposta vem num formato JSON fixo (`--json-schema`); senão é prosa. */
  estruturada: boolean;
}

/** As tarefas de IA que já existem (04_ia.md, seção 8). */
export const TAREFAS: Record<TarefaDeIA, InfoDaTarefa> = {
  ideias_de_premissa: { grupo: 'planejamento', faixa: 'rapida', estruturada: true },
  sugerir_opcoes: { grupo: 'leves', faixa: 'rapida', estruturada: true },
  decidir_por_mim: { grupo: 'planejamento', faixa: 'rapida', estruturada: true },
  sugerir_titulos: { grupo: 'leves', faixa: 'rapida', estruturada: true },
  plano_de_cenas: { grupo: 'planejamento', faixa: 'longa', estruturada: true },
  escrever_cena: { grupo: 'escrita', faixa: 'longa', estruturada: false },
  escrever_capitulo_curto: { grupo: 'escrita', faixa: 'longa', estruturada: false },
  continuar: { grupo: 'escrita', faixa: 'longa', estruturada: false },
  localizar_mudanca: { grupo: 'planejamento', faixa: 'longa', estruturada: true },
  reescrever_cena: { grupo: 'escrita', faixa: 'longa', estruturada: false },
  testar_ia: { grupo: 'leves', faixa: 'rapida', estruturada: false },
  criar_personagem: { grupo: 'planejamento', faixa: 'rapida', estruturada: true },
  testar_voz: { grupo: 'escrita', faixa: 'rapida', estruturada: true },
  resumir_personagem: { grupo: 'leves', faixa: 'rapida', estruturada: true },
  sugerir_acontecimentos: { grupo: 'planejamento', faixa: 'rapida', estruturada: true },
  gerar_biblia: { grupo: 'planejamento', faixa: 'longa', estruturada: true },
  refazer_secao_biblia: { grupo: 'planejamento', faixa: 'longa', estruturada: true },
  condensar_biblia: { grupo: 'leves', faixa: 'rapida', estruturada: true },
  sugerir_numero_de_capitulos: { grupo: 'leves', faixa: 'rapida', estruturada: true },
  mapa_de_capitulos: { grupo: 'planejamento', faixa: 'longa', estruturada: true },
  replanejar_capitulo: { grupo: 'planejamento', faixa: 'rapida', estruturada: true },
  replanejar_restante: { grupo: 'planejamento', faixa: 'longa', estruturada: true },
  transformar_em_serie: { grupo: 'planejamento', faixa: 'longa', estruturada: true },
  registrar_continuidade: { grupo: 'continuidade', faixa: 'longa', estruturada: true },
  revisar_capitulo: { grupo: 'revisao', faixa: 'longa', estruturada: true },
  reescrever_trecho: { grupo: 'escrita', faixa: 'rapida', estruturada: false },
  generalizar_preferencia: { grupo: 'leves', faixa: 'rapida', estruturada: true },
  planejar_surpresas: { grupo: 'planejamento', faixa: 'rapida', estruturada: true },
};
