import type { IdDoModelo, Tamanho } from '@gc/compartilhado';
import { chamar } from '../../dados/cliente.ts';
import type { ControleDoRascunho } from './useRascunho.ts';

export type ModoDeInicioDoCapitulo = 'plano' | 'escrever';

/**
 * Garante que o planejamento está salvo no servidor, dispara o plano ou a escrita do capítulo 1 e
 * devolve o caminho para navegar até a tela do capítulo.
 */
export async function iniciarPrimeiroCapitulo(
  controle: ControleDoRascunho,
  modo: ModoDeInicioDoCapitulo,
  opcoes: { tamanho: Tamanho; modelo: IdDoModelo },
): Promise<string> {
  const id = await controle.garantirSalvo();
  const base = `/api/historias/${id}/capitulos/1`;
  await chamar(modo === 'plano' ? `${base}/plano` : `${base}/escrever`, {
    metodo: 'POST',
    corpo: opcoes,
  });
  return `/historia/${id}/capitulo/1`;
}
