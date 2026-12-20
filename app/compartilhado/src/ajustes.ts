/** Os ajustes rápidos, com a instrução que vai no pedido (04_ia.md, seção 11.6). */
export const AJUSTES_RAPIDOS = {
  mais_dialogo: {
    instrucao:
      'Transforme parte da narração em conversa: mais falas, com interrupções e subtexto, sem mudar os acontecimentos.',
    fator: 1,
  },
  mais_emocao: {
    instrucao:
      'Aprofunde as reações pelos gestos, pela voz e pelo corpo. Não explique os sentimentos.',
    fator: 1,
  },
  mais_romance: {
    instrucao:
      'Aumente a tensão romântica: proximidade, olhares, pequenos cuidados, o que eles quase dizem.',
    fator: 1,
  },
  mais_tensao: {
    instrucao:
      'Aumente o que está em jogo: silêncios, decisões difíceis, frases mais curtas nos momentos de pico.',
    fator: 1,
  },
  mais_leve: {
    instrucao: 'Alivie o tom com humor e momentos cotidianos, sem apagar o conflito.',
    fator: 1,
  },
  mais_longo: {
    instrucao:
      'Desenvolva as cenas com mais ação, diálogo e detalhes com função. Não repita informação. Meta: +30%.',
    fator: 1.3,
  },
  mais_curto: {
    instrucao:
      'Enxugue repetições e descrições sem função. Preserve os acontecimentos e as falas importantes. Meta: −25%.',
    fator: 0.75,
  },
} as const;

export type IdDoAjuste = keyof typeof AJUSTES_RAPIDOS;
export const IDS_DOS_AJUSTES = Object.keys(AJUSTES_RAPIDOS) as [IdDoAjuste, ...IdDoAjuste[]];

/** As ações do menu de seleção do texto (04_ia.md, tarefa `reescrever_trecho`). */
export const ACOES_DE_TRECHO = {
  reescrever: {
    instrucao:
      'Reescreva o trecho com outras palavras e melhor ritmo. Mantenha o que acontece, o que é dito e o ponto de vista.',
    fator: 1,
    pedeInstrucao: false,
  },
  alongar: {
    instrucao:
      'Desenvolva o trecho com mais gesto, diálogo ou detalhe com função, sem repetir informação e sem mudar o que acontece. Meta: cerca de +50%.',
    fator: 1.5,
    pedeInstrucao: false,
  },
  encurtar: {
    instrucao:
      'Enxugue o trecho: corte repetições e descrições sem função. Preserve os acontecimentos e as falas importantes. Meta: cerca de −40%.',
    fator: 0.6,
    pedeInstrucao: false,
  },
  mudar_tom: {
    instrucao: 'Mude o tom do trecho, mantendo o que acontece.',
    fator: 1,
    pedeInstrucao: true,
  },
  mudar_fala: {
    instrucao: 'Mude a fala (ou as falas) do trecho, mantendo o resto como está.',
    fator: 1,
    pedeInstrucao: true,
  },
} as const;

export type IdDaAcaoDeTrecho = keyof typeof ACOES_DE_TRECHO;
export const IDS_DAS_ACOES_DE_TRECHO = Object.keys(ACOES_DE_TRECHO) as [
  IdDaAcaoDeTrecho,
  ...IdDaAcaoDeTrecho[],
];
/** Acima disto o trecho é grande demais para um ajuste rápido. */
export const MAX_PALAVRAS_DO_TRECHO = 1500;
