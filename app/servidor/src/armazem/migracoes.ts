import { ErroDeFormatoMaisNovo } from './erros.ts';

/** Converte os dados do formato N para o formato N+1. */
export type Migracao = (dados: Record<string, unknown>) => Record<string, unknown>;

export interface DefinicaoDeMigracoes {
  /** O formato que este app entende. */
  formatoAtual: number;
  /** `migracoes[n]` converte do formato `n` para `n + 1`. */
  migracoes: Record<number, Migracao>;
}

export interface ResultadoDaMigracao {
  dados: Record<string, unknown>;
  migrou: boolean;
  de: number;
}

/**
 * Leva os dados lidos do disco até o formato atual (03_dados.md, seção 11).
 * Formato mais novo que o do app: recusa, para nunca gravar por cima.
 */
export function migrarDados(
  caminho: string,
  dados: Record<string, unknown>,
  definicao: DefinicaoDeMigracoes,
): ResultadoDaMigracao {
  const formatoLido = typeof dados.formato === 'number' ? dados.formato : 1;
  if (formatoLido > definicao.formatoAtual) {
    throw new ErroDeFormatoMaisNovo(caminho, formatoLido, definicao.formatoAtual);
  }
  let atual = dados;
  for (let formato = formatoLido; formato < definicao.formatoAtual; formato++) {
    const migracao = definicao.migracoes[formato];
    if (!migracao) {
      throw new Error(`Falta a migração do formato ${formato} para ${formato + 1}: ${caminho}`);
    }
    atual = { ...migracao(atual), formato: formato + 1 };
  }
  return { dados: atual, migrou: formatoLido < definicao.formatoAtual, de: formatoLido };
}
