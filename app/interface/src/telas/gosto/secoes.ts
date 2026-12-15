export interface SecaoDoGuia {
  titulo: string;
  /** 1 para `#`, 2 para `##`... */
  nivel: number;
  /** Posição do começo da linha do título, em caracteres desde o início do texto. */
  posicao: number;
}

/** As seções do guia: cada linha que começa com `#`, `##` ou `###`. Ignora o que está em bloco de código. */
export function secoesDoGuia(texto: string): SecaoDoGuia[] {
  const secoes: SecaoDoGuia[] = [];
  let posicao = 0;
  let emCodigo = false;
  for (const linha of texto.split('\n')) {
    if (/^\s*(```|~~~)/.test(linha)) emCodigo = !emCodigo;
    const achou = !emCodigo ? /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(linha) : null;
    if (achou?.[1] && achou[2]) {
      secoes.push({ titulo: achou[2], nivel: achou[1].length, posicao });
    }
    posicao += linha.length + 1;
  }
  return secoes;
}

/** O índice da seção em que o cursor está (a última que começa antes dele), ou -1. */
export function secaoDoCursor(secoes: readonly SecaoDoGuia[], cursor: number): number {
  let atual = -1;
  secoes.forEach((secao, indice) => {
    if (secao.posicao <= cursor) atual = indice;
  });
  return atual;
}
