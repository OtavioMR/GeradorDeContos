import { z } from 'zod';
import { DataHora, Id } from './comuns.ts';

export const RegraRapida = z.object({
  id: Id,
  /** "Nunca descrever roupa em lista" */
  texto: z.string().min(1),
  tipo: z.enum(['fazer', 'evitar']),
  ativa: z.boolean(),
  origem: z.enum(['eu', 'aprendida', 'sugestao-inicial']),
  criadaEm: DataHora,
  /** Se veio de um "Mudar algo". */
  historiaDeOrigem: Id.optional(),
});
export type RegraRapida = z.infer<typeof RegraRapida>;

export const RegrasRapidas = z.object({
  formato: z.literal(1),
  regras: z.array(RegraRapida),
});
export type RegrasRapidas = z.infer<typeof RegrasRapidas>;
