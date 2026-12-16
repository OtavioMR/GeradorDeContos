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

/** Os passos do "Novo conto" (05_interface.md, seção 6.3). */
export const PASSOS_DO_NOVO_CONTO = [
  'premissa',
  'personagens',
  'escolhas',
  'tamanho',
  'resumo',
] as const;
export const PassoDoNovoConto = z.enum(PASSOS_DO_NOVO_CONTO);
export type PassoDoNovoConto = z.infer<typeof PassoDoNovoConto>;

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
    })
    .optional(),
});
export type Historia = z.infer<typeof Historia>;
