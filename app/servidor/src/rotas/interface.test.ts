import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  cabecalhosValidos,
  CHAVE_DE_TESTE,
  criarAmbiente,
  HOST_DE_TESTE,
  pastaTemporaria,
  removerPasta,
  type AmbienteDeTeste,
} from '../testes/ajudas.ts';

const PAGINA =
  '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><title>App</title></head><body><div id="raiz"></div></body></html>';

let ambiente: AmbienteDeTeste;
let pastaDaInterface: string;
beforeEach(async () => {
  pastaDaInterface = await pastaTemporaria('gc-interface-');
  await fs.mkdir(join(pastaDaInterface, 'assets'));
  await fs.writeFile(join(pastaDaInterface, 'index.html'), PAGINA);
  await fs.writeFile(join(pastaDaInterface, 'assets', 'app.js'), 'console.log("oi");');
  ambiente = await criarAmbiente({ pastaDaInterface });
});
afterEach(async () => {
  await ambiente.fechar();
  await removerPasta(pastaDaInterface);
});

const pegar = (url: string) =>
  ambiente.app.inject({ method: 'GET', url, headers: { host: HOST_DE_TESTE } });

describe('página do app', () => {
  it('a página inicial leva a chave de segurança e o tema escolhido, sem piscada', async () => {
    await ambiente.app.inject({
      method: 'PATCH',
      url: '/api/config',
      headers: cabecalhosValidos,
      payload: { aparencia: { tema: 'claro' } },
    });
    const resposta = await pegar('/');
    expect(resposta.statusCode).toBe(200);
    expect(resposta.headers['content-type']).toContain('text/html');
    expect(resposta.body).toContain('<html data-tema="claro" lang="pt-BR">');
    expect(resposta.body).toContain(`<meta name="gc-chave" content="${CHAVE_DE_TESTE}">`);
    expect(resposta.headers['cache-control']).toBe('no-store');
    expect(String(resposta.headers['content-security-policy'])).toContain("script-src 'self'");
  });

  it('sem configuração salva, abre no tema escuro', async () => {
    expect((await pegar('/')).body).toContain('data-tema="escuro"');
  });

  it('endereços de tela (/historia/abc) devolvem a mesma página, para o React Router resolver', async () => {
    const resposta = await pegar('/historia/abc12345/capitulo/1');
    expect(resposta.statusCode).toBe(200);
    expect(resposta.body).toContain('id="raiz"');
  });

  it('serve os arquivos da interface', async () => {
    const resposta = await pegar('/assets/app.js');
    expect(resposta.statusCode).toBe(200);
    expect(resposta.body).toContain('console.log');
  });

  it('arquivo que não existe dá 404 (não a página)', async () => {
    const resposta = await pegar('/assets/nao-existe.js');
    expect(resposta.statusCode).toBe(404);
  });

  it('a página não é servida para um Host estranho', async () => {
    const resposta = await ambiente.app.inject({
      method: 'GET',
      url: '/',
      headers: { host: 'evil.example' },
    });
    expect(resposta.statusCode).toBe(403);
    expect(resposta.body).not.toContain(CHAVE_DE_TESTE);
  });
});
