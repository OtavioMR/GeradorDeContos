import type { JSONContent } from '@tiptap/core';

/** A conversão própria entre o Markdown do capítulo e o editor: parágrafo, itálico e `* * *`. */

function emLinha(texto: string): JSONContent[] {
  const partes: JSONContent[] = [];
  const regra = /\*([^*\n]+)\*/g;
  let fim = 0;
  for (let achado = regra.exec(texto); achado; achado = regra.exec(texto)) {
    if (achado.index > fim) partes.push({ type: 'text', text: texto.slice(fim, achado.index) });
    partes.push({ type: 'text', text: achado[1] ?? '', marks: [{ type: 'italic' }] });
    fim = achado.index + achado[0].length;
  }
  if (fim < texto.length) partes.push({ type: 'text', text: texto.slice(fim) });
  return partes;
}

export function paraOEditor(markdown: string): JSONContent {
  const blocos = markdown.split(/\n{2,}/).filter((bloco) => bloco.trim() !== '');
  return {
    type: 'doc',
    content: blocos.map((bloco) =>
      bloco.trim() === '* * *'
        ? { type: 'horizontalRule' }
        : { type: 'paragraph', content: emLinha(bloco.trim().replace(/\n/g, ' ')) },
    ),
  };
}

function paragrafoEmMarkdown(no: JSONContent): string {
  // Trechos vizinhos com o mesmo estilo viram um só, para não sair `*a**b*`.
  const trechos: { texto: string; italico: boolean }[] = [];
  for (const filho of no.content ?? []) {
    const italico = filho.marks?.some((marca) => marca.type === 'italic') ?? false;
    const ultimo = trechos.at(-1);
    if (ultimo && ultimo.italico === italico) ultimo.texto += filho.text ?? '';
    else trechos.push({ texto: filho.text ?? '', italico });
  }
  return trechos
    .map(({ texto, italico }) => {
      if (!italico || texto.trim() === '') return texto;
      // Os espaços ficam fora dos asteriscos.
      const [, antes = '', meio = '', depois = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(texto) ?? [];
      return `${antes}*${meio}*${depois}`;
    })
    .join('')
    .trim();
}

export function paraMarkdown(documento: JSONContent): string {
  return (documento.content ?? [])
    .map((no) => (no.type === 'horizontalRule' ? '* * *' : paragrafoEmMarkdown(no)))
    .filter((bloco) => bloco !== '')
    .join('\n\n');
}
