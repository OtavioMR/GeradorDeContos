import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * As fontes do app (Alegreya, Alegreya Sans, IM Fell English; licença OFL), em `fontes/` ao lado
 * deste arquivo. No app publicado o servidor é um arquivo só, e `publicar` copia a pasta para junto.
 */
const PASTA = join(dirname(fileURLToPath(import.meta.url)), 'fontes');

export type NomeDaFonte =
  | 'leitura'
  | 'leitura-italico'
  | 'leitura-negrito'
  | 'leitura-negrito-italico'
  | 'ui'
  | 'ui-negrito'
  | 'titulo'
  | 'titulo-italico';

export const ARQUIVO_DA_FONTE: Record<NomeDaFonte, string> = {
  leitura: 'alegreya-latin-400-normal.woff',
  'leitura-italico': 'alegreya-latin-400-italic.woff',
  'leitura-negrito': 'alegreya-latin-700-normal.woff',
  'leitura-negrito-italico': 'alegreya-latin-700-italic.woff',
  ui: 'alegreya-sans-latin-400-normal.woff',
  'ui-negrito': 'alegreya-sans-latin-700-normal.woff',
  titulo: 'im-fell-english-latin-400-normal.woff',
  'titulo-italico': 'im-fell-english-latin-400-italic.woff',
};

const guardadas = new Map<NomeDaFonte, Buffer>();

export function lerFonte(nome: NomeDaFonte): Buffer {
  let dados = guardadas.get(nome);
  if (!dados) {
    dados = readFileSync(join(PASTA, ARQUIVO_DA_FONTE[nome]));
    guardadas.set(nome, dados);
  }
  return dados;
}
