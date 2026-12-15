import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ErroDePastaOcupada } from './erros.ts';
import { adquirirTrava, NOME_DA_TRAVA } from './trava.ts';
import { pastaTemporaria, removerPasta } from '../testes/ajudas.ts';

let pasta: string;
beforeEach(async () => {
  pasta = await pastaTemporaria();
});
afterEach(async () => {
  await removerPasta(pasta);
});

describe('trava da pasta de dados', () => {
  it('cria a trava com o número do processo e a remove ao liberar', async () => {
    const trava = await adquirirTrava(pasta, 1111, () => true);
    expect(await fs.readFile(join(pasta, NOME_DA_TRAVA), 'utf8')).toBe('1111');
    await trava.liberar();
    await expect(fs.stat(join(pasta, NOME_DA_TRAVA))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('recusa um segundo servidor vivo na mesma pasta', async () => {
    await adquirirTrava(pasta, 1111, () => true);
    await expect(adquirirTrava(pasta, 2222, (pid) => pid === 1111)).rejects.toBeInstanceOf(
      ErroDePastaOcupada,
    );
  });

  it('refaz a trava de um processo que já morreu', async () => {
    await fs.writeFile(join(pasta, NOME_DA_TRAVA), '9999');
    const trava = await adquirirTrava(pasta, 2222, () => false);
    expect(await fs.readFile(join(pasta, NOME_DA_TRAVA), 'utf8')).toBe('2222');
    await trava.liberar();
  });

  it('não apaga a trava que passou para outro processo', async () => {
    const trava = await adquirirTrava(pasta, 1111, () => true);
    await fs.writeFile(join(pasta, NOME_DA_TRAVA), '3333');
    await trava.liberar();
    expect(await fs.readFile(join(pasta, NOME_DA_TRAVA), 'utf8')).toBe('3333');
  });

  it('com o processo de verdade: o próprio processo está vivo', async () => {
    const trava = await adquirirTrava(pasta);
    await expect(adquirirTrava(pasta, process.pid + 100000)).rejects.toBeInstanceOf(
      ErroDePastaOcupada,
    );
    await trava.liberar();
  });
});
