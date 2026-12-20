import { z } from 'zod';
import { TipoDeFinal } from './capitulo.ts';
import { DataHora, Id, Tamanho } from './comuns.ts';

export const SituacaoDoCapituloPlanejado = z.enum(['planejado', 'escrito', 'revisado']);
export type SituacaoDoCapituloPlanejado = z.infer<typeof SituacaoDoCapituloPlanejado>;

export const MotivoDaVersaoDoMapa = z.enum([
  'gerado',
  'capitulo_refeito',
  'editado',
  'reordenado',
  'juntado',
  'dividido',
  'restaurado',
  'total_mudado',
  'serie_criada',
]);
export type MotivoDaVersaoDoMapa = z.infer<typeof MotivoDaVersaoDoMapa>;

/** Um capítulo no mapa de capítulos (03_dados.md, seção 6.2). */
export const CapituloPlanejado = z.object({
  numero: z.number().int().positive(),
  tituloProvisorio: z.string(),
  objetivo: z.string(),
  cenasPrincipais: z.array(z.string()),
  avancoEmocional: z.string(),
  conflito: z.string(),
  final: z.object({ tipo: TipoDeFinal, descricao: z.string() }),
  /** Só quando diferente do tamanho padrão da história. */
  tamanho: Tamanho.optional(),
  /** Ids dos acontecimentos da rodada 5 que caem neste capítulo. */
  acontecimentos: z.array(Id),
  situacao: SituacaoDoCapituloPlanejado,
  travado: z.boolean().default(false),
});
export type CapituloPlanejado = z.infer<typeof CapituloPlanejado>;

/** `mapa.json` (03_dados.md, seção 6.2), com metadados opcionais para o histórico de versões. */
export const MapaDeCapitulos = z.object({
  formato: z.literal(1),
  versao: z.number().int().positive(),
  geradaEm: DataHora.optional(),
  alteradaEm: DataHora.optional(),
  motivo: MotivoDaVersaoDoMapa.optional(),
  capitulos: z.array(CapituloPlanejado),
  /** O aviso do que mudou na última troca do número de capítulos (03_dados.md, seção 6.2). */
  mudancaDeTotal: z
    .object({
      de: z.number().int().positive(),
      para: z.number().int().positive(),
      replanejados: z.array(z.number().int().positive()),
      novos: z.array(z.number().int().positive()),
      removidos: z.array(z.number().int().positive()),
      versaoAnterior: z.number().int().positive(),
    })
    .optional(),
});
export type MapaDeCapitulos = z.infer<typeof MapaDeCapitulos>;

export const ResumoDeVersaoDoMapa = z.object({
  versao: z.number().int().positive(),
  geradaEm: DataHora.optional(),
  alteradaEm: DataHora.optional(),
  motivo: MotivoDaVersaoDoMapa.optional(),
  capitulos: z.number().int().nonnegative(),
});
export type ResumoDeVersaoDoMapa = z.infer<typeof ResumoDeVersaoDoMapa>;
