import { z } from 'zod';
import { DataHora, Id, Provedor, Tamanho } from './comuns.ts';

export const MotivoDaVersao = z.enum([
  'gerado',
  'continuado',
  'refeito',
  'mudar_algo',
  'ajuste_rapido',
  'editado',
  'revisao_aplicada',
  'trecho_reescrito',
  'restaurado',
]);
export type MotivoDaVersao = z.infer<typeof MotivoDaVersao>;

export const VersaoInfo = z.object({
  numero: z.number().int().positive(),
  criadaEm: DataHora,
  motivo: MotivoDaVersao,
  /** O pedido do "Mudar algo", por exemplo. */
  instrucao: z.string().optional(),
  ia: z.object({ provedor: Provedor, modelo: z.string() }).optional(),
  palavras: z.number().int(),
  /** O trabalho que escreveu esta versão: saber se o texto salvo pertence a ela. */
  trabalho: Id.optional(),
  /** Última edição à mão desta versão (para a versão de segurança a cada 30 minutos). */
  editadaEm: DataHora.optional(),
});
export type VersaoInfo = z.infer<typeof VersaoInfo>;

export const CapituloInfo = z.object({
  formato: z.literal(1),
  numero: z.number().int().positive(),
  titulo: z.string(),
  /** "incompleto": parou no meio (erro, cota ou cancelado com o texto guardado). */
  situacao: z.enum(['incompleto', 'pronto', 'revisado']),
  palavras: z.number().int(),
  /** Com espaços. */
  caracteres: z.number().int(),
  cenas: z.number().int(),
  versaoAtual: z.number().int(),
  versoes: z.array(VersaoInfo),
  avaliacao: z
    .object({
      nota: z.enum(['gostei', 'nao_gostei']),
      comentario: z.string().optional(),
      em: DataHora,
    })
    .optional(),
  /** "Neste capítulo eu quero..." */
  ultimoPedido: z.string().optional(),
  /** O tamanho pedido para este capítulo (para avisar se ficou abaixo do mínimo). */
  tamanho: Tamanho.optional(),
});
export type CapituloInfo = z.infer<typeof CapituloInfo>;

export const TipoDeFinal = z.enum(['gancho', 'decisao', 'calmo', 'revelacao']);

export const PlanoDeCenas = z.object({
  formato: z.literal(1),
  capitulo: z.number().int().positive(),
  /** O título do capítulo, escolhido no plano. */
  titulo: z.string().optional(),
  geradoEm: DataHora,
  aprovado: z.boolean(),
  cenas: z.array(
    z.object({
      numero: z.number().int().positive(),
      /** O que tem que acontecer. */
      objetivo: z.string(),
      local: z.string(),
      /** "sábado de manhã, garoa" */
      momento: z.string(),
      personagens: z.array(z.string()),
      /** O que muda entre eles. */
      avancoEmocional: z.string(),
      palavrasAlvo: z.number().int().positive(),
    }),
  ),
  final: z.object({ tipo: TipoDeFinal, descricao: z.string() }),
});
export type PlanoDeCenas = z.infer<typeof PlanoDeCenas>;
