import { campoPorId, camposDoContoBasico, type Campo } from './campos.ts';
import type { Escolha } from './esquemas/comuns.ts';

/** As cinco marcas de origem da tela (05_interface.md, seção 9.2). */
export type MarcaDeOrigem = 'eu' | 'ia_decide' | 'ia_decidiu' | 'tanto_faz' | 'aberto';

/**
 * Onde cada campo começa, enquanto não há escolha gravada: "A IA decide", salvo nos campos que
 * podem ficar para depois (o final), que começam "Em aberto" (decisão D35).
 */
export function escolhaInicial(campo: Campo): Escolha {
  return campo.permiteEmAberto ? { origem: 'aberto' } : { origem: 'ia' };
}

/** A escolha de um campo, ou a inicial se ainda não houve nenhuma. */
export function escolhaDoCampo(escolhas: Readonly<Record<string, Escolha>>, campo: Campo): Escolha {
  return escolhas[campo.id] ?? escolhaInicial(campo);
}

export function marcaDaEscolha(escolha: Escolha): MarcaDeOrigem {
  if (escolha.livre) return 'tanto_faz';
  if (escolha.origem === 'aberto') return 'aberto';
  if (escolha.origem === 'eu') return 'eu';
  return escolha.valor !== undefined && escolha.valor !== '' ? 'ia_decidiu' : 'ia_decide';
}

/** Os campos do passo a passo que ainda esperam a decisão da IA ("A IA decide", sem valor). */
export function camposQueAIaDecide(escolhas: Readonly<Record<string, Escolha>>): Campo[] {
  return camposDoContoBasico().filter(
    (campo) => marcaDaEscolha(escolhaDoCampo(escolhas, campo)) === 'ia_decide',
  );
}

/** Uma escolha gravada de um campo que o catálogo não conhece é ignorada (formato antigo). */
export function escolhasConhecidas(
  escolhas: Readonly<Record<string, Escolha>>,
): [Campo, Escolha][] {
  const lista: [Campo, Escolha][] = [];
  for (const [id, escolha] of Object.entries(escolhas)) {
    const campo = campoPorId(id);
    if (campo) lista.push([campo, escolha]);
  }
  return lista;
}
