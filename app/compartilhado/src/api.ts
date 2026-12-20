import { DataHora } from './esquemas/comuns.ts';
import { CorDeCapa } from './esquemas/comuns.ts';
import { z } from 'zod';
import { ACOES_DE_TRECHO, IDS_DAS_ACOES_DE_TRECHO, IDS_DOS_AJUSTES } from './ajustes.ts';
import { Config } from './esquemas/config.ts';
import { Escolha, GrupoDeTarefa, Id, IdDoModelo, Tamanho } from './esquemas/comuns.ts';
import {
  AvisoDeRevisao,
  CapituloInfo,
  PlanoDeCenas,
  ResultadoDoRaioX,
  TipoDeFinal,
} from './esquemas/capitulo.ts';
import { Biblia, IdDaSecaoDaBiblia, ResumoDeVersaoDaBiblia } from './esquemas/biblia.ts';
import { MapaDeCapitulos, ResumoDeVersaoDoMapa } from './esquemas/mapa.ts';
import {
  CrencaErrada,
  EstadoDaHistoria,
  EstadoDePendencia,
  EstadoDePersonagemNoRegistro,
  FatoEscondido,
  FatoFixoManual,
  FatoRevelado,
  RegistroDeContinuidade,
  RelacaoNoRegistro,
  TipoDeFatoFixo,
} from './esquemas/continuidade.ts';
import {
  Acontecimento,
  ConfigDaSerie,
  Historia,
  MAX_CAPITULOS_DA_SERIE,
  MIN_CAPITULOS_DA_SERIE,
  PassoDoNovoConto,
  RitmoDoPlanejamento,
} from './esquemas/historia.ts';
import { Origem } from './esquemas/comuns.ts';
import {
  ExemploDeFala,
  JeitoDeCriar,
  MAX_EXEMPLOS_DE_FALA,
  NestaHistoria,
  Personagem,
  Relacao,
} from './esquemas/personagem.ts';
import { Cota, DiagnosticoDoProvedor } from './esquemas/ia.ts';
import { RegraRapida } from './esquemas/regras.ts';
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
export const RespostaDeSaude = z.object({
  app: z.literal(NOME_DO_APP),
  versao: z.string(),
  publicado: z.boolean().optional(),
});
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

/** `GET /api/boas-vindas`: o que a tela de primeira execução precisa saber. */
export const RespostaDeBoasVindas = z.object({
  concluida: z.boolean(),
  /** Onde as histórias ficam guardadas. */
  pastaDeDados: z.string(),
  guia: z.object({
    /** Já existe um guia na pasta de dados. */
    existe: z.boolean(),
    caracteres: z.number().int(),
    /** O app trouxe o guia de preferências para copiar. */
    inicialDisponivel: z.boolean(),
    inicialCaracteres: z.number().int(),
  }),
});
export type RespostaDeBoasVindas = z.infer<typeof RespostaDeBoasVindas>;

/** `POST /api/boas-vindas/concluir` */
export const PedidoParaConcluirBoasVindas = z.object({ usarGuia: z.boolean() });
export type PedidoParaConcluirBoasVindas = z.infer<typeof PedidoParaConcluirBoasVindas>;

/** O tamanho a partir do qual o guia deixa os pedidos pesados (05_interface.md, seção 6.7). */
export const LIMITE_DO_GUIA = 60_000;

/** `GET /api/gosto/guia`. `versao` identifica o texto lido, para detectar edição em outra janela. */
export const RespostaDoGuia = z.object({ texto: z.string(), versao: z.string() });
export type RespostaDoGuia = z.infer<typeof RespostaDoGuia>;

/** `PUT /api/gosto/guia`: `versao` é a que a tela leu por último. */
export const PedidoParaGravarOGuia = z.object({ texto: z.string(), versao: z.string() });
export type PedidoParaGravarOGuia = z.infer<typeof PedidoParaGravarOGuia>;

export const RespostaDeRegras = z.array(RegraRapida);

/** `POST /api/gosto/regras` */
export const PedidoDeNovaRegra = z.object({
  texto: z.string().trim().min(1).max(400),
  tipo: z.enum(['fazer', 'evitar']),
  /** Veio de um "Mudar algo" desta história: a regra fica marcada como aprendida. */
  historiaDeOrigem: Id.optional(),
});
export type PedidoDeNovaRegra = z.infer<typeof PedidoDeNovaRegra>;

/** Um capítulo que eu avaliei, com a história de onde veio (aba Avaliações de Meu gosto). */
export const AvaliacaoDeCapitulo = z.object({
  historiaId: Id,
  historiaTitulo: z.string(),
  capitulo: z.number().int().positive(),
  tituloDoCapitulo: z.string(),
  nota: z.enum(['gostei', 'nao_gostei']),
  comentario: z.string().optional(),
  em: DataHora,
});
export type AvaliacaoDeCapitulo = z.infer<typeof AvaliacaoDeCapitulo>;

/** `GET /api/gosto/avaliacoes`: da mais recente para a mais antiga. */
export const RespostaDeAvaliacoes = z.array(AvaliacaoDeCapitulo);
export type RespostaDeAvaliacoes = z.infer<typeof RespostaDeAvaliacoes>;

/** `PATCH /api/gosto/regras/:id` */
export const MudancaDeRegra = z.object({
  texto: z.string().trim().min(1).max(400).optional(),
  tipo: z.enum(['fazer', 'evitar']).optional(),
  ativa: z.boolean().optional(),
});
export type MudancaDeRegra = z.infer<typeof MudancaDeRegra>;

/** `POST /api/historias`: começa um conto ou série em planejamento. */
export const PedidoDeNovaHistoria = z.object({
  tipo: z.enum(['conto', 'serie']).default('conto'),
  titulo: z.string().trim().max(200).default(''),
  capitulosPlanejados: z
    .number()
    .int()
    .min(MIN_CAPITULOS_DA_SERIE)
    .max(MAX_CAPITULOS_DA_SERIE)
    .optional(),
});
export type PedidoDeNovaHistoria = z.infer<typeof PedidoDeNovaHistoria>;

export const RespostaDeHistorias = z.array(Historia);

/** `POST /api/historias/:id/renomear`: muda o título e, se der, o nome da pasta. */
export const PedidoDeRenomear = z.object({ titulo: z.string().trim().min(1).max(200) });

export const CopiaDeSeguranca = z.object({
  nome: z.string(),
  tamanho: z.number(),
  criadaEm: DataHora,
});
export type CopiaDeSeguranca = z.infer<typeof CopiaDeSeguranca>;

export const ItemDaLixeira = z.object({
  id: z.string(),
  tipo: z.enum(['historia', 'regra', 'personagem']),
  titulo: z.string(),
  excluidaEm: DataHora,
});
export type ItemDaLixeira = z.infer<typeof ItemDaLixeira>;

/** O `origem.json` de cada história ou personagem na lixeira. */
export const OrigemNaLixeira = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('historia'),
    pasta: z.string(),
    titulo: z.string(),
    excluidaEm: DataHora,
  }),
  z.object({
    tipo: z.literal('personagem'),
    personagemId: Id,
    /** Só quando era a cópia de uma história (tirada do elenco). */
    historiaId: Id.optional(),
    titulo: z.string(),
    excluidaEm: DataHora,
  }),
]);
export type OrigemNaLixeira = z.infer<typeof OrigemNaLixeira>;

/** `GET /api/dados` */
export const RespostaDeDados = z.object({
  pasta: z.string(),
  versao: z.string(),
  copias: z.array(CopiaDeSeguranca),
  lixeira: z.array(ItemDaLixeira),
});

/** `POST /api/historias/:id/lixeira` */
export const RespostaDaLixeira = z.object({ id: z.string() });

/**
 * `PATCH /api/historias/:id`: só o que mudou. `rascunhoDoPassoAPasso: null` encerra o
 * planejamento (a história deixa de ser um rascunho).
 */
export const MudancaDeHistoria = z
  .object({
    titulo: z.string().trim().max(200),
    premissa: Escolha,
    personagensSimples: z.array(z.object({ nome: z.string(), descricao: z.string() })),
    tamanho: Tamanho,
    serie: ConfigDaSerie,
    ia: z.partialRecord(GrupoDeTarefa, IdDoModelo),
    arquivada: z.boolean(),
    capa: z.object({ cor: CorDeCapa }),
    /** "Continuar de onde parei": o capítulo e a posição de leitura (0 a 1). */
    ultimaLeitura: z.object({
      capitulo: z.number().int().positive(),
      posicao: z.number().min(0).max(1),
    }),
    rascunhoDoPassoAPasso: z
      .object({
        passo: PassoDoNovoConto,
        iaCriaPersonagens: z.boolean().optional(),
        ritmo: RitmoDoPlanejamento.optional(),
      })
      .nullable(),
    /** A lista inteira da Rodada 5 (substitui a anterior). */
    acontecimentos: z.array(Acontecimento).max(30),
  })
  .partial();
export type MudancaDeHistoria = z.infer<typeof MudancaDeHistoria>;

/** `PATCH /api/historias/:id/escolhas`: por campo; `null` volta o campo ao começo ("A IA decide"). */
export const MudancaDeEscolhas = z.record(z.string(), Escolha.nullable());
export type MudancaDeEscolhas = z.infer<typeof MudancaDeEscolhas>;

/** `GET /api/historias/:id/capitulos` */
export const RespostaDeCapitulos = z.array(CapituloInfo);

/** Um aviso da revisão enriquecido com quantas vezes o trecho aparece no texto atual. */
export const AvisoDeRevisaoComStatus = AvisoDeRevisao.extend({
  ocorrencias: z.number().int().nonnegative(),
  aplicavel: z.boolean(),
});
export type AvisoDeRevisaoComStatus = z.infer<typeof AvisoDeRevisaoComStatus>;

/**
 * `GET /api/historias/:id/capitulos/:n`: o que a tela de escrita e leitura precisa. `capitulo` é
 * vazio antes de qualquer texto; `trabalhoId` é o último trabalho que escreveu (ou planejou) este
 * capítulo, se ainda estiver na lista.
 */
export const RespostaDeCapitulo = z.object({
  capitulo: CapituloInfo.nullable(),
  texto: z.string(),
  plano: PlanoDeCenas.nullable(),
  trabalhoId: Id.nullable(),
  revisaoAvisos: z.array(AvisoDeRevisaoComStatus).optional(),
});
export type RespostaDeCapitulo = z.infer<typeof RespostaDeCapitulo>;

/** `GET /api/historias/:id/capitulos/:n/raio-x` */
export const RespostaDeRaioX = z.object({
  raioX: ResultadoDoRaioX,
});
export type RespostaDeRaioX = z.infer<typeof RespostaDeRaioX>;

/** `POST /api/historias/:id/capitulos/:n/revisar` */
export const PedidoDeRevisarCapitulo = z.object({
  modelo: IdDoModelo.optional(),
});
export type PedidoDeRevisarCapitulo = z.infer<typeof PedidoDeRevisarCapitulo>;

/** `POST /api/historias/:id/capitulos/:n/revisao/aplicar` */
export const PedidoDeAplicarRevisao = z.object({
  avisoIds: z.array(Id).min(1),
});
export type PedidoDeAplicarRevisao = z.infer<typeof PedidoDeAplicarRevisao>;

export const RespostaDeAplicarRevisao = z.object({
  capitulo: CapituloInfo,
  revisaoAvisos: z.array(AvisoDeRevisaoComStatus),
  aplicados: z.number().int().nonnegative(),
  ignoradosPorTrecho: z.array(Id),
  versaoCriada: z.number().int().positive().nullable(),
});
export type RespostaDeAplicarRevisao = z.infer<typeof RespostaDeAplicarRevisao>;

export const RespostaDeIgnorarAviso = z.object({
  capitulo: CapituloInfo,
  revisaoAvisos: z.array(AvisoDeRevisaoComStatus),
});
export type RespostaDeIgnorarAviso = z.infer<typeof RespostaDeIgnorarAviso>;

/** `POST /api/historias/:id/capitulos/:n/escrever` */
export const PedidoDeEscrita = z.object({
  /** "Neste capítulo eu quero..." */
  pedido: z.string().trim().max(2000).optional(),
  tamanho: Tamanho.optional(),
  /** A IA escolhida para escrever (senão, a padrão da história ou da configuração). */
  modelo: IdDoModelo.optional(),
});
export type PedidoDeEscrita = z.infer<typeof PedidoDeEscrita>;

/** `POST /api/historias/:id/capitulos/:n/plano`: só o plano de cenas, sem escrever. */
export const PedidoDePlano = z.object({
  tamanho: Tamanho.optional(),
  modelo: IdDoModelo.optional(),
});
export type PedidoDePlano = z.infer<typeof PedidoDePlano>;

/** `PUT /api/historias/:id/capitulos/:n/plano`: o texto das cenas que eu mudei. */
export const EdicaoDoPlano = z.object({
  cenas: z.array(
    z.object({
      numero: z.number().int().positive(),
      objetivo: z.string().trim().min(1).max(1000).optional(),
      local: z.string().trim().min(1).max(300).optional(),
      momento: z.string().trim().min(1).max(300).optional(),
      avancoEmocional: z.string().trim().min(1).max(600).optional(),
    }),
  ),
});
export type EdicaoDoPlano = z.infer<typeof EdicaoDoPlano>;

/** `POST /api/historias/:id/capitulos/:n/continuar`: retoma um capítulo incompleto. */
export const PedidoParaContinuar = z.object({ modelo: IdDoModelo.optional() });
export type PedidoParaContinuar = z.infer<typeof PedidoParaContinuar>;

/** `POST /api/historias/:id/capitulos/:n/refazer` */
export const PedidoParaRefazer = z.object({
  instrucao: z.string().trim().max(2000).optional(),
  planoNovo: z.boolean().optional(),
  modelo: IdDoModelo.optional(),
});
export type PedidoParaRefazer = z.infer<typeof PedidoParaRefazer>;

/** `POST /api/historias/:id/capitulos/:n/mudar`: um pedido livre ou um ajuste rápido. */
export const PedidoDeMudanca = z
  .object({
    pedido: z.string().trim().min(1).max(2000).optional(),
    ajuste: z.enum(IDS_DOS_AJUSTES).optional(),
    modelo: IdDoModelo.optional(),
  })
  .refine((p) => (p.pedido === undefined) !== (p.ajuste === undefined), 'Um pedido ou um ajuste.');
export type PedidoDeMudanca = z.infer<typeof PedidoDeMudanca>;

/**
 * `POST /api/historias/:id/capitulos/:n/trecho`: ajusta só o trecho selecionado. `trecho` é o texto
 * como aparece na tela; o servidor o procura no capítulo e recusa se não achar ou se aparecer
 * mais de uma vez.
 */
export const PedidoDeTrecho = z
  .object({
    trecho: z.string().trim().min(1).max(40_000),
    acao: z.enum(IDS_DAS_ACOES_DE_TRECHO),
    /** Obrigatório em `mudar_tom` e `mudar_fala`; opcional nas outras. */
    instrucao: z.string().trim().min(1).max(500).optional(),
    modelo: IdDoModelo.optional(),
  })
  .refine(
    (p) => !ACOES_DE_TRECHO[p.acao].pedeInstrucao || p.instrucao !== undefined,
    'Diga como deve ficar.',
  );
export type PedidoDeTrecho = z.infer<typeof PedidoDeTrecho>;

/** `PUT /api/historias/:id/capitulos/:n/texto`: `anterior` é o texto que a tela leu por último. */
export const PedidoDeEdicao = z.object({ texto: z.string().max(600_000), anterior: z.string() });
export type PedidoDeEdicao = z.infer<typeof PedidoDeEdicao>;

/** `GET /api/historias/:id/capitulos/:n/versoes/:v` */
export const RespostaDeVersao = z.object({ titulo: z.string(), texto: z.string() });
export type RespostaDeVersao = z.infer<typeof RespostaDeVersao>;

/** `PUT /api/historias/:id/capitulos/:n/avaliacao`: `nota: null` tira a avaliação. */
export const PedidoDeAvaliacao = z.object({
  nota: z.enum(['gostei', 'nao_gostei']).nullable(),
  comentario: z.string().trim().max(2000).optional(),
});
export type PedidoDeAvaliacao = z.infer<typeof PedidoDeAvaliacao>;

/** Uma história em que o personagem aparece (tem uma cópia no elenco dela). */
export const HistoriaDoPersonagem = z.object({ id: Id, titulo: z.string(), cor: CorDeCapa });
export type HistoriaDoPersonagem = z.infer<typeof HistoriaDoPersonagem>;

/** `GET /api/personagens` (lista) e `GET /api/personagens/:id`: a ficha e onde ela aparece. */
export const PersonagemDaGaleria = Personagem.extend({
  historias: z.array(HistoriaDoPersonagem),
});
export type PersonagemDaGaleria = z.infer<typeof PersonagemDaGaleria>;
export const RespostaDePersonagens = z.array(PersonagemDaGaleria);

/**
 * `POST /api/personagens`. "Com ajuda da IA" e "A IA cria" chegam com os campos que a IA
 * preencheu (`criar_personagem`, todos com origem "ia").
 */
export const PedidoDeNovoPersonagem = z.object({
  jeitoDeCriar: JeitoDeCriar.default('eu_preencho'),
  inspiradoEmMim: z.boolean().default(false),
  ideia: z.string().trim().max(2000).optional(),
  campos: z.record(z.string(), Escolha).default({}),
  /** O resumo de uma linha que veio com a ficha da IA (`criar_personagem`). */
  resumo: z.string().trim().max(300).optional(),
});
export type PedidoDeNovoPersonagem = z.infer<typeof PedidoDeNovoPersonagem>;

/**
 * `PATCH /api/personagens/:id` e `PATCH /api/historias/:id/elenco/:personagemId`: só o que mudou.
 * Os campos mesclam um a um; `null` esvazia o campo. `nestaHistoria` só vale na cópia.
 */
export const MudancaDePersonagem = z
  .object({
    campos: z.record(z.string(), Escolha.nullable()),
    relacoes: z.array(Relacao),
    inspiradoEmMim: z.boolean(),
    nestaHistoria: NestaHistoria,
    /** "" apaga o resumo. */
    resumo: z.string().trim().max(300),
    /** A lista inteira, já na ordem da ficha. */
    exemplosDeFala: z.array(ExemploDeFala).max(MAX_EXEMPLOS_DE_FALA),
  })
  .partial();
export type MudancaDePersonagem = z.infer<typeof MudancaDePersonagem>;

/** `POST /api/historias/:id/elenco`: copia um personagem da galeria para a história. */
export const PedidoDeElenco = z.object({ personagemId: Id });
export type PedidoDeElenco = z.infer<typeof PedidoDeElenco>;

/** `GET /api/historias/:id/elenco`: as cópias dos personagens desta história. */
export const RespostaDeElenco = z.array(Personagem);

/** `GET /api/historias/:id/biblia` */
export const RespostaDaBiblia = z.object({
  biblia: Biblia.nullable(),
  versaoAprovada: z.number().int().positive().nullable(),
  mudouDesdeAprovacao: z.boolean(),
  trabalhoId: Id.nullable(),
  versoes: z.array(ResumoDeVersaoDaBiblia),
});
export type RespostaDaBiblia = z.infer<typeof RespostaDaBiblia>;

/** `PUT /api/historias/:id/biblia`: `versaoEsperada` detecta edição em outra janela (`409`). */
export const PedidoParaGravarBiblia = z.object({
  biblia: Biblia,
  versaoEsperada: z.number().int().positive(),
});
export type PedidoParaGravarBiblia = z.infer<typeof PedidoParaGravarBiblia>;

/** `PATCH /api/historias/:id/biblia/itens/:item` */
export const MudancaDeItemDaBiblia = z
  .object({
    texto: z.string().max(10_000),
    origem: Origem,
    travado: z.boolean(),
    versaoEsperada: z.number().int().positive(),
  })
  .partial();
export type MudancaDeItemDaBiblia = z.infer<typeof MudancaDeItemDaBiblia>;

/** `POST /api/historias/:id/biblia/itens` */
export const PedidoDeNovoItemDaBiblia = z.object({
  secaoId: IdDaSecaoDaBiblia,
  texto: z.string().max(10_000).default(''),
  origem: Origem.default('eu'),
});
export type PedidoDeNovoItemDaBiblia = z.infer<typeof PedidoDeNovoItemDaBiblia>;

/** `POST /api/historias/:id/biblia/gerar` */
export const PedidoDeGerarBiblia = z.object({
  modelo: IdDoModelo.optional(),
});
export type PedidoDeGerarBiblia = z.infer<typeof PedidoDeGerarBiblia>;

/** `POST /api/historias/:id/biblia/secoes/:secao/refazer` */
export const PedidoDeRefazerSecaoDaBiblia = z.object({
  instrucao: z.string().trim().max(2000).optional(),
  modelo: IdDoModelo.optional(),
});
export type PedidoDeRefazerSecaoDaBiblia = z.infer<typeof PedidoDeRefazerSecaoDaBiblia>;

/** `POST /api/historias/:id/biblia/aprovar` */
export const RespostaDeAprovarBiblia = z.object({
  biblia: Biblia,
  trabalhoId: Id.nullable(),
});
export type RespostaDeAprovarBiblia = z.infer<typeof RespostaDeAprovarBiblia>;

/** `GET /api/historias/:id/mapa` */
export const RespostaDoMapa = z.object({
  mapa: MapaDeCapitulos.nullable(),
  /** Acontecimentos visíveis da rodada 5 (sem os ocultos), para exibir no mapa e na linha do tempo. */
  acontecimentos: z.array(Acontecimento),
  versoes: z.array(ResumoDeVersaoDoMapa),
  /** Capítulos que já têm texto guardado: a mudança de rumo não mexe neles. */
  capitulosComTexto: z.array(z.number().int().positive()),
  trabalhoId: Id.nullable(),
});
export type RespostaDoMapa = z.infer<typeof RespostaDoMapa>;

/** `PUT /api/historias/:id/mapa`: `versaoEsperada` detecta edição em outra janela (`409`). */
export const PedidoParaGravarMapa = z.object({
  mapa: MapaDeCapitulos,
  versaoEsperada: z.number().int().positive(),
});
export type PedidoParaGravarMapa = z.infer<typeof PedidoParaGravarMapa>;

/** `PATCH /api/historias/:id/mapa/capitulos/:numero`: edita um capítulo (travar não muda a versão). */
export const MudancaDeCapituloDoMapa = z
  .object({
    tituloProvisorio: z.string().max(160),
    objetivo: z.string().max(2000),
    cenasPrincipais: z.array(z.string().max(600)).max(20),
    avancoEmocional: z.string().max(1000),
    conflito: z.string().max(1000),
    final: z.object({ tipo: TipoDeFinal, descricao: z.string().max(600) }),
    /** `null` volta ao tamanho padrão da série. */
    tamanho: Tamanho.nullable(),
    acontecimentos: z.array(Id),
    travado: z.boolean(),
    versaoEsperada: z.number().int().positive(),
  })
  .partial();
export type MudancaDeCapituloDoMapa = z.infer<typeof MudancaDeCapituloDoMapa>;

/** `POST /api/historias/:id/mapa/gerar` */
export const PedidoDeGerarMapa = z.object({
  modelo: IdDoModelo.optional(),
});
export type PedidoDeGerarMapa = z.infer<typeof PedidoDeGerarMapa>;

/** `POST /api/historias/:id/mapa/capitulos/:numero/refazer` */
export const PedidoDeRefazerCapituloDoMapa = z.object({
  instrucao: z.string().trim().max(2000).optional(),
  modelo: IdDoModelo.optional(),
});
export type PedidoDeRefazerCapituloDoMapa = z.infer<typeof PedidoDeRefazerCapituloDoMapa>;

/** `POST /api/historias/:id/mapa/reordenar`: lista com todos os números de capítulo na nova ordem. */
export const PedidoParaReordenarMapa = z.object({
  ordem: z.array(z.number().int().positive()).min(2),
  versaoEsperada: z.number().int().positive().optional(),
});
export type PedidoParaReordenarMapa = z.infer<typeof PedidoParaReordenarMapa>;

/** `POST /api/historias/:id/mapa/juntar`: junta `numero` com `numero + 1`. */
export const PedidoParaJuntarCapitulos = z.object({
  numero: z.number().int().positive(),
  versaoEsperada: z.number().int().positive().optional(),
});
export type PedidoParaJuntarCapitulos = z.infer<typeof PedidoParaJuntarCapitulos>;

/** `POST /api/historias/:id/mapa/dividir`: divide o capítulo `numero` em dois. */
export const PedidoParaDividirCapitulo = z.object({
  numero: z.number().int().positive(),
  /** Quantas cenas ficam na parte 1 (o restante vai para a parte 2). */
  corteCenas: z.number().int().nonnegative().optional(),
  tituloParte2: z.string().trim().max(160).optional(),
  objetivoParte2: z.string().trim().max(2000).optional(),
  /** Ids dos acontecimentos deste capítulo que vão para a parte 2 (os outros ficam na parte 1). */
  acontecimentosParte2: z.array(Id).optional(),
  versaoEsperada: z.number().int().positive().optional(),
});
export type PedidoParaDividirCapitulo = z.infer<typeof PedidoParaDividirCapitulo>;

/** `GET /api/historias/:id/continuidade` */
export const RespostaDaContinuidade = z.object({
  registros: z.array(RegistroDeContinuidade),
  fatosManuais: z.array(FatoFixoManual),
  estado: EstadoDaHistoria,
  trabalhoId: Id.nullable(),
});
export type RespostaDaContinuidade = z.infer<typeof RespostaDaContinuidade>;

/** `PUT /api/historias/:id/continuidade/:n`: salva correções manuais num registro. */
export const PedidoParaSalvarRegistro = z.object({
  periodo: z.string().trim().max(300).default(''),
  resumoFactual: z.string().trim().max(5000).default(''),
  resumoCurto: z.string().trim().max(500).default(''),
  personagens: z.array(EstadoDePersonagemNoRegistro).default([]),
  relacoes: z.array(RelacaoNoRegistro).default([]),
  revelado: z.array(FatoRevelado).default([]),
  escondido: z.array(FatoEscondido).default([]),
  pendencias: z
    .array(
      z.object({
        id: Id.optional(),
        descricao: z.string().trim().min(1).max(600),
        estado: EstadoDePendencia,
        desde: z.number().int().positive(),
      }),
    )
    .default([]),
  fatosFixos: z
    .array(
      z.object({
        id: Id.optional(),
        fato: z.string().trim().min(1).max(500),
        tipo: TipoDeFatoFixo,
      }),
    )
    .default([]),
  proximoPasso: z.string().trim().max(1000).default(''),
});
export type PedidoParaSalvarRegistro = z.infer<typeof PedidoParaSalvarRegistro>;

/** Resposta de `PUT /api/historias/:id/continuidade/:n` */
export const RespostaDeSalvarRegistro = z.object({
  registro: RegistroDeContinuidade,
  estado: EstadoDaHistoria,
});
export type RespostaDeSalvarRegistro = z.infer<typeof RespostaDeSalvarRegistro>;

/** `POST /api/historias/:id/continuidade/:n/gerar` */
export const PedidoDeGerarContinuidade = z.object({
  modelo: IdDoModelo.optional(),
  reescrito: z.boolean().optional(),
});
export type PedidoDeGerarContinuidade = z.infer<typeof PedidoDeGerarContinuidade>;

/** `POST /api/historias/:id/continuidade/desatualizados/confirmar` */
export const PedidoDeConfirmarDesatualizados = z.object({
  capitulos: z.array(z.number().int().positive()).optional(),
});
export type PedidoDeConfirmarDesatualizados = z.infer<typeof PedidoDeConfirmarDesatualizados>;

/** `POST /api/historias/:id/continuidade/fatos-manuais` */
export const PedidoDeNovoFatoManual = z.object({
  fato: z.string().trim().min(1).max(500),
  tipo: TipoDeFatoFixo.default('outro'),
  capitulo: z.number().int().positive().optional(),
});
export type PedidoDeNovoFatoManual = z.infer<typeof PedidoDeNovoFatoManual>;

/** `PATCH /api/historias/:id/continuidade/fatos-manuais/:fatoId` */
export const MudancaDeFatoManual = z
  .object({
    fato: z.string().trim().min(1).max(500),
    tipo: TipoDeFatoFixo,
    capitulo: z.number().int().positive().nullable(),
  })
  .partial();
export type MudancaDeFatoManual = z.infer<typeof MudancaDeFatoManual>;

export const RespostaDeFatoManual = z.object({
  fato: FatoFixoManual,
  estado: EstadoDaHistoria,
});
export type RespostaDeFatoManual = z.infer<typeof RespostaDeFatoManual>;

export const RespostaDeEstado = z.object({
  estado: EstadoDaHistoria,
});
export type RespostaDeEstado = z.infer<typeof RespostaDeEstado>;

export { CrencaErrada };

/** `POST /api/historias/:id/mapa/total`: muda o número de capítulos da série. */
export const PedidoParaMudarTotal = z.object({
  total: z.number().int().min(MIN_CAPITULOS_DA_SERIE).max(MAX_CAPITULOS_DA_SERIE),
  modelo: IdDoModelo.optional(),
  instrucao: z.string().max(2000).optional(),
  versaoEsperada: z.number().int().positive(),
});
export type PedidoParaMudarTotal = z.infer<typeof PedidoParaMudarTotal>;

/** `trabalhoId: null` quando nada precisava de IA e a mudança já valeu. */
export const RespostaDeMudarTotal = z.object({ trabalhoId: z.string().nullable() });
export type RespostaDeMudarTotal = z.infer<typeof RespostaDeMudarTotal>;

/** `POST /api/historias/:id/transformar-em-serie`. */
export const PedidoParaTransformarEmSerie = z.object({
  capitulos: z.number().int().min(MIN_CAPITULOS_DA_SERIE).max(MAX_CAPITULOS_DA_SERIE),
  tamanho: Tamanho.optional(),
  modelo: IdDoModelo.optional(),
  instrucao: z.string().max(2000).optional(),
});
export type PedidoParaTransformarEmSerie = z.infer<typeof PedidoParaTransformarEmSerie>;

/** Os formatos de `POST /api/exportar`. */
export const FORMATOS_DE_EXPORTACAO = ['docx', 'pdf', 'epub', 'md', 'txt'] as const;
export const FormatoDeExportacao = z.enum(FORMATOS_DE_EXPORTACAO);
export type FormatoDeExportacao = z.infer<typeof FormatoDeExportacao>;

/**
 * `POST /api/exportar`: devolve o arquivo (não JSON). Sem `capitulos`, vão todos os que têm texto.
 * `biblia` junta a bíblia ao fim do arquivo; sozinha (com `capitulos: []`), exporta só a bíblia.
 */
export const PedidoDeExportar = z.object({
  historiaId: Id,
  capitulos: z.array(z.number().int().positive()).max(2000).optional(),
  biblia: z.boolean().optional(),
  formato: FormatoDeExportacao,
});
export type PedidoDeExportar = z.infer<typeof PedidoDeExportar>;
