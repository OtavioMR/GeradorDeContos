import type { PedidoDeExportar } from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import { lerBiblia, renderizarBibliaMarkdown } from '../dominio/biblia.ts';
import { lerTextoDoCapitulo, listarCapitulos } from '../dominio/capitulos.ts';
import { lerHistoria } from '../dominio/historias.ts';

/**
 * O que vai para um arquivo exportado, já separado em partes e blocos, sem nada de formato.
 * Cada gerador (txt, md, docx, pdf, epub) só sabe desenhar isto.
 */

export interface Trecho {
  texto: string;
  italico: boolean;
}

export type Bloco =
  | { tipo: 'paragrafo'; trechos: Trecho[] }
  /** A mudança de cena (`* * *`). */
  | { tipo: 'cena' }
  | { tipo: 'subtitulo'; texto: string }
  /** Uma observação, em letra menor (a linha de versão da bíblia). */
  | { tipo: 'nota'; trechos: Trecho[] };

export interface Parte {
  tipo: 'capitulo' | 'biblia';
  /** "Capítulo 3", só em séries. */
  rotulo?: string;
  titulo: string;
  blocos: Bloco[];
}

export interface Documento {
  titulo: string;
  tipo: 'conto' | 'serie';
  partes: Parte[];
  geradoEm: Date;
  /** Só a bíblia: o título da página de rosto muda. */
  soBiblia: boolean;
}

export class ErroDeExportacao extends Error {
  constructor(
    public readonly codigo: 'NADA_PARA_EXPORTAR' | 'CAPITULO_SEM_TEXTO' | 'SEM_BIBLIA',
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroDeExportacao';
  }
}

/** `*assim*` vira itálico. O texto do app só usa isso de marcação. */
export function lerTrechos(linha: string): Trecho[] {
  const trechos: Trecho[] = [];
  const marca = /\*([^*\n]+)\*/g;
  let fim = 0;
  for (const achado of linha.matchAll(marca)) {
    if (achado.index > fim) trechos.push({ texto: linha.slice(fim, achado.index), italico: false });
    trechos.push({ texto: achado[1] ?? '', italico: true });
    fim = achado.index + achado[0].length;
  }
  if (fim < linha.length) trechos.push({ texto: linha.slice(fim), italico: false });
  return trechos.filter((trecho) => trecho.texto !== '');
}

const semMarcas = (texto: string) => texto.replace(/\*([^*\n]+)\*/g, '$1');

/** O Markdown do app (parágrafos, `* * *`, `## `, `> `) em blocos. O `# ` do topo não entra. */
export function lerBlocos(markdown: string): Bloco[] {
  const blocos: Bloco[] = [];
  for (const bruto of markdown.replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const texto = bruto.trim();
    if (texto === '' || /^#[ \t]/.test(texto)) continue;
    if (/^\* \* \*$/.test(texto) || /^(-{3,}|\*{3,})$/.test(texto)) {
      blocos.push({ tipo: 'cena' });
    } else if (/^##[ \t]/.test(texto)) {
      blocos.push({ tipo: 'subtitulo', texto: semMarcas(texto.replace(/^##[ \t]+/, '')) });
    } else if (texto.startsWith('>')) {
      const citado = texto.replace(/^>[ \t]?/gm, '').replace(/\s*\n\s*/g, ' ');
      blocos.push({ tipo: 'nota', trechos: lerTrechos(citado) });
    } else {
      blocos.push({ tipo: 'paragrafo', trechos: lerTrechos(texto.replace(/\s*\n\s*/g, ' ')) });
    }
  }
  return blocos;
}

export function textoDosTrechos(trechos: Trecho[]): string {
  return trechos.map((trecho) => trecho.texto).join('');
}

/** O que o pedido escolheu, lido do disco. Só lê; nunca grava. */
export async function montarDocumento(
  caminhos: Caminhos,
  pedido: PedidoDeExportar,
): Promise<Documento> {
  const historia = await lerHistoria(caminhos, pedido.historiaId);
  const infos = await listarCapitulos(caminhos, pedido.historiaId);
  const titulo = historia.titulo.trim() || 'História sem título';
  const serie = historia.tipo === 'serie';

  const numeros =
    pedido.capitulos ?? infos.filter((info) => info.palavras > 0).map((info) => info.numero);
  const escolhidos = [...new Set(numeros)].sort((a, b) => a - b);

  const partes: Parte[] = [];
  for (const numero of escolhidos) {
    const lido = await lerTextoDoCapitulo(caminhos, pedido.historiaId, numero);
    if (!lido || lido.corpo.trim() === '') {
      if (pedido.capitulos) {
        throw new ErroDeExportacao(
          'CAPITULO_SEM_TEXTO',
          `O capítulo ${numero} ainda não tem texto para exportar.`,
        );
      }
      continue;
    }
    const info = infos.find((i) => i.numero === numero);
    const proprio = (info?.titulo || lido.titulo).trim();
    partes.push({
      tipo: 'capitulo',
      ...(serie ? { rotulo: `Capítulo ${numero}` } : {}),
      // Um conto sem título próprio no capítulo usa o da história.
      titulo: proprio || (serie ? '' : titulo),
      blocos: lerBlocos(lido.corpo),
    });
  }

  if (pedido.biblia) {
    const biblia = await lerBiblia(caminhos, pedido.historiaId);
    if (!biblia) throw new ErroDeExportacao('SEM_BIBLIA', 'Esta história ainda não tem bíblia.');
    partes.push({
      tipo: 'biblia',
      titulo: 'Bíblia',
      blocos: lerBlocos(renderizarBibliaMarkdown(historia, biblia)),
    });
  }

  if (partes.length === 0) {
    throw new ErroDeExportacao('NADA_PARA_EXPORTAR', 'Ainda não há texto para exportar.');
  }
  return {
    titulo,
    tipo: historia.tipo,
    partes,
    geradoEm: new Date(),
    soBiblia: partes.every((parte) => parte.tipo === 'biblia'),
  };
}

/** O nome do arquivo: o título sem o que o Windows não aceita. */
export function nomeDoArquivoExportado(documento: Documento, extensao: string): string {
  const limpo = documento.titulo
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/[. ]+$/, '')
    .trim();
  const base = limpo || 'conto';
  return `${documento.soBiblia ? `Bíblia - ${base}` : base}.${extensao}`;
}

/** "Série · 12 capítulos" ou "Conto", abaixo do título. */
export function legendaDoDocumento(documento: Documento): string {
  if (documento.soBiblia) return 'Bíblia da história';
  const capitulos = documento.partes.filter((parte) => parte.tipo === 'capitulo').length;
  if (documento.tipo === 'conto') return 'Conto';
  return capitulos === 1 ? 'Série · 1 capítulo' : `Série · ${capitulos} capítulos`;
}

/** O cabeçalho de uma parte. Um conto não repete, depois da página de rosto, o próprio título. */
export function cabecalhoDaParte(documento: Documento, parte: Parte): string | undefined {
  if (parte.tipo === 'capitulo' && !parte.rotulo && parte.titulo === documento.titulo) {
    return undefined;
  }
  return [parte.rotulo, parte.titulo].filter(Boolean).join(': ') || undefined;
}
