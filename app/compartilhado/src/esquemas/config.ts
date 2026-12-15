import { z } from 'zod';
import { DataHora, GrupoDeTarefa, IdDoModelo, Provedor, Tamanho } from './comuns.ts';

const porGrupo = <T extends z.ZodType>(valor: T) =>
  z.object({
    escrita: valor,
    planejamento: valor,
    leves: valor,
    continuidade: valor,
    revisao: valor,
  });

export const Esforco = z.enum(['padrao', 'baixo', 'medio', 'alto']);
export type Esforco = z.infer<typeof Esforco>;

export const Tema = z.enum(['escuro', 'claro', 'sistema']);
export type Tema = z.infer<typeof Tema>;

export const FORMATO_DA_CONFIG = 1;

export const Config = z.object({
  formato: z.literal(FORMATO_DA_CONFIG),
  aparencia: z.object({
    tema: Tema,
    /** Tamanho do texto de leitura, em px. */
    tamanhoDaLetra: z.number().int().min(16).max(24),
    larguraDaLeitura: z.enum(['estreita', 'normal', 'larga']),
    fonteDeLeitura: z.enum(['serifada', 'sem-serifa']),
  }),
  ia: z.object({
    porGrupo: porGrupo(IdDoModelo),
    esforco: porGrupo(Esforco),
    seCotaAcabar: z.union([
      z.object({ acao: z.literal('perguntar') }),
      z.object({ acao: z.literal('trocar'), para: IdDoModelo }),
    ]),
    programas: z.object({ claude: z.string().optional(), agy: z.string().optional() }),
    apagarConversasDoAgy: z.boolean(),
    avisoDePrivacidadeVisto: z.partialRecord(Provedor, DataHora),
  }),
  escrita: z.object({
    tamanhoPadrao: Tamanho,
    revisaoAutomatica: z.boolean(),
    usarAvaliacoesNosPedidos: z.boolean(),
  }),
  dados: z.object({ backupDiario: z.boolean(), manterBackups: z.number().int().min(1) }),
  avancado: z.object({ depuracao: z.boolean() }),
  /** Quando terminei as boas-vindas. Sem isto, o app abre nelas. */
  boasVindasConcluidaEm: DataHora.optional(),
  ultimaPosicao: z
    .object({
      historiaId: z.string(),
      capitulo: z.number().int().optional(),
      posicao: z.number().optional(),
    })
    .optional(),
});
export type Config = z.infer<typeof Config>;

export const GRUPOS_DE_TAREFA = GrupoDeTarefa.options;

/** Valores de uma pasta de dados nova (03_dados.md, seção 4.1; 04_ia.md, seção 2.1). */
export function configPadrao(): Config {
  return {
    formato: FORMATO_DA_CONFIG,
    aparencia: {
      tema: 'escuro',
      tamanhoDaLetra: 19,
      larguraDaLeitura: 'normal',
      fonteDeLeitura: 'serifada',
    },
    ia: {
      porGrupo: {
        escrita: 'claude-sonnet',
        planejamento: 'claude-sonnet',
        leves: 'claude-haiku',
        continuidade: 'claude-sonnet',
        revisao: 'claude-sonnet',
      },
      esforco: {
        escrita: 'padrao',
        planejamento: 'alto',
        leves: 'baixo',
        continuidade: 'medio',
        revisao: 'medio',
      },
      seCotaAcabar: { acao: 'perguntar' },
      programas: {},
      apagarConversasDoAgy: true,
      avisoDePrivacidadeVisto: {},
    },
    escrita: {
      tamanhoPadrao: { tipo: 'normal' },
      revisaoAutomatica: true,
      usarAvaliacoesNosPedidos: false,
    },
    dados: { backupDiario: true, manterBackups: 10 },
    avancado: { depuracao: false },
  };
}

/** Parte da configuração que a interface pode mudar com PATCH (mescla campo a campo). */
export const MudancaDeConfig = z.object({
  aparencia: Config.shape.aparencia.partial().optional(),
  ia: Config.shape.ia.partial().optional(),
  escrita: Config.shape.escrita.partial().optional(),
  dados: Config.shape.dados.partial().optional(),
  avancado: Config.shape.avancado.partial().optional(),
  ultimaPosicao: Config.shape.ultimaPosicao.optional(),
});
export type MudancaDeConfig = z.infer<typeof MudancaDeConfig>;
