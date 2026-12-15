import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = join(dirname(fileURLToPath(import.meta.url)), 'amostras');

/** Uma saída real gravada de um dos programas (copiada de planejamento/amostras/saidas_dos_programas). */
export function lerAmostra(nome: string): string {
  return readFileSync(join(pasta, nome), 'utf8');
}

export function linhasDaAmostra(nome: string): string[] {
  return lerAmostra(nome)
    .split(/\r?\n/)
    .filter((linha) => linha.trim() !== '');
}
