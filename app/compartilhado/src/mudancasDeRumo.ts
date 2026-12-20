import type { CapituloPlanejado } from './esquemas/mapa.ts';
import { MIN_CAPITULOS_DA_SERIE } from './esquemas/historia.ts';

/**
 * Mudanças de rumo (01_produto.md, seção 7.3): ao mudar o número de capítulos, só os capítulos
 * ainda não escritos (e não travados) são replanejados. A tela usa a mesma conta para mostrar o
 * que vai mudar, antes de gastar cota.
 */

/** Travado, já escrito ou com texto guardado (mesmo incompleto): a IA não mexe. */
export function capituloProtegido(
  capitulo: Pick<CapituloPlanejado, 'numero' | 'travado' | 'situacao'>,
  comTexto: ReadonlySet<number>,
): boolean {
  return capitulo.travado || capitulo.situacao !== 'planejado' || comTexto.has(capitulo.numero);
}

export interface PlanoDaMudancaDeTotal {
  /** Menor total possível: não dá para cortar um capítulo protegido. */
  minimo: number;
  mantidos: number[];
  replanejados: number[];
  novos: number[];
  removidos: number[];
}

export function planoDaMudancaDeTotal(
  capitulos: readonly Pick<CapituloPlanejado, 'numero' | 'travado' | 'situacao'>[],
  total: number,
  capitulosComTexto: readonly number[],
): PlanoDaMudancaDeTotal {
  const comTexto = new Set(capitulosComTexto);
  const protegidos = new Set(
    capitulos.filter((cap) => capituloProtegido(cap, comTexto)).map((cap) => cap.numero),
  );
  const atual = capitulos.length;
  const ate = Math.max(total, 0);
  const todos = Array.from({ length: ate }, (_, i) => i + 1);
  return {
    minimo: Math.max(MIN_CAPITULOS_DA_SERIE, ...protegidos, ...comTexto),
    mantidos: todos.filter((n) => n <= atual && protegidos.has(n)),
    replanejados: todos.filter((n) => n <= atual && !protegidos.has(n)),
    novos: todos.filter((n) => n > atual),
    removidos: capitulos.map((cap) => cap.numero).filter((n) => n > total),
  };
}

/** "1 a 3, 5 e 7" para a tela e para os pedidos. */
export function descreverNumeros(numeros: readonly number[]): string {
  const ordenados = [...numeros].sort((a, b) => a - b);
  const faixas: string[] = [];
  for (let i = 0; i < ordenados.length;) {
    let j = i;
    while (ordenados[j + 1] === (ordenados[j] ?? 0) + 1) j++;
    const [inicio, fim] = [ordenados[i], ordenados[j]];
    if (j - i >= 2) faixas.push(`${inicio} a ${fim}`);
    else faixas.push(...ordenados.slice(i, j + 1).map(String));
    i = j + 1;
  }
  const ultima = faixas.pop() ?? '';
  return faixas.length > 0 ? `${faixas.join(', ')} e ${ultima}` : ultima;
}
