import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { CABECALHO_DA_CHAVE, PARAMETRO_DA_CHAVE } from '@gc/compartilhado';
import { ErroHttp } from './erros.ts';

/**
 * Política de segurança de conteúdo: a página só carrega coisas dela mesma.
 * Fontes e ícones são locais (02_arquitetura.md, seção 9).
 */
export const POLITICA_DE_CONTEUDO = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export const CABECALHOS_DE_SEGURANCA: Record<string, string> = {
  'content-security-policy': POLITICA_DE_CONTEUDO,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin',
};

export interface OpcoesDeSeguranca {
  /** Chave aleatória criada a cada vez que o servidor liga. */
  chave: string;
  /** A porta só é conhecida depois que o servidor liga. */
  porta: () => number;
}

function iguais(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  return bufferA.length === bufferB.length && timingSafeEqual(bufferA, bufferB);
}

/** Caminhos da API que não pedem a chave (o lançador usa para saber se o servidor já está ligado). */
const ROTAS_SEM_CHAVE = new Set(['/api/saude']);

/** Rotas de eventos: o `EventSource` do navegador não aceita cabeçalhos, então a chave vai na URL. */
const ehRotaDeEventos = (caminho: string) =>
  caminho === '/api/eventos' || /^\/api\/trabalhos\/[^/]+\/eventos$/.test(caminho);

function caminhoDe(requisicao: FastifyRequest): string {
  return requisicao.url.split('?')[0] ?? '';
}

function chaveRecebida(requisicao: FastifyRequest): string | undefined {
  const cabecalho = requisicao.headers[CABECALHO_DA_CHAVE];
  if (typeof cabecalho === 'string') return cabecalho;
  if (ehRotaDeEventos(caminhoDe(requisicao))) {
    const parametros = new URL(requisicao.url, 'http://127.0.0.1').searchParams;
    return parametros.get(PARAMETRO_DA_CHAVE) ?? undefined;
  }
  return undefined;
}

/**
 * Confere em todo pedido: o `Host` (contra DNS rebinding), o `Origin` (contra sites abertos no
 * navegador) e, na API, a chave. Não existe CORS: nenhuma outra origem é aceita.
 */
export function registrarSeguranca(app: FastifyInstance, opcoes: OpcoesDeSeguranca): void {
  app.addHook('onRequest', (requisicao, resposta, pronto) => {
    for (const [nome, valor] of Object.entries(CABECALHOS_DE_SEGURANCA)) {
      resposta.header(nome, valor);
    }

    const porta = opcoes.porta();
    const hostsPermitidos = [`127.0.0.1:${porta}`, `localhost:${porta}`];
    const host = requisicao.headers.host;
    if (host === undefined || !hostsPermitidos.includes(host.toLowerCase())) {
      pronto(new ErroHttp(403, 'HOST_INVALIDO', 'Endereço não permitido.'));
      return;
    }

    const origem = requisicao.headers.origin;
    if (origem !== undefined) {
      const origensPermitidas = hostsPermitidos.map((permitido) => `http://${permitido}`);
      if (!origensPermitidas.includes(origem.toLowerCase())) {
        pronto(new ErroHttp(403, 'ORIGEM_INVALIDA', 'Pedido de outra origem.'));
        return;
      }
    }

    const caminho = caminhoDe(requisicao);
    if (caminho.startsWith('/api/') && !ROTAS_SEM_CHAVE.has(caminho)) {
      const chave = chaveRecebida(requisicao);
      if (chave === undefined || !iguais(chave, opcoes.chave)) {
        pronto(new ErroHttp(401, 'NAO_AUTORIZADO', 'Falta a chave de segurança deste pedido.'));
        return;
      }
      resposta.header('cache-control', 'no-store');
    }
    pronto();
  });
}
