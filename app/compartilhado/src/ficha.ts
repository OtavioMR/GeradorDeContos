/**
 * Catálogo da ficha do personagem (01_produto.md, seção 4.3), no mesmo espírito do catálogo de
 * campos do planejamento: a interface desenha a ficha daqui, a IA recebe as opções válidas daqui
 * e o pedido mostra a ficha daqui. Um campo novo é uma linha nova.
 */
import type { CampoBase } from './campos.ts';
import type { Escolha } from './esquemas/comuns.ts';

export const PARTES_DA_FICHA = [
  'basico',
  'aparencia',
  'personalidade',
  'voz',
  'interior',
  'gostos',
  'afeto',
] as const;
export type ParteDaFicha = (typeof PARTES_DA_FICHA)[number];

export const ROTULOS_DAS_PARTES: Record<ParteDaFicha, string> = {
  basico: 'Básico',
  aparencia: 'Aparência',
  personalidade: 'Personalidade',
  voz: 'Voz',
  interior: 'Interior',
  gostos: 'Gostos e rotina',
  afeto: 'Afeto',
};

export interface CampoDaFicha extends CampoBase {
  parte: ParteDaFicha;
  /** Texto curto, numa linha (nome, idade...). Os outros textos usam a área que cresce. */
  curto?: boolean;
  /** Aviso fixo embaixo do campo (sotaque: tratar com respeito e moderação). */
  aviso?: string;
}

/** Os papéis na história, na ordem dos filtros da galeria. */
export const PAPEIS = [
  'Protagonista',
  'Interesse romântico',
  'Família',
  'Amigo',
  'Rival',
  'Antagonista',
  'Coadjuvante',
] as const;
export type Papel = (typeof PAPEIS)[number];

/** As 5 posições de uma escala ("Muito reservado" … "Muito expansivo"). */
export function opcoesDaEscala([esquerda, direita]: readonly [string, string]): string[] {
  return [
    `Muito ${esquerda}`,
    `Mais ${esquerda}`,
    'No meio',
    `Mais ${direita}`,
    `Muito ${direita}`,
  ];
}

function escala(id: string, esquerda: string, direita: string): CampoDaFicha {
  const extremos = [esquerda, direita] as const;
  return {
    id,
    parte: 'personalidade',
    rotulo: `${esquerda[0]?.toUpperCase() ?? ''}${esquerda.slice(1)} ou ${direita}`,
    dica: `Onde o personagem fica entre ${esquerda} e ${direita}.`,
    tipo: 'escala',
    extremos,
    opcoes: opcoesDaEscala(extremos),
  };
}

const texto = (
  parte: ParteDaFicha,
  id: string,
  rotulo: string,
  dica: string,
  extra: Partial<CampoDaFicha> = {},
): CampoDaFicha => ({ id, parte, rotulo, dica, tipo: 'texto', ...extra });

export const CAMPOS_DA_FICHA: readonly CampoDaFicha[] = [
  // Básico
  texto('basico', 'nome', 'Nome', 'Como o personagem se chama.', { curto: true }),
  texto('basico', 'apelidos', 'Apelidos', 'Como os outros chamam, e quem chama assim.', {
    curto: true,
  }),
  texto('basico', 'idade', 'Idade', 'Um número ou uma faixa ("vinte e poucos").', {
    curto: true,
  }),
  texto('basico', 'genero', 'Gênero', 'Como o personagem se identifica.', { curto: true }),
  texto('basico', 'de_onde_e', 'De onde é', 'Cidade, região ou país de origem.', { curto: true }),
  texto('basico', 'onde_mora', 'Onde mora', 'Onde vive agora, e com quem.', { curto: true }),
  texto('basico', 'ocupacao', 'Ocupação', 'Estudo, trabalho ou o que ocupa os dias.', {
    curto: true,
  }),
  {
    id: 'papel',
    parte: 'basico',
    rotulo: 'Papel na história',
    dica: 'O lugar que o personagem costuma ocupar nas histórias.',
    tipo: 'opcoes',
    opcoes: PAPEIS,
  },

  // Aparência
  texto('aparencia', 'descricao_fisica', 'Descrição física', 'Altura, corpo, rosto, cabelo.'),
  texto('aparencia', 'jeito_de_vestir', 'Jeito de se vestir', 'O que costuma usar no dia a dia.'),
  texto('aparencia', 'estetica', 'Estilo ou estética', 'Gótica, esportiva, clássica, desleixada…'),
  texto(
    'aparencia',
    'detalhes_marcantes',
    'Detalhes marcantes',
    'Um objeto, uma cicatriz, um acessório que sempre aparece.',
  ),

  // Personalidade
  {
    id: 'tracos',
    parte: 'personalidade',
    rotulo: 'Traços',
    dica: 'Escolha na lista ou escreva do seu jeito.',
    tipo: 'multipla',
    opcoes: [
      'Irônico',
      'Leal',
      'Teimoso',
      'Curioso',
      'Ansioso',
      'Protetor',
      'Impulsivo',
      'Observador',
      'Ciumento',
      'Generoso',
      'Orgulhoso',
      'Engraçado',
      'Reservado',
      'Intenso',
    ],
  },
  escala('escala_expansivo', 'reservado', 'expansivo'),
  escala('escala_caloroso', 'frio por fora', 'caloroso por fora'),
  escala('escala_humilde', 'orgulhoso', 'humilde'),
  escala('escala_apegado', 'independente', 'apegado'),
  escala('escala_explosivo', 'calmo', 'explosivo'),
  texto(
    'personalidade',
    'contradicoes',
    'Contradições',
    'O que o personagem é em público e o que é em particular.',
  ),
  texto('personalidade', 'defeitos', 'Defeitos', 'O que atrapalha a vida dele e a dos outros.'),
  texto('personalidade', 'qualidades', 'Qualidades', 'O que faz alguém gostar dele.'),
  texto('personalidade', 'manias', 'Manias', 'Pequenos hábitos repetidos, gestos, superstições.'),

  // Voz
  {
    id: 'jeito_de_falar',
    parte: 'voz',
    rotulo: 'Jeito de falar',
    dica: 'Pode combinar mais de um.',
    tipo: 'multipla',
    opcoes: ['Formal', 'Informal', 'Irônico', 'Seco', 'Carinhoso'],
  },
  texto('voz', 'sotaque', 'Sotaque ou regionalismo', 'De onde vem o jeito de falar.', {
    aviso: 'A IA trata sotaques com respeito e moderação, sem caricatura.',
  }),
  texto('voz', 'expressoes', 'Expressões típicas', 'Palavras e frases que só ele diz.'),

  // Interior
  texto('interior', 'passado', 'Passado relevante', 'O que aconteceu antes e ainda pesa.'),
  texto('interior', 'desejos', 'Desejos', 'O que quer, mesmo sem admitir.'),
  texto('interior', 'medos', 'Medos', 'Do que foge.'),
  texto('interior', 'insegurancas', 'Inseguranças', 'O que acha que falta nele.'),
  texto('interior', 'segredos', 'Segredos', 'O que esconde, e de quem.'),
  texto(
    'interior',
    'objetivos',
    'Objetivos próprios',
    'O que busca e que não depende do protagonista.',
  ),

  // Gostos e rotina
  texto('gostos', 'musica', 'Música', 'O que ouve, e quando.'),
  texto('gostos', 'hobbies', 'Hobbies', 'O que faz no tempo livre.'),
  texto('gostos', 'lugares', 'Lugares que frequenta', 'Onde é fácil encontrar o personagem.'),
  texto('gostos', 'habitos', 'Hábitos do dia a dia', 'Como é um dia comum.'),

  // Afeto
  texto('afeto', 'carinho', 'Como demonstra carinho', 'Gestos, palavras, cuidados.'),
  texto('afeto', 'ciume', 'Como reage a ciúme', 'O que faz, e o que esconde.'),
  texto('afeto', 'briga', 'Como briga', 'Grita, se cala, ironiza, vai embora…'),
  texto('afeto', 'pazes', 'Como faz as pazes', 'Quem cede primeiro, e como.'),
];

export function campoDaFichaPorId(id: string): CampoDaFicha | undefined {
  return CAMPOS_DA_FICHA.find((campo) => campo.id === id);
}

export function camposDaParte(parte: ParteDaFicha): CampoDaFicha[] {
  return CAMPOS_DA_FICHA.filter((campo) => campo.parte === parte);
}

/** As três situações do **Testar a voz**, na ordem do painel (chaves de `FalasDeTeste`). */
export const SITUACOES_DA_VOZ = [
  { id: 'irritado', rotulo: 'Irritado' },
  { id: 'carinho', rotulo: 'Com carinho' },
  { id: 'ciume', rotulo: 'Com ciúme' },
] as const;
export type SituacaoDaVoz = (typeof SITUACOES_DA_VOZ)[number]['id'];

/**
 * Os campos essenciais da ficha resumida que vai nos pedidos de uma história (04_ia.md, seção 10:
 * "fichas resumidas: campos essenciais + exemplos de fala"). A ficha inteira só vai quando a
 * tarefa é sobre o próprio personagem.
 */
export const CAMPOS_DA_FICHA_RESUMIDA: readonly string[] = [
  'apelidos',
  'idade',
  'genero',
  'ocupacao',
  'papel',
  'descricao_fisica',
  'detalhes_marcantes',
  'tracos',
  'contradicoes',
  'jeito_de_falar',
  'sotaque',
  'expressoes',
  'desejos',
  'medos',
  'segredos',
  'carinho',
  'ciume',
  'briga',
];

/** Os tipos de relação entre dois personagens (a parte Relações da ficha). */
export const TIPOS_DE_RELACAO = [
  'Romance',
  'Família',
  'Amizade',
  'Rivalidade',
  'Trabalho ou estudo',
  'Passado em comum',
  'Outra',
] as const;

/** O que tem um nome: um personagem da galeria ou a cópia dele numa história. */
interface ComCampos {
  campos: Readonly<Record<string, Escolha>>;
}

const valorDe = (personagem: ComCampos, id: string): string =>
  personagem.campos[id]?.valor?.trim() ?? '';

/** O nome, ou "" quando ainda não tem. A tela mostra "Sem nome" no lugar. */
export function nomeDoPersonagem(personagem: ComCampos): string {
  return valorDe(personagem, 'nome');
}

export function papelDoPersonagem(personagem: ComCampos): string {
  return valorDe(personagem, 'papel');
}

export function idadeDoPersonagem(personagem: ComCampos): string {
  return valorDe(personagem, 'idade');
}

/** "Isadora Lins" vira "IL"; "Caio" vira "CA"; sem nome, "?". */
export function iniciaisDoPersonagem(personagem: ComCampos): string {
  const partes = nomeDoPersonagem(personagem).split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  const [primeira = '', ...resto] = partes;
  const ultima = resto.at(-1);
  const letras = ultima ? `${primeira[0] ?? ''}${ultima[0] ?? ''}` : primeira.slice(0, 2);
  return letras.toLocaleUpperCase('pt-BR');
}

/** Os campos que a IA preencheu e que ainda não revisei (marca "A IA decidiu"). */
export function camposParaRevisar(personagem: ComCampos): CampoDaFicha[] {
  return CAMPOS_DA_FICHA.filter((campo) => {
    const escolha = personagem.campos[campo.id];
    return escolha?.origem === 'ia' && (escolha.valor ?? '').trim() !== '';
  });
}
