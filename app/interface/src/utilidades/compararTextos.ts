/**
 * Compara duas versões de um capítulo, parágrafo por parágrafo (05_interface.md, seção 6.6).
 * Primeiro alinha os parágrafos parecidos; depois, dentro de cada par, marca as palavras que
 * saíram e as que entraram. Tudo calculado aqui mesmo, sem IA.
 */

export interface Pedaco {
  texto: string;
  italico: boolean;
  /** Só existe neste lado: saiu (à esquerda) ou entrou (à direita). */
  mudou: boolean;
}

export type LinhaDaComparacao =
  | { tipo: 'igual'; antes: Pedaco[]; depois: Pedaco[] }
  | { tipo: 'mudou'; antes: Pedaco[]; depois: Pedaco[] }
  | { tipo: 'saiu'; antes: Pedaco[]; depois?: undefined }
  | { tipo: 'entrou'; antes?: undefined; depois: Pedaco[] };

/** Abaixo disto, dois parágrafos são tratados como um que saiu e outro que entrou. */
const PARECIDO_A_PARTIR_DE = 0.4;

interface Palavra {
  texto: string;
  italico: boolean;
}

/** As palavras do parágrafo, sabendo quais estão dentro de `*itálico*`. */
function palavras(paragrafo: string): Palavra[] {
  const saida: Palavra[] = [];
  const trechos = paragrafo.split(/\*([^*\n]+)\*/g);
  trechos.forEach((trecho, indice) => {
    for (const texto of trecho.split(/\s+/)) {
      if (texto) saida.push({ texto, italico: indice % 2 === 1 });
    }
  });
  return saida;
}

const chaveDa = (palavra: Palavra) => `${palavra.italico ? '*' : ''}${palavra.texto}`;

/** Quanto dois parágrafos têm em comum, de 0 a 1 (coeficiente de Dice sobre as palavras). */
function semelhanca(a: Palavra[], b: Palavra[]): number {
  if (a.length + b.length === 0) return 0;
  const restantes = new Map<string, number>();
  for (const palavra of a) restantes.set(palavra.texto, (restantes.get(palavra.texto) ?? 0) + 1);
  let comuns = 0;
  for (const palavra of b) {
    const sobra = restantes.get(palavra.texto) ?? 0;
    if (sobra > 0) {
      comuns += 1;
      restantes.set(palavra.texto, sobra - 1);
    }
  }
  return (2 * comuns) / (a.length + b.length);
}

/**
 * Tabela da maior pontuação possível alinhando duas listas sem cruzar pares (programação
 * dinâmica). Devolve os pares escolhidos, em ordem. `pontos` zero quer dizer "não combinam".
 */
function alinhar(
  linhas: number,
  colunas: number,
  pontos: (i: number, j: number) => number,
): [number, number][] {
  const largura = colunas + 1;
  const tabela = new Float64Array((linhas + 1) * largura);
  const par = new Float64Array(linhas * colunas);
  const em = (i: number, j: number) => tabela[i * largura + j] ?? 0;
  for (let i = linhas - 1; i >= 0; i -= 1) {
    for (let j = colunas - 1; j >= 0; j -= 1) {
      const valor = pontos(i, j);
      par[i * colunas + j] = valor;
      tabela[i * largura + j] = Math.max(
        em(i + 1, j),
        em(i, j + 1),
        valor > 0 ? valor + em(i + 1, j + 1) : 0,
      );
    }
  }
  const pares: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < linhas && j < colunas) {
    const valor = par[i * colunas + j] ?? 0;
    if (valor > 0 && em(i, j) === valor + em(i + 1, j + 1)) {
      pares.push([i, j]);
      i += 1;
      j += 1;
    } else if (em(i, j) === em(i + 1, j)) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return pares;
}

/** Junta as palavras vizinhas do mesmo jeito num pedaço só. */
function emPedacos(lista: Palavra[], comuns: ReadonlySet<number>): Pedaco[] {
  const pedacos: Pedaco[] = [];
  lista.forEach((palavra, indice) => {
    const mudou = !comuns.has(indice);
    const ultimo = pedacos.at(-1);
    if (ultimo && ultimo.mudou === mudou && ultimo.italico === palavra.italico) {
      ultimo.texto += ` ${palavra.texto}`;
    } else {
      pedacos.push({ texto: palavra.texto, italico: palavra.italico, mudou });
    }
  });
  return pedacos;
}

function compararPalavras(a: Palavra[], b: Palavra[]) {
  const pares = alinhar(a.length, b.length, (i, j) => {
    const [x, y] = [a[i], b[j]];
    return x && y && chaveDa(x) === chaveDa(y) ? 1 : 0;
  });
  return {
    antes: emPedacos(a, new Set(pares.map(([i]) => i))),
    depois: emPedacos(b, new Set(pares.map(([, j]) => j))),
    iguais: pares.length === a.length && pares.length === b.length,
  };
}

const inteiro = (lista: Palavra[], mudou: boolean) =>
  emPedacos(lista, new Set(mudou ? [] : lista.map((_, indice) => indice)));

const SEPARADOR = '* * *';

/** Recebe os parágrafos das duas versões e devolve as linhas da comparação, na ordem do texto. */
export function compararParagrafos(antes: string[], depois: string[]): LinhaDaComparacao[] {
  const a = antes.map((texto) => ({ texto: texto.trim(), palavras: palavras(texto) }));
  const b = depois.map((texto) => ({ texto: texto.trim(), palavras: palavras(texto) }));
  const pares = alinhar(a.length, b.length, (i, j) => {
    const [x, y] = [a[i], b[j]];
    if (!x || !y) return 0;
    if (x.texto === y.texto) return 2;
    // A mudança de cena só combina com outra mudança de cena.
    if (x.texto === SEPARADOR || y.texto === SEPARADOR) return 0;
    const valor = semelhanca(x.palavras, y.palavras);
    return valor >= PARECIDO_A_PARTIR_DE ? valor : 0;
  });

  const linhas: LinhaDaComparacao[] = [];
  const separadorOu = (paragrafo: { texto: string; palavras: Palavra[] }, mudou: boolean) =>
    paragrafo.texto === SEPARADOR
      ? [{ texto: SEPARADOR, italico: false, mudou }]
      : inteiro(paragrafo.palavras, mudou);
  let i = 0;
  let j = 0;
  for (const [parA, parB] of [...pares, [a.length, b.length] as const]) {
    for (; i < parA; i += 1) linhas.push({ tipo: 'saiu', antes: separadorOu(a[i]!, true) });
    for (; j < parB; j += 1) linhas.push({ tipo: 'entrou', depois: separadorOu(b[j]!, true) });
    const [x, y] = [a[parA], b[parB]];
    if (x && y) {
      if (x.texto === y.texto) {
        linhas.push({
          tipo: 'igual',
          antes: separadorOu(x, false),
          depois: separadorOu(y, false),
        });
      } else {
        const { antes: ladoA, depois: ladoB, iguais } = compararPalavras(x.palavras, y.palavras);
        linhas.push({ tipo: iguais ? 'igual' : 'mudou', antes: ladoA, depois: ladoB });
      }
    }
    i = parA + 1;
    j = parB + 1;
  }
  return linhas;
}
