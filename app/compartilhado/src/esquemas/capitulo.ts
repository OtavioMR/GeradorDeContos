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

export const TipoDeAvisoDeRevisao = z.enum([
  'continuidade',
  'contradicao',
  'repeticao',
  'nome',
  'tempo',
]);
export type TipoDeAvisoDeRevisao = z.infer<typeof TipoDeAvisoDeRevisao>;

export const GravidadeDeAviso = z.enum(['alta', 'media', 'baixa']);
export type GravidadeDeAviso = z.infer<typeof GravidadeDeAviso>;

export const EstadoDeAvisoDeRevisao = z.enum(['aberto', 'aplicado', 'ignorado']);
export type EstadoDeAvisoDeRevisao = z.infer<typeof EstadoDeAvisoDeRevisao>;

/** Um aviso devolvido por `revisar_capitulo` (04_ia.md, seção 12.4). */
export const AvisoDeRevisao = z.object({
  id: Id,
  tipo: TipoDeAvisoDeRevisao,
  gravidade: GravidadeDeAviso,
  /** Citação exata do capítulo. */
  trecho: z.string(),
  problema: z.string(),
  sugestao: z.string(),
  referencia: z.string(),
  estado: EstadoDeAvisoDeRevisao.default('aberto'),
});
export type AvisoDeRevisao = z.infer<typeof AvisoDeRevisao>;

export const RevisaoDoCapitulo = z.object({
  em: DataHora,
  versao: z.number().int().positive().optional(),
  avisos: z.array(AvisoDeRevisao),
});
export type RevisaoDoCapitulo = z.infer<typeof RevisaoDoCapitulo>;

/** Estruturas do Raio-x local (04_ia.md, seção 12.3). */
export const PalavraRepetida = z.object({
  palavra: z.string(),
  ocorrencias: z.number().int().positive(),
  porMil: z.number(),
});
export type PalavraRepetida = z.infer<typeof PalavraRepetida>;

export const FraseRepetida = z.object({
  frase: z.string(),
  ocorrencias: z.number().int().positive(),
  noCapituloAnterior: z.boolean(),
});
export type FraseRepetida = z.infer<typeof FraseRepetida>;

export const VicioEncontrado = z.object({
  trecho: z.string(),
  regra: z.string(),
  ocorrencias: z.number().int().positive(),
});
export type VicioEncontrado = z.infer<typeof VicioEncontrado>;

export const GestoRepetido = z.object({
  gesto: z.string(),
  ocorrencias: z.number().int().positive(),
  exemplos: z.array(z.string()),
});
export type GestoRepetido = z.infer<typeof GestoRepetido>;

export const NomeSuspeito = z.object({
  encontrado: z.string(),
  parecidoCom: z.string(),
  ocorrencias: z.number().int().positive(),
});
export type NomeSuspeito = z.infer<typeof NomeSuspeito>;

export const RitmoDoTexto = z.object({
  palavrasTotal: z.number().int().nonnegative(),
  paragrafosTotal: z.number().int().nonnegative(),
  paragrafosDeDialogo: z.number().int().nonnegative(),
  proporcaoDeDialogo: z.number().min(0).max(1),
  mediaPalavrasPorFrase: z.number().nonnegative(),
  mediaPalavrasPorParagrafo: z.number().nonnegative(),
  palavrasPorCena: z.array(
    z.object({
      cena: z.number().int().positive(),
      palavras: z.number().int().nonnegative(),
    }),
  ),
});
export type RitmoDoTexto = z.infer<typeof RitmoDoTexto>;

export const ResultadoDoRaioX = z.object({
  palavrasDemais: z.array(PalavraRepetida),
  frasesRepetidas: z.array(FraseRepetida),
  vicios: z.array(VicioEncontrado),
  gestosRepetidos: z.array(GestoRepetido),
  nomesSuspeitos: z.array(NomeSuspeito),
  ritmo: RitmoDoTexto,
});
export type ResultadoDoRaioX = z.infer<typeof ResultadoDoRaioX>;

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
  revisao: RevisaoDoCapitulo.optional(),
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
