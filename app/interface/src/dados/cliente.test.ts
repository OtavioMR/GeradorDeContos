import { afterEach, describe, expect, it, vi } from 'vitest';
import { Config, configPadrao } from '@gc/compartilhado';
import { chamar, ErroDeApi, lerChave } from './cliente.ts';
import { CHAVE, prepararPagina } from '../testes/renderizar.tsx';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('cliente da API', () => {
  it('lê a chave de segurança que o servidor escreveu na página', () => {
    prepararPagina();
    expect(lerChave()).toBe(CHAVE);
  });

  it('manda a chave em todo pedido e devolve a resposta conferida', async () => {
    prepararPagina();
    const falso = vi.fn(() => json(configPadrao()));
    vi.stubGlobal('fetch', falso);

    const config = await chamar('/api/config', { esquema: Config });
    expect(config.aparencia.tema).toBe('escuro');
    expect(falso).toHaveBeenCalledWith('/api/config', {
      method: 'GET',
      headers: { 'x-chave': CHAVE },
    });
  });

  it('com corpo, manda JSON', async () => {
    prepararPagina();
    const falso = vi.fn(() => json(configPadrao()));
    vi.stubGlobal('fetch', falso);
    await chamar('/api/config', { metodo: 'PATCH', corpo: { aparencia: { tema: 'claro' } } });
    expect(falso).toHaveBeenCalledWith('/api/config', {
      method: 'PATCH',
      headers: { 'x-chave': CHAVE, 'content-type': 'application/json' },
      body: '{"aparencia":{"tema":"claro"}}',
    });
  });

  it('entende o erro no formato padrão da API', async () => {
    prepararPagina();
    vi.stubGlobal('fetch', () =>
      json(
        {
          erro: {
            codigo: 'COTA_ESGOTADA',
            mensagem: 'A cota acabou.',
            acoes: ['trocar_ia', 'esperar'],
          },
        },
        429,
      ),
    );
    await expect(chamar('/api/x')).rejects.toMatchObject({
      name: 'ErroDeApi',
      status: 429,
      codigo: 'COTA_ESGOTADA',
      message: 'A cota acabou.',
      acoes: ['trocar_ia', 'esperar'],
    });
  });

  it('erro fora do formato padrão vira uma mensagem genérica, sem texto técnico', async () => {
    prepararPagina();
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response('<html>502</html>', { status: 502 })),
    );
    const erro = await chamar('/api/x').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeApi);
    expect((erro as ErroDeApi).message).not.toContain('html');
  });

  it('resposta que não bate com o esquema é recusada', async () => {
    prepararPagina();
    vi.stubGlobal('fetch', () => json({ formato: 1, algo: 'estranho' }));
    await expect(chamar('/api/config', { esquema: Config })).rejects.toMatchObject({
      codigo: 'RESPOSTA_INVALIDA',
    });
  });

  it('servidor desligado: erro claro de conexão', async () => {
    prepararPagina();
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(chamar('/api/config')).rejects.toMatchObject({ codigo: 'SEM_CONEXAO', status: 0 });
  });
});
