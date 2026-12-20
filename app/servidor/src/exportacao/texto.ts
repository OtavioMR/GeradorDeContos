import { cabecalhoDaParte, textoDosTrechos, type Bloco, type Documento } from './documento.ts';

/** Texto simples (`txt`) e Markdown (`md`) de uma exportação com vários capítulos. */

const markdown = (trechos: { texto: string; italico: boolean }[]) =>
  trechos.map((t) => (t.italico ? `*${t.texto}*` : t.texto)).join('');

function bloco(item: Bloco, comMarcas: boolean): string {
  switch (item.tipo) {
    case 'cena':
      return '* * *';
    case 'subtitulo':
      return comMarcas ? `### ${item.texto}` : item.texto;
    case 'nota':
      return comMarcas ? `> ${markdown(item.trechos)}` : textoDosTrechos(item.trechos);
    case 'paragrafo':
      return comMarcas ? markdown(item.trechos) : textoDosTrechos(item.trechos);
  }
}

export function gerarTexto(documento: Documento, comMarcas: boolean): Buffer {
  const saida: string[] = [comMarcas ? `# ${documento.titulo}` : documento.titulo.toUpperCase()];
  for (const parte of documento.partes) {
    const nome = cabecalhoDaParte(documento, parte);
    if (nome) saida.push(comMarcas ? `## ${nome}` : nome.toUpperCase());
    for (const item of parte.blocos) saida.push(bloco(item, comMarcas));
  }
  return Buffer.from(`${saida.join('\n\n')}\n`, 'utf8');
}
