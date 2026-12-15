import { z } from 'zod';
import { DataHora, IdDoModelo, Provedor } from './comuns.ts';

export const CodigoDeErroDeIA = z.enum([
  'PROGRAMA_NAO_ENCONTRADO',
  'SEM_LOGIN',
  'USANDO_CHAVE_DE_API',
  'COTA_ESGOTADA',
  'SOBRECARGA',
  'TEMPO_ESGOTADO',
  'RESPOSTA_VAZIA',
  'RESPOSTA_CORTADA',
  'FORMATO_INVALIDO',
  'RECUSA',
  'CANCELADO',
  'DESCONHECIDO',
]);
export type CodigoDeErroDeIA = z.infer<typeof CodigoDeErroDeIA>;

export const NomeDaJanelaDeCota = z.enum([
  'cinco_horas',
  'semana',
  'gemini_cinco_horas',
  'gemini_semana',
  'claude_agy_cinco_horas',
  'claude_agy_semana',
]);
export type NomeDaJanelaDeCota = z.infer<typeof NomeDaJanelaDeCota>;

export const JanelaDeCota = z.object({
  nome: NomeDaJanelaDeCota,
  /** Quanto já foi usado, de 0 a 1. O `agy` informa o que resta; o app guarda sempre o usado. */
  usado: z.number().min(0).max(1),
  renovaEm: DataHora.optional(),
});
export type JanelaDeCota = z.infer<typeof JanelaDeCota>;

export const Cota = z.object({
  provedor: Provedor,
  janelas: z.array(JanelaDeCota),
  atualizadaEm: DataHora,
});
export type Cota = z.infer<typeof Cota>;

export const DiagnosticoDoProvedor = z.object({
  provedor: Provedor,
  encontrado: z.boolean(),
  caminho: z.string().optional(),
  versao: z.string().optional(),
  /** `ok`: confirmado por uma chamada; `desconhecido`: ainda não foi testado. */
  login: z.enum(['ok', 'sem_login', 'desconhecido']),
  /** O programa usa o plano (e não uma chave de API)? `desconhecido` até o teste. */
  usaPlano: z.enum(['sim', 'nao', 'desconhecido']),
  problema: z.string().optional(),
  verificadoEm: DataHora,
});
export type DiagnosticoDoProvedor = z.infer<typeof DiagnosticoDoProvedor>;

export const ModeloDoAgy = z.object({ id: z.string(), nome: z.string() });
export type ModeloDoAgy = z.infer<typeof ModeloDoAgy>;

/** `GET /api/ia`: o que o app sabe das IAs agora. */
export const EstadoDasIAs = z.object({
  programas: z.array(DiagnosticoDoProvedor),
  cotas: z.array(Cota),
  /** Ids do catálogo que podem ser usados nesta execução (a IA de teste só aparece no desenvolvimento). */
  modelosDisponiveis: z.array(IdDoModelo),
  /** Tudo o que o `agy models` informou (Configurações › Avançado). */
  modelosDoAgy: z.array(ModeloDoAgy),
});
export type EstadoDasIAs = z.infer<typeof EstadoDasIAs>;

export const ResultadoDoTesteDeIA = z.object({
  provedor: Provedor,
  modelo: IdDoModelo,
  ok: z.boolean(),
  segundos: z.number().optional(),
  resposta: z.string().optional(),
  /** Só o `claude`: de onde vem o acesso. Deve ser `none` (plano, sem chave de API). */
  origemDaChave: z.string().optional(),
  modeloReal: z.string().optional(),
  erro: z.object({ codigo: z.string(), mensagem: z.string() }).optional(),
});
export type ResultadoDoTesteDeIA = z.infer<typeof ResultadoDoTesteDeIA>;
