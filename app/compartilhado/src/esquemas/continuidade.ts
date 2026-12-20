import { z } from 'zod';
import { DataHora, Id } from './comuns.ts';

/** Tipos de fato fixo que nunca podem ser contraditos (03_dados.md, seção 7.1). */
export const TipoDeFatoFixo = z.enum([
  'objeto',
  'ferimento',
  'promessa',
  'mensagem',
  'horario',
  'lugar',
  'outro',
]);
export type TipoDeFatoFixo = z.infer<typeof TipoDeFatoFixo>;

export const EscalaDeRelacao = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
export type EscalaDeRelacao = z.infer<typeof EscalaDeRelacao>;

export const EstadoDePersonagemNoRegistro = z.object({
  nome: z.string().trim().min(1),
  estadoEmocional: z.string().trim().min(1),
  sabeAgora: z.array(z.string().trim().min(1)),
  esconde: z.array(z.string().trim().min(1)),
  mudou: z.string().trim().optional(),
});
export type EstadoDePersonagemNoRegistro = z.infer<typeof EstadoDePersonagemNoRegistro>;

export const RelacaoNoRegistro = z.object({
  entre: z.tuple([z.string().trim().min(1), z.string().trim().min(1)]),
  proximidade: EscalaDeRelacao,
  confianca: EscalaDeRelacao,
  tensao: EscalaDeRelacao,
  nota: z.string().trim(),
});
export type RelacaoNoRegistro = z.infer<typeof RelacaoNoRegistro>;

export const FatoRevelado = z.object({
  fato: z.string().trim().min(1),
  para: z.array(z.string().trim().min(1)),
});
export type FatoRevelado = z.infer<typeof FatoRevelado>;

export const CrencaErrada = z.object({
  quem: z.string().trim().min(1),
  acredita: z.string().trim().min(1),
});
export type CrencaErrada = z.infer<typeof CrencaErrada>;

export const FatoEscondido = z.object({
  fato: z.string().trim().min(1),
  quemSabe: z.array(z.string().trim().min(1)),
  quemSuspeita: z.array(z.string().trim().min(1)),
  quemAcreditaErrado: z.array(CrencaErrada),
});
export type FatoEscondido = z.infer<typeof FatoEscondido>;

export const EstadoDePendencia = z.enum(['aberta', 'resolvida']);
export type EstadoDePendencia = z.infer<typeof EstadoDePendencia>;

export const Pendencia = z.object({
  id: Id,
  descricao: z.string().trim().min(1),
  estado: EstadoDePendencia,
  desde: z.number().int().positive(),
});
export type Pendencia = z.infer<typeof Pendencia>;

export const FatoFixo = z.object({
  id: Id,
  fato: z.string().trim().min(1),
  tipo: TipoDeFatoFixo,
});
export type FatoFixo = z.infer<typeof FatoFixo>;

/** Registro de continuidade de um capítulo: `continuidade/NN.json` (03_dados.md, seção 7.1). */
export const RegistroDeContinuidade = z.object({
  formato: z.literal(1),
  capitulo: z.number().int().positive(),
  geradoEm: DataHora,
  corrigidoPorMim: z.boolean(),
  /** Preenchido quando um capítulo anterior foi reescrito depois que este registro já existia. */
  desatualizadoDesde: DataHora.optional(),
  periodo: z.string().trim(),
  resumoFactual: z.string().trim(),
  resumoCurto: z.string().trim(),
  personagens: z.array(EstadoDePersonagemNoRegistro),
  relacoes: z.array(RelacaoNoRegistro),
  revelado: z.array(FatoRevelado),
  escondido: z.array(FatoEscondido),
  pendencias: z.array(Pendencia),
  fatosFixos: z.array(FatoFixo),
  proximoPasso: z.string().trim(),
});
export type RegistroDeContinuidade = z.infer<typeof RegistroDeContinuidade>;

/** Fato fixo acrescentado manualmente pelo leitor em `continuidade/fatos-manuais.json`. */
export const FatoFixoManual = z.object({
  id: Id,
  fato: z.string().trim().min(1).max(500),
  tipo: TipoDeFatoFixo,
  capitulo: z.number().int().positive().optional(),
  criadoEm: DataHora,
});
export type FatoFixoManual = z.infer<typeof FatoFixoManual>;

export const ArquivoDeFatosManuais = z.object({
  formato: z.literal(1),
  fatos: z.array(FatoFixoManual),
});
export type ArquivoDeFatosManuais = z.infer<typeof ArquivoDeFatosManuais>;

export const PontoNoHistoricoDaRelacao = z.object({
  capitulo: z.number().int().positive(),
  proximidade: EscalaDeRelacao,
  confianca: EscalaDeRelacao,
  tensao: EscalaDeRelacao,
  nota: z.string(),
});
export type PontoNoHistoricoDaRelacao = z.infer<typeof PontoNoHistoricoDaRelacao>;

export const EstadoDePersonagemCalculado = z.object({
  nome: z.string(),
  estadoEmocional: z.string(),
  sabeAgora: z.array(z.string()),
  esconde: z.array(z.string()),
  ultimaMudanca: z.string().optional(),
  ultimoCapitulo: z.number().int().positive(),
});
export type EstadoDePersonagemCalculado = z.infer<typeof EstadoDePersonagemCalculado>;

export const RelacaoCalculada = z.object({
  entre: z.tuple([z.string(), z.string()]),
  proximidade: EscalaDeRelacao,
  confianca: EscalaDeRelacao,
  tensao: EscalaDeRelacao,
  nota: z.string(),
  ultimoCapitulo: z.number().int().positive(),
  historico: z.array(PontoNoHistoricoDaRelacao),
});
export type RelacaoCalculada = z.infer<typeof RelacaoCalculada>;

export const FatoEscondidoCalculado = z.object({
  fato: z.string(),
  quemSabe: z.array(z.string()),
  quemSuspeita: z.array(z.string()),
  quemAcreditaErrado: z.array(CrencaErrada),
  ultimoCapitulo: z.number().int().positive(),
});
export type FatoEscondidoCalculado = z.infer<typeof FatoEscondidoCalculado>;

export const FatoFixoConsolidado = z.object({
  id: Id,
  fato: z.string(),
  tipo: TipoDeFatoFixo,
  capitulo: z.number().int().positive().optional(),
  manual: z.boolean(),
});
export type FatoFixoConsolidado = z.infer<typeof FatoFixoConsolidado>;

export const ItemDaLinhaDoTempo = z.object({
  capitulo: z.number().int().positive(),
  periodo: z.string(),
  resumoCurto: z.string(),
});
export type ItemDaLinhaDoTempo = z.infer<typeof ItemDaLinhaDoTempo>;

/** Estado atual da história, calculado a partir dos registros e fatos manuais (03_dados.md, 7.2). */
export const EstadoDaHistoria = z.object({
  ateCapitulo: z.number().int().nonnegative(),
  periodoAtual: z.string(),
  proximoPasso: z.string(),
  personagens: z.array(EstadoDePersonagemCalculado),
  relacoes: z.array(RelacaoCalculada),
  escondido: z.array(FatoEscondidoCalculado),
  pendenciasAbertas: z.array(Pendencia),
  pendenciasResolvidas: z.array(Pendencia),
  fatosFixos: z.array(FatoFixoConsolidado),
  linhaDoTempo: z.array(ItemDaLinhaDoTempo),
});
export type EstadoDaHistoria = z.infer<typeof EstadoDaHistoria>;
