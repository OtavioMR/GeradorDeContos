import { z } from 'zod';
import {
  CorDeCapa,
  DataHora,
  Escolha,
  Id,
  IdDoModelo,
  GrupoDeTarefa,
  Origem,
  Tamanho,
} from './comuns.ts';

export const Acontecimento = z.object({
  id: Id,
  /** "um acidente de moto num dia comum" */
  descricao: z.string(),
  momento: z.union([
    z.enum(['comeco', 'meio', 'fim']),
    z.object({ capitulo: z.number().int().positive() }),
  ]),
  origem: Origem,
  /** Modo surpresa (Etapa 4). */
  oculto: z.boolean().optional(),
});
export type Acontecimento = z.infer<typeof Acontecimento>;

/** Onde um acontecimento cai num conto (numa série, também um capítulo específico). */
export const MOMENTOS_DO_CONTO = ['comeco', 'meio', 'fim'] as const;
export const MomentoDoConto = z.enum(MOMENTOS_DO_CONTO);
export type MomentoDoConto = z.infer<typeof MomentoDoConto>;

/**
 * Os passos do "Novo conto" (05_interface.md, seções 6.3 e 7.2). O ritmo Completo passa por todos,
 * com as seis rodadas entre a premissa e o tamanho; o Rápido só pela premissa, tamanho, resumo e
 * mini bíblia.
 */
export const PASSOS_DO_NOVO_CONTO = [
  'premissa',
  'conceito',
  'elenco',
  'dinamica',
  'tom',
  'acontecimentos',
  'final',
  'tamanho',
  'resumo',
  'biblia',
] as const;

/** Passos da Etapa 1 que mudaram de nome no marco 2.3: um rascunho antigo volta no passo novo. */
const PASSOS_ANTIGOS: Record<string, (typeof PASSOS_DO_NOVO_CONTO)[number]> = {
  personagens: 'elenco',
  escolhas: 'conceito',
};

export const PassoDoNovoConto = z.preprocess(
  (valor) => (typeof valor === 'string' ? (PASSOS_ANTIGOS[valor] ?? valor) : valor),
  z.enum(PASSOS_DO_NOVO_CONTO),
);
export type PassoDoNovoConto = (typeof PASSOS_DO_NOVO_CONTO)[number];

/** Rápido: premissa, tamanho e a IA decide o resto. Completo: as rodadas (01_produto.md, 5.2). */
export const RitmoDoPlanejamento = z.enum(['rapido', 'completo']);
export type RitmoDoPlanejamento = z.infer<typeof RitmoDoPlanejamento>;

/** Um rascunho sem ritmo gravado (Etapa 1) segue no Completo, que contém as perguntas antigas. */
export const RITMO_PADRAO: RitmoDoPlanejamento = 'completo';

export const PASSOS_DO_RITMO: Record<RitmoDoPlanejamento, readonly PassoDoNovoConto[]> = {
  rapido: ['premissa', 'tamanho', 'resumo', 'biblia'],
  completo: PASSOS_DO_NOVO_CONTO,
};

export const Historia = z.object({
  formato: z.literal(1),
  id: Id,
  titulo: z.string(),
  tipo: z.enum(['conto', 'serie']),
  situacao: z.enum(['planejando', 'biblia_pronta', 'escrevendo', 'pausada', 'concluida']),
  arquivada: z.boolean(),
  criadaEm: DataHora,
  alteradaEm: DataHora,
  capa: z.object({ cor: CorDeCapa }),

  premissa: Escolha,
  /** Respostas do planejamento, por id de campo (`campos.ts`). */
  escolhas: z.record(z.string(), Escolha),
  /** Etapa 1, antes da galeria de personagens. */
  personagensSimples: z.array(z.object({ nome: z.string(), descricao: z.string() })).optional(),
  /** Etapa 2: ids dos personagens em `elenco/`. */
  elenco: z.array(Id),
  /** Rodada 5 (Etapa 2). */
  acontecimentos: z.array(Acontecimento),

  tamanho: Tamanho,
  serie: z.object({ capitulosPlanejados: z.number().int().positive() }).optional(),
  /** Sobrepõe a configuração geral de IA. */
  ia: z.partialRecord(GrupoDeTarefa, IdDoModelo).optional(),

  biblia: z.object({
    existe: z.boolean(),
    aprovada: z.boolean(),
    versaoAprovada: z.number().int().optional(),
  }),
  progresso: z.object({ capitulosEscritos: z.number().int(), palavras: z.number().int() }),
  /** Para "continuar de onde parei". */
  ultimaLeitura: z
    .object({ capitulo: z.number().int(), posicao: z.number(), em: DataHora.optional() })
    .optional(),
  /** Para voltar ao planejamento no ponto certo. */
  rascunhoDoPassoAPasso: z
    .object({
      passo: PassoDoNovoConto,
      /** "A IA cria os personagens que faltarem". */
      iaCriaPersonagens: z.boolean().optional(),
      /** Sem ritmo: `RITMO_PADRAO`. */
      ritmo: RitmoDoPlanejamento.optional(),
    })
    .optional(),
});
export type Historia = z.infer<typeof Historia>;
