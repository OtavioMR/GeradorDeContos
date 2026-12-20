import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import { VERSAO_DO_APP, prepararPagina, type Tema } from '@gc/compartilhado';
import type { Caminhos } from './armazem/pasta.ts';
import { ErroDeDados, ErroDeFormatoMaisNovo } from './armazem/erros.ts';
import { lerConfig } from './dominio/config.ts';
import { RegistroDeIAs } from './ia/registro.ts';
import type { OpcoesDoFalso } from './ia/falso.ts';
import type { ProvedorDeIA } from './ia/provedor.ts';
import { FilaDeTrabalhos } from './trabalhos/fila.ts';
import {
  receitaCondensarBiblia,
  receitaGerarBiblia,
  receitaRefazerSecaoBiblia,
} from './trabalhos/receitas/biblia.ts';
import { receitaGerarMapa, receitaReplanejarCapitulo } from './trabalhos/receitas/mapa.ts';
import { receitaReplanejarRestante, receitaTransformarEmSerie } from './trabalhos/receitas/rumo.ts';
import { receitaRegistrarContinuidade } from './trabalhos/receitas/continuidade.ts';
import { receitaRevisarCapitulo } from './trabalhos/receitas/revisao.ts';
import { receitaReescreverTrecho } from './trabalhos/receitas/trecho.ts';
import { receitaGerarCapitulo } from './trabalhos/receitas/gerarCapitulo.ts';
import { receitaMudarAlgo } from './trabalhos/receitas/mudarAlgo.ts';
import { receitaTarefaRapida } from './trabalhos/receitas/tarefaRapida.ts';
import { CINCO_MINUTOS_EM_MS, DesligamentoAutomatico } from './desligamentoAutomatico.ts';
import { ErroHttp } from './erros.ts';
import { CanalDeEventos } from './eventos.ts';
import { rotasDeBiblia } from './rotas/biblia.ts';
import { rotasDeMapa } from './rotas/mapa.ts';
import { rotasDeExportar } from './rotas/exportar.ts';
import { rotasDeContinuidade } from './rotas/continuidade.ts';
import { rotasDeCapitulos } from './rotas/capitulos.ts';
import { rotasDeBoasVindas } from './rotas/boasVindas.ts';
import { rotasDeConfig } from './rotas/config.ts';
import { rotasDeDados } from './rotas/dados.ts';
import { rotasDeGosto } from './rotas/gosto.ts';
import { rotasDeHistorias } from './rotas/historias.ts';
import { rotasDeIA } from './rotas/ia.ts';
import { rotasDePersonagens } from './rotas/personagens.ts';
import { rotasDeTrabalhos } from './rotas/trabalhos.ts';
import { rotasDeEventos } from './rotas/eventos.ts';
import { rotasDeSaude } from './rotas/saude.ts';
import { registrarSeguranca } from './seguranca.ts';

export interface OpcoesDoServidor {
  caminhos: Caminhos;
  /** Chave aleatória desta execução. */
  chave: string;
  /** A porta só é conhecida depois que o servidor liga. */
  porta: () => number;
  versao?: string;
  /** Pasta com a interface construída. Sem ela (testes, desenvolvimento), o servidor só tem a API. */
  pastaDaInterface?: string;
  /** Tempo sem janelas até desligar. `false` desliga o recurso (desenvolvimento). */
  esperaDeDesligamentoMs?: number | false;
  aoDesligar?: () => void;
  logger?: FastifyBaseLogger | false;
  primeiraExecucao?: boolean;
  /** O guia de preferências que veio com o app, copiado nas boas-vindas. */
  guiaInicial?: string;
  /** Desenvolvimento: a IA de teste (provedor falso) fica disponível. */
  desenvolvimento?: boolean;
  /** Para testes: velocidade da IA de teste. */
  falso?: OpcoesDoFalso;
  /** Para testes: provedores prontos no lugar dos programas de verdade. */
  provedores?: Partial<Record<'claude' | 'agy' | 'falso', ProvedorDeIA>>;
  /** Para testes: no lugar do Explorador do Windows. */
  abrirPasta?: (pasta: string) => void;
  /** Para testes da fila. */
  opcoesDaFila?: Partial<ConstructorParameters<typeof FilaDeTrabalhos>[0]>;
}

/** O que as rotas precisam saber do servidor. */
export interface Contexto {
  caminhos: Caminhos;
  versao: string;
  eventos: CanalDeEventos;
  primeiraExecucao: boolean;
  /** É o app de uso diário (`npm run publicar`). */
  publicado: boolean;
  /** Caminho do guia que veio com o app (pode não existir). */
  guiaInicial: string | undefined;
  /** Quantos trabalhos de IA estão rodando ou na fila. */
  trabalhosAtivos: () => number;
  ia: RegistroDeIAs;
  fila: FilaDeTrabalhos;
}

export interface ServidorCriado {
  app: FastifyInstance;
  contexto: Contexto;
  desligamento: DesligamentoAutomatico;
}

export async function criarServidor(opcoes: OpcoesDoServidor): Promise<ServidorCriado> {
  const app = Fastify({
    ...(opcoes.logger === undefined || opcoes.logger === false
      ? { logger: false }
      : { loggerInstance: opcoes.logger }),
    bodyLimit: 2 * 1024 * 1024,
  });

  const eventos = new CanalDeEventos();
  const config = () => lerConfig(opcoes.caminhos);
  const ia = new RegistroDeIAs({
    caminhos: opcoes.caminhos,
    config,
    emitir: (evento, dados) => eventos.emitir(evento, dados),
    desenvolvimento: opcoes.desenvolvimento ?? false,
    ...(opcoes.falso ? { falso: opcoes.falso } : {}),
    ...(opcoes.provedores ? { provedores: opcoes.provedores } : {}),
    aviso: (mensagem, dados) => app.log.warn(dados ?? {}, mensagem),
  });
  const fila = new FilaDeTrabalhos({
    caminhos: opcoes.caminhos,
    registro: ia,
    config,
    receitas: {
      tarefa_rapida: receitaTarefaRapida(opcoes.caminhos),
      gerar_capitulo: receitaGerarCapitulo(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      continuar_capitulo: receitaGerarCapitulo(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      refazer_capitulo: receitaGerarCapitulo(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      mudar_algo: receitaMudarAlgo(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      ajuste_rapido: receitaMudarAlgo(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      gerar_biblia: receitaGerarBiblia(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      refazer_secao_biblia: receitaRefazerSecaoBiblia(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      condensar_biblia: receitaCondensarBiblia(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      gerar_mapa: receitaGerarMapa(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      replanejar_capitulo: receitaReplanejarCapitulo(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      replanejar_restante: receitaReplanejarRestante(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      transformar_em_serie: receitaTransformarEmSerie(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      registrar_continuidade: receitaRegistrarContinuidade(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      revisar_capitulo: receitaRevisarCapitulo(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
      reescrever_trecho: receitaReescreverTrecho(opcoes.caminhos, (evento, dados) =>
        eventos.emitir(evento, dados),
      ),
    },
    emitir: (evento, dados) => eventos.emitir(evento, dados),
    log: {
      info: (dados, mensagem) => app.log.info(dados, mensagem),
      warn: (dados, mensagem) => app.log.warn(dados, mensagem),
    },
    ...opcoes.opcoesDaFila,
  });
  const contexto: Contexto = {
    caminhos: opcoes.caminhos,
    versao: opcoes.versao ?? VERSAO_DO_APP,
    eventos,
    primeiraExecucao: opcoes.primeiraExecucao ?? false,
    guiaInicial: opcoes.guiaInicial,
    publicado: !(opcoes.desenvolvimento ?? false) && opcoes.pastaDaInterface !== undefined,
    trabalhosAtivos: () => fila.ativos(),
    ia,
    fila,
  };

  const desligamento = new DesligamentoAutomatico({
    esperaMs:
      opcoes.esperaDeDesligamentoMs === undefined || opcoes.esperaDeDesligamentoMs === false
        ? CINCO_MINUTOS_EM_MS
        : opcoes.esperaDeDesligamentoMs,
    janelasAbertas: () => eventos.quantidade,
    trabalhando: () => contexto.trabalhosAtivos() > 0,
    aoDesligar: () => opcoes.aoDesligar?.(),
  });
  if (opcoes.esperaDeDesligamentoMs !== false) {
    eventos.aoMudarPresenca(() => desligamento.reavaliar());
  }

  registrarSeguranca(app, { chave: opcoes.chave, porta: opcoes.porta });

  app.setErrorHandler((erro, requisicao, resposta) => {
    const tratado = traduzirErro(erro);
    if (tratado.status >= 500) requisicao.log.error({ err: erro }, 'erro no pedido');
    return resposta.status(tratado.status).send(tratado.paraCorpo());
  });

  rotasDeSaude(app, contexto);
  rotasDeEventos(app, contexto);
  rotasDeConfig(app, contexto);
  rotasDeBoasVindas(app, contexto);
  rotasDeGosto(app, contexto);
  rotasDeDados(app, contexto, opcoes.abrirPasta);
  rotasDeHistorias(app, contexto);
  rotasDeBiblia(app, contexto);
  rotasDeMapa(app, contexto);
  rotasDeExportar(app, contexto);
  rotasDeContinuidade(app, contexto);
  rotasDePersonagens(app, contexto);
  rotasDeIA(app, contexto);
  rotasDeCapitulos(app, contexto);
  rotasDeTrabalhos(app, contexto);

  if (opcoes.pastaDaInterface) {
    await servirInterface(app, contexto, opcoes.pastaDaInterface, opcoes.chave);
  }

  app.setNotFoundHandler((_requisicao, resposta) => {
    const erro = new ErroHttp(404, 'NAO_ENCONTRADO', 'Não encontrei o que foi pedido.');
    return resposta.status(erro.status).send(erro.paraCorpo());
  });

  return { app, contexto, desligamento };
}

function traduzirErro(erro: unknown): ErroHttp {
  if (erro instanceof ErroHttp) return erro;
  if (erro instanceof ErroDeFormatoMaisNovo) {
    return new ErroHttp(
      409,
      'FORMATO_MAIS_NOVO',
      'Estes dados foram criados por uma versão mais nova do app. Nada foi gravado.',
    );
  }
  if (erro instanceof ErroDeDados) {
    return new ErroHttp(
      500,
      'ERRO_INTERNO',
      'Não consegui ler um arquivo de dados. Veja o registro do servidor.',
    );
  }
  const { statusCode, validation } = erro as { statusCode?: number; validation?: unknown };
  if (
    validation !== undefined ||
    (statusCode !== undefined && statusCode >= 400 && statusCode < 500)
  ) {
    return new ErroHttp(statusCode ?? 400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
  }
  return new ErroHttp(500, 'ERRO_INTERNO', 'Algo deu errado no servidor.');
}

/** Serve a interface construída. A página inicial leva a chave e o tema escritos dentro. */
async function servirInterface(
  app: FastifyInstance,
  contexto: Contexto,
  pasta: string,
  chave: string,
): Promise<void> {
  await app.register(fastifyStatic, { root: pasta, index: false, wildcard: false });

  const enviarPagina = async (): Promise<string> => {
    const html = await fs.readFile(join(pasta, 'index.html'), 'utf8');
    const tema: Tema = await lerConfig(contexto.caminhos)
      .then((config) => config.aparencia.tema)
      .catch(() => 'escuro' as const);
    return prepararPagina(html, { chave, tema });
  };

  // A página inicial e qualquer endereço de tela (o React Router resolve no navegador).
  app.get('/', async (_requisicao, resposta) =>
    resposta
      .type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(await enviarPagina()),
  );
  app.get('/*', async (requisicao, resposta) => {
    const caminho = requisicao.url.split('?')[0] ?? '/';
    const parecido = /\.[a-z0-9]+$/i.test(caminho);
    if (caminho.startsWith('/api/') || parecido) {
      // Arquivo que não existe (os que existem foram atendidos antes): 404 de verdade.
      try {
        return await resposta.sendFile(caminho.slice(1));
      } catch {
        const erro = new ErroHttp(404, 'NAO_ENCONTRADO', 'Não encontrei o que foi pedido.');
        return resposta.status(404).send(erro.paraCorpo());
      }
    }
    return resposta
      .type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(await enviarPagina());
  });
}
