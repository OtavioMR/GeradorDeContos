import { promises as fs } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { ErroDePastaProtegida } from './erros.ts';

export const NOME_DA_PASTA_REAL = 'Histórias - Gerador de Contos';

/** `Documentos\Histórias - Gerador de Contos` do usuário atual. */
export function pastaDeDadosReal(casa: string = homedir()): string {
  return join(casa, 'Documents', NOME_DA_PASTA_REAL);
}

export interface EntradaDaPasta {
  /** Variável de ambiente `GC_DADOS`. */
  variavel: string | undefined;
  /** O app publicado: lê o `local.json`. No desenvolvimento, nunca usa a pasta real. */
  producao: boolean;
  /** Onde fica o app (a raiz do projeto, ou a pasta `publicado`). */
  pastaDoApp: string;
  /** O `pastaDeDados` do `local.json`, se existir. */
  pastaDoLocalJson?: string | undefined;
  casa?: string;
}

/**
 * Decide onde ficam os dados (03_dados.md, seção 2).
 * - `GC_DADOS` manda em tudo.
 * - Publicado: `local.json`; sem ele, `Documentos\Histórias - Gerador de Contos`.
 * - Desenvolvimento: `.dados-dev` na raiz do projeto, e **nunca** a pasta real.
 */
export function resolverPastaDeDados(entrada: EntradaDaPasta): string {
  const real = resolve(pastaDeDadosReal(entrada.casa));
  const escolhida = entrada.variavel
    ? resolve(entrada.variavel)
    : entrada.producao
      ? resolve(entrada.pastaDoLocalJson ?? real)
      : resolve(entrada.pastaDoApp, '.dados-dev');

  if (!entrada.producao && escolhida.toLowerCase() === real.toLowerCase()) {
    throw new ErroDePastaProtegida(escolhida);
  }
  return escolhida;
}

/** As subpastas e arquivos da pasta de dados (03_dados.md, seção 2.1). */
export function caminhosDe(pasta: string) {
  return {
    raiz: pasta,
    config: join(pasta, 'config.json'),
    gosto: join(pasta, 'gosto'),
    guia: join(pasta, 'gosto', 'guia.md'),
    regras: join(pasta, 'gosto', 'regras.json'),
    personagens: join(pasta, 'personagens'),
    historias: join(pasta, 'historias'),
    trabalhos: join(pasta, 'trabalhos'),
    lixeira: join(pasta, 'lixeira'),
    backups: join(pasta, 'backups'),
    exportados: join(pasta, 'exportados'),
    registros: join(pasta, 'registros'),
    /** Pasta vazia onde as IAs rodam. */
    ia: join(pasta, '.ia'),
  };
}
export type Caminhos = ReturnType<typeof caminhosDe>;

export interface PastaPreparada {
  caminhos: Caminhos;
  /** A pasta não existia: é a primeira execução. */
  primeiraExecucao: boolean;
}

/** Cria a pasta de dados e as subpastas que o servidor usa. Não escreve nenhum arquivo de dados. */
export async function prepararPasta(pasta: string): Promise<PastaPreparada> {
  const existia = await fs
    .stat(pasta)
    .then((info) => info.isDirectory())
    .catch(() => false);
  const caminhos = caminhosDe(pasta);
  for (const subpasta of [
    caminhos.raiz,
    caminhos.gosto,
    caminhos.personagens,
    caminhos.historias,
    caminhos.trabalhos,
    caminhos.lixeira,
    caminhos.backups,
    caminhos.registros,
    caminhos.ia,
  ]) {
    await fs.mkdir(subpasta, { recursive: true });
  }
  return { caminhos, primeiraExecucao: !existia };
}
