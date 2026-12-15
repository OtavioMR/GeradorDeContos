import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import { VERSAO_DO_APP, prepararPagina, type Tema } from '@gc/compartilhado';
import type { Caminhos } from './armazem/pasta.ts';
import { ErroDeDados, ErroDeFormatoMaisNovo } from './armazem/erros.ts';
import { lerConfig } from './dominio/config.ts';
import { CINCO_MINUTOS_EM_MS, DesligamentoAutomatico } from './desligamentoAutomatico.ts';
import { ErroHttp } from './erros.ts';
import { CanalDeEventos } from './eventos.ts';
import { rotasDeConfig } from './rotas/config.ts';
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
}

/** O que as rotas precisam saber do servidor. */
export interface Contexto {
  caminhos: Caminhos;
  versao: string;
  eventos: CanalDeEventos;
  primeiraExecucao: boolean;
  /** Quantos trabalhos de IA estão rodando ou na fila (a fila chega no marco 1.2). */
  trabalhosAtivos: () => number;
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
  const contexto: Contexto = {
    caminhos: opcoes.caminhos,
    versao: opcoes.versao ?? VERSAO_DO_APP,
    eventos,
    primeiraExecucao: opcoes.primeiraExecucao ?? false,
    trabalhosAtivos: () => 0,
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
