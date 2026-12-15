/**
 * Catálogo das perguntas do planejamento (03_dados.md, seção 5.2).
 * A interface desenha os campos a partir daqui, a IA recebe as opções válidas daqui
 * e o pedido mostra as escolhas daqui. Uma pergunta nova é uma linha nova.
 */

export type RodadaDoPlanejamento =
  'conceito' | 'elenco' | 'dinamica' | 'tom' | 'acontecimentos' | 'final' | 'formato';

export type TipoDeCampo = 'opcoes' | 'multipla' | 'escala' | 'texto' | 'numero';

export interface Campo {
  id: string;
  rodada: RodadaDoPlanejamento;
  rotulo: string;
  dica: string;
  tipo: TipoDeCampo;
  opcoes?: readonly string[];
  /** Escala: o que significam as pontas. */
  extremos?: readonly [string, string];
  /** Acrescenta a opção "Misto". */
  permiteMisto?: boolean;
  /** Pode ficar para decidir depois (ex.: o final). */
  permiteEmAberto?: boolean;
  /** Aparece no passo a passo curto da Etapa 1. */
  noContoBasico: boolean;
  etapa: 1 | 2 | 3 | 4;
}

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

export function campoPorId(id: string): Campo | undefined {
  return CAMPOS.find((campo) => campo.id === id);
}

/** As opções que a IA pode escolher num campo, já com "Misto" quando o campo permite. */
export function opcoesValidas(campo: Campo): readonly string[] {
  const base = campo.opcoes ?? [];
  return campo.permiteMisto ? [...base, OPCAO_MISTO] : base;
}
