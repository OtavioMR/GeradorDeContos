/**
 * Catálogo das perguntas do planejamento (03_dados.md, seção 5.2).
 * A interface desenha os campos a partir daqui, a IA recebe as opções válidas daqui
 * e o pedido mostra as escolhas daqui. Uma pergunta nova é uma linha nova.
 */

export type RodadaDoPlanejamento =
  'conceito' | 'elenco' | 'dinamica' | 'tom' | 'acontecimentos' | 'final' | 'formato';

export type TipoDeCampo = 'opcoes' | 'multipla' | 'escala' | 'texto' | 'numero';

/**
 * O que toda pergunta tem, seja do planejamento (`Campo`), seja da ficha do personagem
 * (`CampoDaFicha`, em `ficha.ts`). As funções de opções, sugestões e decisões usam só isto.
 */
export interface CampoBase {
  id: string;
  rotulo: string;
  dica: string;
  tipo: TipoDeCampo;
  /** Na escala, as 5 posições, da ponta da esquerda para a da direita. */
  opcoes?: readonly string[];
  /** Escala: o que significam as pontas. */
  extremos?: readonly [string, string];
  /** Acrescenta a opção "Misto". */
  permiteMisto?: boolean;
  /** Pode ficar para decidir depois (ex.: o final). */
  permiteEmAberto?: boolean;
}

export interface Campo extends CampoBase {
  rodada: RodadaDoPlanejamento;
  /** Aparece no passo a passo curto da Etapa 1. */
  noContoBasico: boolean;
  etapa: 1 | 2 | 3 | 4;
}

/** As 5 posições das escalas da rodada Tom, de pouco a muito (01_produto.md, seção 5.3). */
export const ESCALA_DO_TOM = ['Quase nada', 'Pouco', 'Na medida', 'Bastante', 'Muito'] as const;

export const CAMPOS = [
  {
    id: 'genero',
    rodada: 'conceito',
    rotulo: 'Gênero',
    dica: 'O tipo de história. Pode misturar mais de um.',
    tipo: 'multipla',
    opcoes: [
      'Romance',
      'Drama familiar',
      'Romance gótico',
      'Suspense',
      'Slice of life',
      'Fantasia',
    ],
    noContoBasico: true,
    etapa: 1,
  },
  {
    id: 'atmosfera',
    rodada: 'conceito',
    rotulo: 'Atmosfera',
    dica: 'O clima que atravessa o conto.',
    tipo: 'opcoes',
    opcoes: ['Melancólica', 'Sombria', 'Aconchegante', 'Leve', 'Tensa'],
    permiteMisto: true,
    noContoBasico: true,
    etapa: 1,
  },
  {
    id: 'onde_e_quando',
    rodada: 'conceito',
    rotulo: 'Onde e quando',
    dica: 'Cidade, época e os ambientes principais.',
    tipo: 'texto',
    noContoBasico: true,
    etapa: 1,
  },
  {
    id: 'ponto_de_vista',
    rodada: 'conceito',
    rotulo: 'Ponto de vista',
    dica: 'Quem conta a história.',
    tipo: 'opcoes',
    opcoes: [
      'Primeira pessoa',
      'Terceira pessoa próxima de um personagem',
      'Alternando entre personagens',
    ],
    noContoBasico: true,
    etapa: 1,
  },
  {
    id: 'tempo_verbal',
    rodada: 'conceito',
    rotulo: 'Tempo verbal',
    dica: 'Passado, como quem lembra, ou presente, como quem vive.',
    tipo: 'opcoes',
    opcoes: ['Passado', 'Presente'],
    noContoBasico: true,
    etapa: 1,
  },
  {
    id: 'como_se_conhecem',
    rodada: 'dinamica',
    rotulo: 'Como se conhecem',
    dica: 'O primeiro encontro, ou de onde já se conheciam antes da história.',
    tipo: 'texto',
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'interesse_primeiro',
    rodada: 'dinamica',
    rotulo: 'Quem demonstra interesse primeiro',
    dica: 'Quem dá o primeiro passo, mesmo sem querer.',
    tipo: 'opcoes',
    opcoes: ['O protagonista', 'O par romântico', 'Os dois ao mesmo tempo'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'primeira_demonstracao',
    rodada: 'dinamica',
    rotulo: 'Primeira demonstração',
    dica: 'Como o interesse aparece pela primeira vez.',
    tipo: 'opcoes',
    opcoes: ['Involuntária', 'Direta', 'Disfarçada'],
    permiteMisto: true,
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'ritmo_romance',
    rodada: 'dinamica',
    rotulo: 'Ritmo do romance',
    dica: 'Quanto tempo até eles admitirem o que sentem.',
    tipo: 'opcoes',
    opcoes: ['Slow burn', 'Rápido', 'Complicado', 'Vai e volta'],
    noContoBasico: true,
    etapa: 1,
  },
  {
    id: 'tipo_de_conflito',
    rodada: 'dinamica',
    rotulo: 'Tipo de conflito',
    dica: 'O principal obstáculo no caminho deles.',
    tipo: 'opcoes',
    opcoes: ['Insegurança', 'Orgulho', 'Preconceito', 'Distância', 'Família', 'Passado'],
    permiteMisto: true,
    noContoBasico: true,
    etapa: 1,
  },
  {
    id: 'carinho',
    rodada: 'dinamica',
    rotulo: 'Carinho',
    dica: 'Como eles demonstram afeto um pelo outro.',
    tipo: 'opcoes',
    opcoes: ['Contido', 'Equilibrado', 'Bem apegado'],
    permiteMisto: true,
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'ciume',
    rodada: 'dinamica',
    rotulo: 'Ciúme',
    dica: 'Como o ciúme aparece entre eles.',
    tipo: 'opcoes',
    opcoes: ['Nenhum', 'Contido', 'Explosivo'],
    permiteMisto: true,
    noContoBasico: true,
    etapa: 1,
  },
  {
    id: 'inseguranca',
    rodada: 'dinamica',
    rotulo: 'Insegurança',
    dica: 'Quanto a dúvida pesa na relação.',
    tipo: 'opcoes',
    opcoes: ['Pouca', 'Muita'],
    permiteMisto: true,
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'brigas',
    rodada: 'dinamica',
    rotulo: 'Brigas',
    dica: 'Como eles brigam quando brigam.',
    tipo: 'opcoes',
    opcoes: ['Frias', 'Explosivas', 'Silenciosas', 'Variadas'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'reconciliacoes',
    rodada: 'dinamica',
    rotulo: 'Reconciliações',
    dica: 'Como fazem as pazes. Pode marcar mais de um jeito.',
    tipo: 'multipla',
    opcoes: ['Rápidas', 'Lentas', 'Com gesto', 'Com conversa longa'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'tom_romance',
    rodada: 'tom',
    rotulo: 'Romance',
    dica: 'Quanto o romance ocupa a história.',
    tipo: 'escala',
    opcoes: ESCALA_DO_TOM,
    extremos: ['um fio de romance', 'o romance no centro de tudo'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'tom_drama',
    rodada: 'tom',
    rotulo: 'Drama',
    dica: 'O peso dos conflitos e das perdas.',
    tipo: 'escala',
    opcoes: ESCALA_DO_TOM,
    extremos: ['quase sem drama', 'drama pesado'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'tom_humor',
    rodada: 'tom',
    rotulo: 'Humor',
    dica: 'Quanto riso cabe entre as cenas.',
    tipo: 'escala',
    opcoes: ESCALA_DO_TOM,
    extremos: ['sério do começo ao fim', 'muito humor'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'tom_suspense',
    rodada: 'tom',
    rotulo: 'Suspense',
    dica: 'A vontade de saber o que vem depois.',
    tipo: 'escala',
    opcoes: ESCALA_DO_TOM,
    extremos: ['sem mistério', 'tensão o tempo todo'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'tom_melancolia',
    rodada: 'tom',
    rotulo: 'Melancolia',
    dica: 'A tristeza mansa que fica no fundo.',
    tipo: 'escala',
    opcoes: ESCALA_DO_TOM,
    extremos: ['nada melancólico', 'muito melancólico'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'tom_realismo',
    rodada: 'tom',
    rotulo: 'Realismo',
    dica: 'O quanto o mundo e as reações parecem a vida real.',
    tipo: 'escala',
    opcoes: ESCALA_DO_TOM,
    extremos: ['livre, quase de fábula', 'muito pé no chão'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'tom_intensidade',
    rodada: 'tom',
    rotulo: 'Intensidade emocional',
    dica: 'A força com que os sentimentos aparecem no texto.',
    tipo: 'escala',
    opcoes: ESCALA_DO_TOM,
    extremos: ['emoções contidas', 'emoções à flor da pele'],
    noContoBasico: false,
    etapa: 2,
  },
  {
    id: 'final',
    rodada: 'final',
    rotulo: 'Final',
    dica: 'Pode ficar em aberto e ser decidido depois.',
    tipo: 'opcoes',
    opcoes: ['Feliz', 'Agridoce', 'Aberto', 'Trágico'],
    permiteEmAberto: true,
    noContoBasico: true,
    etapa: 1,
  },
] as const satisfies readonly Campo[];

export type IdDoCampo = (typeof CAMPOS)[number]['id'];

export const OPCAO_MISTO = 'Misto';

/** Os campos do passo a passo curto (Etapa 1), na ordem em que aparecem. */
export function camposDoContoBasico(): readonly Campo[] {
  return CAMPOS.filter((campo) => campo.noContoBasico);
}

/** As rodadas do planejamento completo do conto, na ordem (05_interface.md, seção 7.2). */
export const RODADAS_DO_CONTO = [
  'conceito',
  'dinamica',
  'tom',
  'final',
] as const satisfies readonly RodadaDoPlanejamento[];

/** Todas as perguntas de um conto (Rápido ou Completo): o catálogo menos o passo Formato da série. */
export function camposDoConto(): readonly Campo[] {
  const rodadas: readonly RodadaDoPlanejamento[] = RODADAS_DO_CONTO;
  return (CAMPOS as readonly Campo[]).filter(
    (campo) => rodadas.includes(campo.rodada) && campo.etapa <= 2,
  );
}

/** As perguntas de uma rodada, na ordem do catálogo. */
export function camposDaRodada(rodada: RodadaDoPlanejamento): readonly Campo[] {
  return CAMPOS.filter((campo) => campo.rodada === rodada);
}

export function campoPorId(id: string): Campo | undefined {
  return CAMPOS.find((campo) => campo.id === id);
}

/** As opções que a IA pode escolher num campo, já com "Misto" quando o campo permite. */
export function opcoesValidas(campo: CampoBase): readonly string[] {
  const base = campo.opcoes ?? [];
  return campo.permiteMisto ? [...base, OPCAO_MISTO] : base;
}

/** Separador dos valores de um campo de escolha múltipla ("Romance, Suspense"). */
export const SEPARADOR_DE_VALORES = ', ';

/** Os valores escolhidos num campo de escolha múltipla. */
export function valoresDe(valor: string | undefined): string[] {
  return (valor ?? '')
    .split(',')
    .map((parte) => parte.trim())
    .filter((parte) => parte !== '');
}

/**
 * A IA só pode devolver o que o catálogo prevê: uma das opções (ou várias, na escolha múltipla)
 * e qualquer texto não vazio nos campos de texto livre.
 */
export function valorValido(campo: CampoBase, valor: string): boolean {
  if (valor.trim() === '') return false;
  switch (campo.tipo) {
    case 'opcoes':
    case 'escala':
      return opcoesValidas(campo).includes(valor);
    case 'multipla': {
      const partes = valoresDe(valor);
      return partes.length > 0 && partes.every((parte) => opcoesValidas(campo).includes(parte));
    }
    default:
      return true;
  }
}

/** O campo oferece uma lista fechada de opções (a IA não pode inventar outras). */
export function temOpcoesFechadas(campo: CampoBase): boolean {
  return (
    campo.tipo === 'opcoes' ||
    campo.tipo === 'multipla' ||
    (campo.tipo === 'escala' && (campo.opcoes?.length ?? 0) > 0)
  );
}
