import { promises as fs } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ErroDePastaProtegida } from './erros.ts';
import { pastaDeDadosReal, prepararPasta, resolverPastaDeDados } from './pasta.ts';
import { pastaTemporaria, removerPasta } from '../testes/ajudas.ts';

const casa = join('C:', 'Users', 'teste');
const app = resolve('C:/projeto');

describe('qual pasta de dados usar', () => {
  it('desenvolvimento: .dados-dev na raiz do projeto', () => {
    expect(
      resolverPastaDeDados({ variavel: undefined, producao: false, pastaDoApp: app, casa }),
    ).toBe(resolve(app, '.dados-dev'));
  });

  it('desenvolvimento: nunca a pasta real, nem por GC_DADOS nem pelo local.json', () => {
    const real = pastaDeDadosReal(casa);
    expect(() =>
      resolverPastaDeDados({ variavel: real, producao: false, pastaDoApp: app, casa }),
    ).toThrow(ErroDePastaProtegida);
    expect(() =>
      resolverPastaDeDados({
        variavel: real.toUpperCase(),
        producao: false,
        pastaDoApp: app,
        casa,
      }),
    ).toThrow(ErroDePastaProtegida);
  });

  it('GC_DADOS manda quando aponta para outra pasta', () => {
    expect(
      resolverPastaDeDados({ variavel: 'C:/outra', producao: false, pastaDoApp: app, casa }),
    ).toBe(resolve('C:/outra'));
  });

  it('publicado: usa o local.json, ou Documentos\\Histórias - Gerador de Contos', () => {
    expect(
      resolverPastaDeDados({
        variavel: undefined,
        producao: true,
        pastaDoApp: app,
        pastaDoLocalJson: 'D:/minhas-historias',
        casa,
      }),
    ).toBe(resolve('D:/minhas-historias'));
    expect(
      resolverPastaDeDados({ variavel: undefined, producao: true, pastaDoApp: app, casa }),
    ).toBe(resolve(pastaDeDadosReal(casa)));
    expect(pastaDeDadosReal(casa)).toMatch(/Histórias - Gerador de Contos$/);
  });
});

describe('preparar a pasta', () => {
  let pasta: string;
  beforeEach(async () => {
    pasta = join(await pastaTemporaria(), 'dados');
  });
  afterEach(async () => {
    await removerPasta(join(pasta, '..'));
  });

  it('pasta nova: cria tudo e marca a primeira execução; na segunda vez, não', async () => {
    const primeira = await prepararPasta(pasta);
    expect(primeira.primeiraExecucao).toBe(true);
    for (const subpasta of [
      'gosto',
      'historias',
      'trabalhos',
      'lixeira',
      'backups',
      'registros',
      '.ia',
    ]) {
      expect((await fs.stat(join(pasta, subpasta))).isDirectory()).toBe(true);
    }
    expect(await fs.readdir(join(pasta, '.ia'))).toEqual([]);
    // Nenhum arquivo de dados é criado só por ligar o servidor.
    await expect(fs.stat(join(pasta, 'config.json'))).rejects.toMatchObject({ code: 'ENOENT' });

    expect((await prepararPasta(pasta)).primeiraExecucao).toBe(false);
  });
});
