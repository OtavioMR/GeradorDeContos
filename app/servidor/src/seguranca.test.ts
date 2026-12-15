import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CABECALHO_DA_CHAVE } from '@gc/compartilhado';
import {
  cabecalhosValidos,
  CHAVE_DE_TESTE,
  criarAmbiente,
  HOST_DE_TESTE,
  PORTA_DE_TESTE,
  type AmbienteDeTeste,
} from './testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
beforeEach(async () => {
  ambiente = await criarAmbiente();
});
afterEach(async () => {
  await ambiente.fechar();
});

const pedir = (
  extra: { url?: string; headers?: Record<string, string>; method?: 'GET' | 'PATCH' | 'POST' } = {},
) =>
  ambiente.app.inject({
    method: extra.method ?? 'GET',
    url: extra.url ?? '/api/config',
    headers: extra.headers ?? cabecalhosValidos,
  });

describe('segurança: chave', () => {
  it('pedido sem a chave é recusado', async () => {
    const resposta = await pedir({ headers: { host: HOST_DE_TESTE } });
    expect(resposta.statusCode).toBe(401);
    expect(resposta.json()).toMatchObject({ erro: { codigo: 'NAO_AUTORIZADO' } });
  });

  it('pedido com a chave errada é recusado', async () => {
    const resposta = await pedir({
      headers: { host: HOST_DE_TESTE, [CABECALHO_DA_CHAVE]: 'errada' },
    });
    expect(resposta.statusCode).toBe(401);
  });

  it('pedido com a chave certa passa', async () => {
    const resposta = await pedir();
    expect(resposta.statusCode).toBe(200);
  });

  it('uma gravação sem a chave não grava', async () => {
    const resposta = await ambiente.app.inject({
      method: 'PATCH',
      url: '/api/config',
      headers: { host: HOST_DE_TESTE },
      payload: { aparencia: { tema: 'claro' } },
    });
    expect(resposta.statusCode).toBe(401);
    const depois = await pedir();
    expect(depois.json<{ aparencia: { tema: string } }>().aparencia.tema).toBe('escuro');
  });

  it('a chave não vale na URL para rotas comuns, só no canal de eventos', async () => {
    const resposta = await pedir({
      url: `/api/config?chave=${CHAVE_DE_TESTE}`,
      headers: { host: HOST_DE_TESTE },
    });
    expect(resposta.statusCode).toBe(401);
  });

  it('a verificação de saúde não pede chave (o lançador usa)', async () => {
    const resposta = await pedir({ url: '/api/saude', headers: { host: HOST_DE_TESTE } });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toMatchObject({ app: 'gerador-de-contos' });
  });
});

describe('segurança: Origin', () => {
  it('Origin de outro site é recusado, mesmo com a chave certa', async () => {
    const resposta = await pedir({
      headers: { ...cabecalhosValidos, origin: 'https://site-malicioso.example' },
    });
    expect(resposta.statusCode).toBe(403);
    expect(resposta.json()).toMatchObject({ erro: { codigo: 'ORIGEM_INVALIDA' } });
  });

  it('Origin de outra porta do próprio PC também é recusado', async () => {
    const resposta = await pedir({
      headers: { ...cabecalhosValidos, origin: `http://127.0.0.1:${PORTA_DE_TESTE + 1}` },
    });
    expect(resposta.statusCode).toBe(403);
  });

  it('Origin "null" (página isolada) é recusado', async () => {
    const resposta = await pedir({ headers: { ...cabecalhosValidos, origin: 'null' } });
    expect(resposta.statusCode).toBe(403);
  });

  it('o Origin do próprio app passa, por 127.0.0.1 ou por localhost', async () => {
    const um = await pedir({
      headers: { ...cabecalhosValidos, origin: `http://127.0.0.1:${PORTA_DE_TESTE}` },
    });
    expect(um.statusCode).toBe(200);
    const dois = await pedir({
      headers: {
        host: `localhost:${PORTA_DE_TESTE}`,
        [CABECALHO_DA_CHAVE]: CHAVE_DE_TESTE,
        origin: `http://localhost:${PORTA_DE_TESTE}`,
      },
    });
    expect(dois.statusCode).toBe(200);
  });

  it('uma gravação com Origin de outro site não grava (sem CORS)', async () => {
    const resposta = await ambiente.app.inject({
      method: 'PATCH',
      url: '/api/config',
      headers: { ...cabecalhosValidos, origin: 'https://site-malicioso.example' },
      payload: { aparencia: { tema: 'claro' } },
    });
    expect(resposta.statusCode).toBe(403);
    expect(resposta.headers['access-control-allow-origin']).toBeUndefined();
    expect((await pedir()).json<{ aparencia: { tema: string } }>().aparencia.tema).toBe('escuro');
  });
});

describe('segurança: Host (DNS rebinding)', () => {
  it('Host que não é 127.0.0.1 ou localhost com a porta certa é recusado', async () => {
    for (const host of [
      'evil.example',
      'evil.example:4317',
      '127.0.0.1',
      `127.0.0.1:${PORTA_DE_TESTE + 1}`,
    ]) {
      const resposta = await pedir({ headers: { host, [CABECALHO_DA_CHAVE]: CHAVE_DE_TESTE } });
      expect(resposta.statusCode, host).toBe(403);
      expect(resposta.json()).toMatchObject({ erro: { codigo: 'HOST_INVALIDO' } });
    }
  });

  it('vale também para a verificação de saúde', async () => {
    const resposta = await pedir({ url: '/api/saude', headers: { host: 'evil.example' } });
    expect(resposta.statusCode).toBe(403);
  });
});

describe('segurança: cabeçalhos', () => {
  it('toda resposta leva a política de segurança de conteúdo e nosniff', async () => {
    const resposta = await pedir();
    const politica = String(resposta.headers['content-security-policy']);
    expect(politica).toContain("default-src 'self'");
    expect(politica).toContain("script-src 'self'");
    expect(politica).toContain("frame-ancestors 'none'");
    expect(politica).not.toMatch(/https?:\/\//);
    expect(resposta.headers['x-content-type-options']).toBe('nosniff');
    expect(resposta.headers['cache-control']).toBe('no-store');
  });

  it('rota que não existe devolve o erro no formato padrão', async () => {
    const resposta = await pedir({ url: '/api/nao-existe' });
    expect(resposta.statusCode).toBe(404);
    expect(resposta.json()).toMatchObject({ erro: { codigo: 'NAO_ENCONTRADO' } });
  });
});
