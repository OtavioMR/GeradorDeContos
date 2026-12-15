import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Config } from '@gc/compartilhado';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
beforeEach(async () => {
  ambiente = await criarAmbiente();
});
afterEach(async () => {
  await ambiente.fechar();
});

const ler = async () =>
  Config.parse(
    (
      await ambiente.app.inject({ method: 'GET', url: '/api/config', headers: cabecalhosValidos })
    ).json(),
  );
const mudar = (corpo: unknown) =>
  ambiente.app.inject({
    method: 'PATCH',
    url: '/api/config',
    headers: cabecalhosValidos,
    payload: corpo as object,
  });

describe('/api/config', () => {
  it('pasta nova: devolve a configuração padrão sem criar arquivo', async () => {
    const config = await ler();
    expect(config.aparencia.tema).toBe('escuro');
    await expect(fs.stat(join(ambiente.pasta, 'config.json'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it('muda o tema, grava em config.json e lembra na leitura seguinte', async () => {
    const resposta = await mudar({ aparencia: { tema: 'claro' } });
    expect(resposta.statusCode).toBe(200);
    expect((await ler()).aparencia.tema).toBe('claro');

    const noDisco = JSON.parse(await fs.readFile(join(ambiente.pasta, 'config.json'), 'utf8')) as {
      formato: number;
      aparencia: { tema: string; tamanhoDaLetra: number };
    };
    expect(noDisco.formato).toBe(1);
    expect(noDisco.aparencia).toMatchObject({ tema: 'claro', tamanhoDaLetra: 19 });
  });

  it('mudar uma coisa não desfaz as outras', async () => {
    await mudar({ aparencia: { tema: 'claro' } });
    await mudar({ aparencia: { tamanhoDaLetra: 22 } });
    const config = await ler();
    expect(config.aparencia).toMatchObject({ tema: 'claro', tamanhoDaLetra: 22 });
  });

  it('mudanças ao mesmo tempo (duas janelas) são todas aplicadas', async () => {
    await Promise.all([
      mudar({ aparencia: { tema: 'claro' } }),
      mudar({ aparencia: { tamanhoDaLetra: 21 } }),
      mudar({ avancado: { depuracao: true } }),
      mudar({ dados: { manterBackups: 5 } }),
    ]);
    const config = await ler();
    expect(config.aparencia).toMatchObject({ tema: 'claro', tamanhoDaLetra: 21 });
    expect(config.avancado.depuracao).toBe(true);
    expect(config.dados.manterBackups).toBe(5);
  });

  it('recusa valores que não existem, sem gravar', async () => {
    expect((await mudar({ aparencia: { tema: 'roxo' } })).statusCode).toBe(400);
    expect((await mudar({ aparencia: { tamanhoDaLetra: 99 } })).statusCode).toBe(400);
    expect((await ler()).aparencia.tema).toBe('escuro');
    await expect(fs.stat(join(ambiente.pasta, 'config.json'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it('config.json de uma versão mais nova: avisa e não grava por cima', async () => {
    const futuro = '{"formato":99,"coisa":"nova"}';
    await fs.writeFile(join(ambiente.pasta, 'config.json'), futuro);
    const resposta = await mudar({ aparencia: { tema: 'claro' } });
    expect(resposta.statusCode).toBe(409);
    expect(resposta.json()).toMatchObject({ erro: { codigo: 'FORMATO_MAIS_NOVO' } });
    expect(await fs.readFile(join(ambiente.pasta, 'config.json'), 'utf8')).toBe(futuro);
  });
});
