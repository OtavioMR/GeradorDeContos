import { z } from 'zod';

/** Id curto: 8 caracteres, só letras minúsculas e números ("k7f3q2ma"). */
export const Id = z.string().regex(/^[a-z0-9]{8}$/, 'Id inválido');
export type Id = z.infer<typeof Id>;

const ALFABETO_DO_ID = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Um id novo no formato de `Id`, no navegador ou no servidor (ex.: um acontecimento novo). */
export function novoId(): Id {
  const sorteio = crypto.getRandomValues(new Uint32Array(8));
  return Array.from(sorteio, (n) => ALFABETO_DO_ID[n % ALFABETO_DO_ID.length]).join('');
}

/** Data e hora em ISO 8601 com fuso ("2026-12-14T23:10:00-03:00"). */
export const DataHora = z.iso.datetime({ offset: true });
export type DataHora = z.infer<typeof DataHora>;

/** Quem decidiu uma escolha: eu, a IA ou ainda ninguém (em aberto). */
export const Origem = z.enum(['eu', 'ia', 'aberto']);
export type Origem = z.infer<typeof Origem>;

export const Escolha = z.object({
  valor: z.string().optional(),
  origem: Origem,
  /** "Tanto faz": a IA decide caso a caso, durante a escrita. */
  livre: z.boolean().optional(),
  /** Por que a IA escolheu (uma frase). */
  justificativa: z.string().optional(),
  /** Nunca pode mudar. */
  travada: z.boolean().optional(),
});
export type Escolha = z.infer<typeof Escolha>;

export const TamanhoPadrao = z.enum(['curto', 'normal', 'longo', 'gigante']);
export type TamanhoPadrao = z.infer<typeof TamanhoPadrao>;

export const Tamanho = z.union([
  z.object({ tipo: TamanhoPadrao }),
  z.object({
    tipo: z.literal('personalizado'),
    palavras: z.number().int().positive().optional(),
    cenas: z.number().int().positive().optional(),
  }),
]);
export type Tamanho = z.infer<typeof Tamanho>;

export const Provedor = z.enum(['claude', 'agy', 'falso']);
export type Provedor = z.infer<typeof Provedor>;

/** Id de um modelo do catálogo (`modelos.ts`): "claude-sonnet", "agy-gemini-carbon"... */
export const IdDoModelo = z.string().min(1);
export type IdDoModelo = z.infer<typeof IdDoModelo>;

export const GrupoDeTarefa = z.enum([
  'escrita',
  'planejamento',
  'leves',
  'continuidade',
  'revisao',
]);
export type GrupoDeTarefa = z.infer<typeof GrupoDeTarefa>;

export const CorDeCapa = z.enum([
  'vinho',
  'marinho',
  'musgo',
  'couro',
  'grafite',
  'ameixa',
  'ocre',
  'petroleo',
]);
export type CorDeCapa = z.infer<typeof CorDeCapa>;

export const CORES_DE_CAPA = CorDeCapa.options;
