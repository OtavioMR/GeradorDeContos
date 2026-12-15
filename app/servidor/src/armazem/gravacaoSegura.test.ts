import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gravarArquivo, sistemaDeArquivosReal, type SistemaDeArquivos } from './gravacaoSegura.ts';
import { pastaTemporaria, removerPasta } from '../testes/ajudas.ts';

let pasta: string;
beforeEach(async () => {
  pasta = await pastaTemporaria();
});
afterEach(async () => {
  await removerPasta(pasta);
});

const erroDoWindows = (codigo: string) => Object.assign(new Error(codigo), { code: codigo });

describe('gravação segura', () => {
  it('grava o arquivo, cria as pastas que faltam e não deixa temporário para trás', async () => {
    const caminho = join(pasta, 'a', 'b', 'dados.json');
    await gravarArquivo(caminho, '{"ok":true}');
    expect(await fs.readFile(caminho, 'utf8')).toBe('{"ok":true}');
    expect(await fs.readdir(join(pasta, 'a', 'b'))).toEqual(['dados.json']);
  });

  it('troca o conteúdo antigo pelo novo', async () => {
    const caminho = join(pasta, 'dados.json');
    await gravarArquivo(caminho, 'antigo');
    await gravarArquivo(caminho, 'novo');
    expect(await fs.readFile(caminho, 'utf8')).toBe('novo');
  });

  it('gravação interrompida no meio: o arquivo antigo continua inteiro', async () => {
    const caminho = join(pasta, 'capitulo.md');
    await gravarArquivo(caminho, 'texto antigo, inteiro e bom');

    // Simula a queda de energia: grava só metade do temporário e para.
    const quedaDeEnergia: SistemaDeArquivos = {
      ...sistemaDeArquivosReal,
      async gravarTemporario(destino, conteudo) {
        const texto = String(conteudo);
        await fs.writeFile(destino, texto.slice(0, Math.floor(texto.length / 2)));
        throw new Error('queda de energia');
      },
    };

    await expect(
      gravarArquivo(caminho, 'texto novo que nunca chega inteiro', { fs: quedaDeEnergia }),
    ).rejects.toThrow('queda de energia');

    expect(await fs.readFile(caminho, 'utf8')).toBe('texto antigo, inteiro e bom');
    // O pedaço pela metade também é limpo.
    expect(await fs.readdir(pasta)).toEqual(['capitulo.md']);
  });

  it('arquivo travado pelo Windows: tenta de novo até conseguir', async () => {
    const caminho = join(pasta, 'dados.json');
    await gravarArquivo(caminho, 'antigo');

    let falhas = 0;
    const travado: SistemaDeArquivos = {
      ...sistemaDeArquivosReal,
      async trocar(de, para) {
        if (falhas < 3) {
          falhas++;
          throw erroDoWindows(falhas === 1 ? 'EPERM' : falhas === 2 ? 'EBUSY' : 'EACCES');
        }
        await sistemaDeArquivosReal.trocar(de, para);
      },
    };

    await gravarArquivo(caminho, 'novo', { fs: travado, esperaMs: 1 });
    expect(falhas).toBe(3);
    expect(await fs.readFile(caminho, 'utf8')).toBe('novo');
    expect(await fs.readdir(pasta)).toEqual(['dados.json']);
  });

  it('arquivo que continua travado: desiste depois das tentativas e preserva o antigo', async () => {
    const caminho = join(pasta, 'dados.json');
    await gravarArquivo(caminho, 'antigo');

    let tentativas = 0;
    const semprePreso: SistemaDeArquivos = {
      ...sistemaDeArquivosReal,
      trocar() {
        tentativas++;
        return Promise.reject(erroDoWindows('EPERM'));
      },
    };

    await expect(
      gravarArquivo(caminho, 'novo', { fs: semprePreso, tentativas: 4, esperaMs: 1 }),
    ).rejects.toMatchObject({ code: 'EPERM' });
    expect(tentativas).toBe(4);
    expect(await fs.readFile(caminho, 'utf8')).toBe('antigo');
    expect(await fs.readdir(pasta)).toEqual(['dados.json']);
  });

  it('outros erros não são repetidos', async () => {
    let tentativas = 0;
    const semEspaco: SistemaDeArquivos = {
      ...sistemaDeArquivosReal,
      trocar() {
        tentativas++;
        return Promise.reject(erroDoWindows('ENOSPC'));
      },
    };
    await expect(
      gravarArquivo(join(pasta, 'x.json'), 'x', { fs: semEspaco, esperaMs: 1 }),
    ).rejects.toMatchObject({ code: 'ENOSPC' });
    expect(tentativas).toBe(1);
  });
});
