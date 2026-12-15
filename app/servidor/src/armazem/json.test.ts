import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ErroDeDados, ErroDeFormatoMaisNovo } from './erros.ts';
import { atualizarJson, gravarJson, lerJson } from './json.ts';
import { pastaTemporaria, removerPasta } from '../testes/ajudas.ts';

const Contador = z.object({ formato: z.literal(2), total: z.number(), nome: z.string() });
const MIGRACOES = {
  formatoAtual: 2,
  migracoes: {
    1: (dados: Record<string, unknown>) => ({
      ...dados,
      nome: typeof dados.titulo === 'string' ? dados.titulo : 'sem nome',
    }),
  },
};

let pasta: string;
beforeEach(async () => {
  pasta = await pastaTemporaria();
});
afterEach(async () => {
  await removerPasta(pasta);
});

describe('leitura e gravação de JSON', () => {
  it('arquivo que não existe devolve undefined', async () => {
    expect(await lerJson(join(pasta, 'nada.json'), Contador)).toBeUndefined();
  });

  it('grava formatado, lê de volta e valida', async () => {
    const caminho = join(pasta, 'c.json');
    await gravarJson(caminho, Contador, { formato: 2, total: 3, nome: 'a' });
    expect(await fs.readFile(caminho, 'utf8')).toBe(
      '{\n  "formato": 2,\n  "total": 3,\n  "nome": "a"\n}\n',
    );
    expect(await lerJson(caminho, Contador)).toEqual({ formato: 2, total: 3, nome: 'a' });
  });

  it('não grava dado inválido e não mexe no arquivo antigo', async () => {
    const caminho = join(pasta, 'c.json');
    await gravarJson(caminho, Contador, { formato: 2, total: 1, nome: 'a' });
    await expect(
      gravarJson(caminho, Contador, { formato: 2, total: 'muitos' } as never),
    ).rejects.toBeInstanceOf(ErroDeDados);
    expect((await lerJson(caminho, Contador))?.total).toBe(1);
  });

  it('arquivo com conteúdo fora do formato dá um erro claro', async () => {
    const caminho = join(pasta, 'c.json');
    await fs.writeFile(caminho, '{"formato":2,"total":"x"}');
    await expect(lerJson(caminho, Contador)).rejects.toThrow(/não bate com o formato esperado/);
    await fs.writeFile(caminho, 'isto não é json');
    await expect(lerJson(caminho, Contador)).rejects.toThrow(/não é um JSON válido/);
  });

  it('lê arquivo salvo com marca de ordem de bytes (BOM)', async () => {
    const caminho = join(pasta, 'c.json');
    await fs.writeFile(caminho, '\uFEFF{"formato":2,"total":1,"nome":"a"}');
    expect((await lerJson(caminho, Contador))?.nome).toBe('a');
  });

  it('mudanças seguidas no mesmo arquivo não se atropelam', async () => {
    const caminho = join(pasta, 'c.json');
    const somar = () =>
      atualizarJson(
        caminho,
        Contador,
        () => ({ formato: 2 as const, total: 0, nome: 'x' }),
        (atual) => ({ ...atual, total: atual.total + 1 }),
      );
    await Promise.all(Array.from({ length: 25 }, somar));
    expect((await lerJson(caminho, Contador))?.total).toBe(25);
  });
});

describe('migrações de formato', () => {
  it('formato antigo: copia o arquivo antes, converte e regrava', async () => {
    const caminho = join(pasta, 'c.json');
    await fs.writeFile(caminho, '{"formato":1,"total":4,"titulo":"antigo"}');
    const copiados: string[] = [];

    const lido = await lerJson(caminho, Contador, {
      migracoes: MIGRACOES,
      antesDeMigrar: async (arquivo) => {
        copiados.push(await fs.readFile(arquivo, 'utf8'));
      },
    });

    expect(lido).toEqual({ formato: 2, total: 4, nome: 'antigo' });
    expect(copiados).toEqual(['{"formato":1,"total":4,"titulo":"antigo"}']);
    expect(JSON.parse(await fs.readFile(caminho, 'utf8'))).toMatchObject({
      formato: 2,
      nome: 'antigo',
    });
  });

  it('formato igual ao do app: não mexe no arquivo', async () => {
    const caminho = join(pasta, 'c.json');
    const original = '{"formato":2,"total":1,"nome":"a"}';
    await fs.writeFile(caminho, original);
    await lerJson(caminho, Contador, { migracoes: MIGRACOES });
    expect(await fs.readFile(caminho, 'utf8')).toBe(original);
  });

  it('formato mais novo que o do app: recusa e não grava nada', async () => {
    const caminho = join(pasta, 'c.json');
    const original = '{"formato":3,"total":1,"nome":"futuro"}';
    await fs.writeFile(caminho, original);
    await expect(lerJson(caminho, Contador, { migracoes: MIGRACOES })).rejects.toBeInstanceOf(
      ErroDeFormatoMaisNovo,
    );
    await expect(
      atualizarJson(
        caminho,
        Contador,
        () => ({ formato: 2 as const, total: 0, nome: '' }),
        (a) => a,
        {
          migracoes: MIGRACOES,
        },
      ),
    ).rejects.toBeInstanceOf(ErroDeFormatoMaisNovo);
    expect(await fs.readFile(caminho, 'utf8')).toBe(original);
  });
});
