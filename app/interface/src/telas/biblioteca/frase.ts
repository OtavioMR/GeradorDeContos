/** A frase que estava na altura da posição de leitura guardada (0 a 1). */
export function fraseEm(texto: string, posicao: number): string {
  const corrido = texto
    .replace(/^\* \* \*$/gm, ' ')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const frases = corrido.match(/[^.!?…]+[.!?…]+["”»]?|[^.!?…]+$/g) ?? [];
  let ate = 0;
  for (const frase of frases) {
    ate += frase.length;
    if (ate >= corrido.length * posicao) return frase.trim();
  }
  return frases.at(-1)?.trim() ?? '';
}
