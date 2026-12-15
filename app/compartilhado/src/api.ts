import { z } from 'zod';
import { Config } from './esquemas/config.ts';
import { Id, IdDoModelo } from './esquemas/comuns.ts';
import { Cota, DiagnosticoDoProvedor } from './esquemas/ia.ts';
import { EstadoDoTrabalho, TarefaDeIA, Trabalho } from './esquemas/trabalho.ts';

/** Formato de erro, sempre o mesmo (02_arquitetura.md, seção 6). */
export const CODIGOS_DE_ERRO = [
  'NAO_AUTORIZADO',
  'HOST_INVALIDO',
  'ORIGEM_INVALIDA',
  'NAO_ENCONTRADO',
  'PEDIDO_INVALIDO',
  'CONFLITO',
  'FORMATO_MAIS_NOVO',
  'TAREFA_INDISPONIVEL',
  'ESTADO_INVALIDO',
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

/** Eventos do canal geral que falam de trabalhos e de IAs (02_arquitetura.md, seção 7). */
export const EventoTrabalhoAtualizado = z.object({
  id: Id,
  estado: EstadoDoTrabalho,
  passo: z.number().int().optional(),
  rotulo: z.string().optional(),
});
export type EventoTrabalhoAtualizado = z.infer<typeof EventoTrabalhoAtualizado>;

export const EventoTrabalhoConcluido = z.object({ id: Id, resumo: z.string() });
export type EventoTrabalhoConcluido = z.infer<typeof EventoTrabalhoConcluido>;

export const EventoCotaAtualizada = Cota;
export const EventoDeDiagnostico = DiagnosticoDoProvedor;

/** `POST /api/tarefas`: toda ação de IA vira um trabalho na fila. */
export const PedidoDeTarefa = z.object({
  tarefa: TarefaDeIA,
  historiaId: Id.optional(),
  capitulo: z.number().int().positive().optional(),
  parametros: z.record(z.string(), z.unknown()).default({}),
});
export type PedidoDeTarefa = z.infer<typeof PedidoDeTarefa>;

export const RespostaDeTarefa = z.object({ trabalhoId: Id });
export type RespostaDeTarefa = z.infer<typeof RespostaDeTarefa>;

export const RespostaDeTrabalhos = z.array(Trabalho);

/** `GET /api/trabalhos/:id`: o trabalho e o texto de cada passo (o que já chegou). */
export const RetratoDoTrabalho = z.object({
  trabalho: Trabalho,
  textos: z.record(z.string(), z.string()),
});
export type RetratoDoTrabalho = z.infer<typeof RetratoDoTrabalho>;

/** `POST /api/trabalhos/:id/cancelar` */
export const PedidoDeCancelamento = z.object({ guardarTexto: z.boolean().default(true) });
export type PedidoDeCancelamento = z.infer<typeof PedidoDeCancelamento>;

/** `POST /api/trabalhos/:id/decidir`: uma das opções que o trabalho ofereceu. */
export const PedidoDeDecisao = z.object({ opcao: z.string().min(1) });
export type PedidoDeDecisao = z.infer<typeof PedidoDeDecisao>;

/** `POST /api/ia/testar`: sem modelo, testa todos os programas que o app encontrou. */
export const PedidoDeTesteDeIA = z.object({ modelo: IdDoModelo.optional() });
export type PedidoDeTesteDeIA = z.infer<typeof PedidoDeTesteDeIA>;
