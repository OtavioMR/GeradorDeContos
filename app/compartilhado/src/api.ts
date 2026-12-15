import { z } from 'zod';
import { Config } from './esquemas/config.ts';

/** Formato de erro, sempre o mesmo (02_arquitetura.md, seção 6). */
export const CODIGOS_DE_ERRO = [
  'NAO_AUTORIZADO',
  'HOST_INVALIDO',
  'ORIGEM_INVALIDA',
  'NAO_ENCONTRADO',
  'PEDIDO_INVALIDO',
  'CONFLITO',
  'FORMATO_MAIS_NOVO',
  'ERRO_INTERNO',
] as const;
export type CodigoDeErro = (typeof CODIGOS_DE_ERRO)[number];

export const ErroDaApi = z.object({
  erro: z.object({
    codigo: z.string(),
    mensagem: z.string(),
    acoes: z.array(z.string()).optional(),
  }),
});
export type ErroDaApi = z.infer<typeof ErroDaApi>;

export const NOME_DO_APP = 'gerador-de-contos';

/** `GET /api/saude`: sem chave; o lançador usa para saber se o servidor já está ligado. */
export const RespostaDeSaude = z.object({ app: z.literal(NOME_DO_APP), versao: z.string() });
export type RespostaDeSaude = z.infer<typeof RespostaDeSaude>;

/** `GET /api/config` */
export const RespostaDeConfig = Config;

/** Eventos do canal geral `/api/eventos` (02_arquitetura.md, seção 7). */
export const EventoOla = z.object({
  versao: z.string(),
  /** Quantos trabalhos estão rodando ou na fila. */
  trabalhosAtivos: z.number().int(),
});
export type EventoOla = z.infer<typeof EventoOla>;

export const EventoDadosAlterados = z.object({ tipo: z.string(), id: z.string().optional() });
export type EventoDadosAlterados = z.infer<typeof EventoDadosAlterados>;

/** Cabeçalho que leva a chave de segurança em todo pedido da interface. */
export const CABECALHO_DA_CHAVE = 'x-chave';
/** Só o canal de eventos usa isto: o `EventSource` do navegador não aceita cabeçalhos. */
export const PARAMETRO_DA_CHAVE = 'chave';
/** `<meta name="...">` onde o servidor coloca a chave e o tema, ao enviar a página. */
export const META_DA_CHAVE = 'gc-chave';
export const META_DO_TEMA = 'gc-tema';
