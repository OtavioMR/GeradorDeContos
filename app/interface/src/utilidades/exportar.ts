/** Copiar e exportar o capítulo que já está na tela: nada disso precisa do servidor. */

export function textoSimples(titulo: string, corpo: string): string {
  const prosa = corpo.replace(/\*([^*\n]+)\*/g, '$1');
  return `${titulo ? `${titulo}\n\n` : ''}${prosa}\n`;
}

export function textoMarkdown(titulo: string, corpo: string): string {
  return `${titulo ? `# ${titulo}\n\n` : ''}${corpo}\n`;
}

export function nomeDoArquivo(titulo: string, formato: 'md' | 'txt'): string {
  // Os caracteres que o Windows não aceita em nome de arquivo.
  const limpo = titulo.replace(/[<>:"/\\|?*]/g, '').trim();
  return `${limpo || 'conto'}.${formato}`;
}

/** Entrega um arquivo ao navegador, que o guarda na pasta de downloads. */
export function baixarArquivo(arquivo: Blob, nome: string): void {
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportar(titulo: string, corpo: string, formato: 'md' | 'txt'): void {
  const conteudo = formato === 'md' ? textoMarkdown(titulo, corpo) : textoSimples(titulo, corpo);
  baixarArquivo(
    new Blob([conteudo], { type: 'text/plain;charset=utf-8' }),
    nomeDoArquivo(titulo, formato),
  );
}
