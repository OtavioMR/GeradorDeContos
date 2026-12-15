import { promises as fs } from 'node:fs';
import type { z } from 'zod';
import { ErroDeDados } from './erros.ts';
import { filaGlobal, type FilaDeEscrita } from './filaDeEscrita.ts';
import { gravarArquivo, type OpcoesDeGravacao } from './gravacaoSegura.ts';
import { migrarDados, type DefinicaoDeMigracoes } from './migracoes.ts';

export interface OpcoesDoArmazem extends OpcoesDeGravacao {
  fila?: FilaDeEscrita;
  /** Se informado, formatos antigos são convertidos e formatos novos são recusados. */
  migracoes?: DefinicaoDeMigracoes;
  /** Chamado antes de regravar um arquivo migrado: faz a cópia de segurança do arquivo antigo. */
  antesDeMigrar?: (caminho: string) => Promise<void>;
}

export function serializar(valor: unknown): string {
  return `${JSON.stringify(valor, null, 2)}\n`;
}

async function lerTexto(caminho: string): Promise<string | undefined> {
  try {
    return await fs.readFile(caminho, 'utf8');
  } catch (erro) {
    if ((erro as { code?: string }).code === 'ENOENT') return undefined;
    throw erro;
  }
}

/** Lê um JSON e confere com o esquema. Devolve `undefined` se o arquivo não existe. */
export async function lerJson<S extends z.ZodType>(
  caminho: string,
  esquema: S,
  opcoes: OpcoesDoArmazem = {},
): Promise<z.infer<S> | undefined> {
  const texto = await lerTexto(caminho);
  if (texto === undefined) return undefined;

  let bruto: unknown;
  try {
    bruto = JSON.parse(texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto);
  } catch {
    throw new ErroDeDados(caminho, 'O arquivo não é um JSON válido');
  }
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) {
    throw new ErroDeDados(caminho, 'O arquivo não tem um objeto JSON');
  }

  let dados = bruto as Record<string, unknown>;
  if (opcoes.migracoes) {
    const resultado = migrarDados(caminho, dados, opcoes.migracoes);
    dados = resultado.dados;
    if (resultado.migrou) {
      await opcoes.antesDeMigrar?.(caminho);
      const validado = validar(caminho, esquema, dados);
      // Direto, sem a fila: a leitura pode estar rodando dentro de `atualizarJson`, que já está nela.
      await gravarArquivo(caminho, serializar(validado), opcoes);
      return validado;
    }
  }
  return validar(caminho, esquema, dados);
}

function validar<S extends z.ZodType>(caminho: string, esquema: S, dados: unknown): z.infer<S> {
  const resultado = esquema.safeParse(dados);
  if (!resultado.success) {
    const problemas = resultado.error.issues
      .slice(0, 3)
      .map((problema) => `${problema.path.join('.') || '(raiz)'}: ${problema.message}`)
      .join('; ');
    throw new ErroDeDados(caminho, `O conteúdo não bate com o formato esperado: ${problemas}`);
  }
  return resultado.data;
}

const filaDe = (opcoes: OpcoesDoArmazem) => opcoes.fila ?? filaGlobal;

/** Valida e grava um JSON com gravação segura, na fila do arquivo. */
export async function gravarJson<S extends z.ZodType>(
  caminho: string,
  esquema: S,
  valor: z.input<S>,
  opcoes: OpcoesDoArmazem = {},
): Promise<z.infer<S>> {
  const validado = validar(caminho, esquema, valor);
  await filaDe(opcoes).executar(caminho, () =>
    gravarArquivo(caminho, serializar(validado), opcoes),
  );
  return validado;
}

/**
 * Lê, transforma e grava, tudo na fila do arquivo: duas mudanças seguidas não se atropelam.
 * `padrao` é usado quando o arquivo ainda não existe.
 */
export async function atualizarJson<S extends z.ZodType>(
  caminho: string,
  esquema: S,
  padrao: () => z.infer<S>,
  mudar: (atual: z.infer<S>) => z.infer<S>,
  opcoes: OpcoesDoArmazem = {},
): Promise<z.infer<S>> {
  return filaDe(opcoes).executar(caminho, async () => {
    const atual = (await lerJson(caminho, esquema, opcoes)) ?? padrao();
    const novo = validar(caminho, esquema, mudar(atual));
    await gravarArquivo(caminho, serializar(novo), opcoes);
    return novo;
  });
}

/** Grava um texto (Markdown, por exemplo) com gravação segura, na fila do arquivo. */
export async function gravarTexto(
  caminho: string,
  texto: string,
  opcoes: OpcoesDoArmazem = {},
): Promise<void> {
  await filaDe(opcoes).executar(caminho, () => gravarArquivo(caminho, texto, opcoes));
}

export async function lerTextoOpcional(caminho: string): Promise<string | undefined> {
  return lerTexto(caminho);
}
