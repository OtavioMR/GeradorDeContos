import {
  CAMPOS_DA_FICHA,
  type Historia,
  type Personagem,
  type PersonagemDaGaleria,
} from '@gc/compartilhado';

export const ID_DO_PERSONAGEM = 'p0000001';
export const ID_DA_HISTORIA = 'h0000001';
export const ID_DO_TRABALHO = 'abcd1234';

function base(): Personagem {
  return {
    formato: 1,
    id: ID_DO_PERSONAGEM,
    campos: {},
    relacoes: [],
    inspiradoEmMim: false,
    jeitoDeCriar: 'eu_preencho',
    criadoEm: '2026-12-10T10:00:00.000Z',
    alteradoEm: '2026-12-12T10:00:00.000Z',
  };
}

export function personagem(parte: Partial<PersonagemDaGaleria> = {}): PersonagemDaGaleria {
  return { ...base(), historias: [], ...parte };
}

/** A cópia numa história: o mesmo personagem, sem a lista `historias`, com `nestaHistoria`. */
export function copia(parte: Partial<Personagem> = {}): Personagem {
  return {
    ...base(),
    copia: { historiaId: ID_DA_HISTORIA, copiadoEm: '2026-12-13T10:00:00.000Z' },
    nestaHistoria: { estadoEmocional: '', oQueSabe: '', oQueEsconde: '', oQueMudou: '' },
    ...parte,
  };
}

export function historia(parte: Partial<Historia> = {}): Historia {
  return {
    formato: 1,
    id: ID_DA_HISTORIA,
    titulo: 'O farol',
    tipo: 'conto',
    situacao: 'concluida',
    arquivada: false,
    criadaEm: '2026-12-10T10:00:00.000Z',
    alteradaEm: '2026-12-12T10:00:00.000Z',
    capa: { cor: 'marinho' },
    premissa: { origem: 'eu', valor: 'Uma luz que não apaga.' },
    escolhas: {},
    elenco: [],
    acontecimentos: [],
    tamanho: { tipo: 'normal' },
    biblia: { existe: false, aprovada: false },
    progresso: { capitulosEscritos: 0, palavras: 0 },
    ...parte,
  };
}

/** Uma ficha completa, como a IA devolve em `criar_personagem` (todo campo preenchido). */
export function fichaDaIA(parte: Record<string, unknown> = {}): Record<string, unknown> {
  const ficha: Record<string, unknown> = {};
  for (const campo of CAMPOS_DA_FICHA) {
    const [primeira] = campo.opcoes ?? [];
    ficha[campo.id] =
      campo.tipo === 'multipla'
        ? [primeira]
        : campo.tipo === 'opcoes' || campo.tipo === 'escala'
          ? primeira
          : `Texto de ${campo.rotulo}`;
  }
  return { ...ficha, ...parte };
}

/** O que `GET /api/trabalhos/:id` devolve quando a tarefa rápida termina (ou ainda roda). */
export function retratoDoTrabalho(estado: 'rodando' | 'concluido', saida?: unknown) {
  return {
    trabalho: {
      formato: 1,
      id: ID_DO_TRABALHO,
      receita: 'tarefa_rapida',
      faixa: 'rapida',
      parametros: {},
      estado,
      criadoEm: '2026-12-15T10:00:00.000Z',
      passos: [],
    },
    textos: saida === undefined ? {} : { '1': JSON.stringify(saida) },
  };
}
