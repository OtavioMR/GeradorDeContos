import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { ErroDePastaOcupada } from './erros.ts';

export const NOME_DA_TRAVA = '.trava';

export function processoEstaVivo(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (erro) {
    // EPERM: o processo existe, só não temos permissão para mexer nele.
    return (erro as { code?: string }).code === 'EPERM';
  }
}

export interface Trava {
  liberar(): Promise<void>;
}

/**
 * Impede dois servidores na mesma pasta de dados. A trava é um arquivo com o número do processo.
 * Uma trava de um processo que já morreu (queda de energia, por exemplo) é refeita.
 */
export async function adquirirTrava(
  pasta: string,
  pid: number = process.pid,
  estaVivo: (pid: number) => boolean = processoEstaVivo,
): Promise<Trava> {
  const caminho = join(pasta, NOME_DA_TRAVA);

  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      // "wx": só cria se ainda não existir, e a criação é atômica.
      await fs.writeFile(caminho, String(pid), { flag: 'wx' });
      return {
        async liberar() {
          const atual = await fs.readFile(caminho, 'utf8').catch(() => undefined);
          if (atual?.trim() === String(pid)) await fs.rm(caminho, { force: true });
        },
      };
    } catch (erro) {
      if ((erro as { code?: string }).code !== 'EEXIST') throw erro;
    }

    const dono = Number.parseInt((await fs.readFile(caminho, 'utf8').catch(() => '')).trim(), 10);
    if (Number.isInteger(dono) && dono !== pid && estaVivo(dono)) {
      throw new ErroDePastaOcupada(pasta, dono);
    }
    await fs.rm(caminho, { force: true });
  }
  throw new Error(`Não consegui criar a trava da pasta de dados: ${caminho}`);
}
