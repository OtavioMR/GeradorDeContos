import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { dirname } from 'node:path';

/** As operações de disco que a gravação usa. Os testes trocam por versões que falham. */
export interface SistemaDeArquivos {
  criarPasta(caminho: string): Promise<void>;
  /** Grava o conteúdo inteiro e força a ida para o disco. */
  gravarTemporario(caminho: string, conteudo: string | Uint8Array): Promise<void>;
  trocar(de: string, para: string): Promise<void>;
  remover(caminho: string): Promise<void>;
}

export const sistemaDeArquivosReal: SistemaDeArquivos = {
  async criarPasta(caminho) {
    await fs.mkdir(caminho, { recursive: true });
  },
  async gravarTemporario(caminho, conteudo) {
    const arquivo = await fs.open(caminho, 'w');
    try {
      await arquivo.writeFile(conteudo);
      await arquivo.sync();
    } finally {
      await arquivo.close();
    }
  },
  async trocar(de, para) {
    await fs.rename(de, para);
  },
  async remover(caminho) {
    await fs.rm(caminho, { force: true });
  },
};

export interface OpcoesDeGravacao {
  fs?: SistemaDeArquivos;
  /** Quantas vezes tentar trocar o arquivo se o Windows estiver segurando. Padrão: 8. */
  tentativas?: number;
  /** Espera inicial entre as tentativas, em ms; dobra a cada vez. Padrão: 25. */
  esperaMs?: number;
}

/** Erros que o Windows dá quando o antivírus, o indexador ou o OneDrive segura o arquivo. */
const CODIGOS_DE_ARQUIVO_TRAVADO = new Set(['EPERM', 'EBUSY', 'EACCES']);

export function arquivoEstaTravado(erro: unknown): boolean {
  const codigo = (erro as { code?: unknown } | null)?.code;
  return typeof codigo === 'string' && CODIGOS_DE_ARQUIVO_TRAVADO.has(codigo);
}

const esperar = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Grava num arquivo temporário e troca pelo definitivo. Se algo falhar no meio (queda de energia,
 * disco cheio), o arquivo antigo continua inteiro. Se o Windows estiver segurando o arquivo,
 * a troca é tentada de novo algumas vezes.
 */
export async function gravarArquivo(
  caminho: string,
  conteudo: string | Uint8Array,
  opcoes: OpcoesDeGravacao = {},
): Promise<void> {
  const sistema = opcoes.fs ?? sistemaDeArquivosReal;
  const tentativas = opcoes.tentativas ?? 8;
  let espera = opcoes.esperaMs ?? 25;

  await sistema.criarPasta(dirname(caminho));
  const temporario = `${caminho}.${randomBytes(4).toString('hex')}.tmp`;

  try {
    await sistema.gravarTemporario(temporario, conteudo);
    for (let tentativa = 1; ; tentativa++) {
      try {
        await sistema.trocar(temporario, caminho);
        return;
      } catch (erro) {
        if (!arquivoEstaTravado(erro) || tentativa >= tentativas) throw erro;
        await esperar(espera);
        espera = Math.min(espera * 2, 1000);
      }
    }
  } catch (erro) {
    await sistema.remover(temporario).catch(() => undefined);
    throw erro;
  }
}
