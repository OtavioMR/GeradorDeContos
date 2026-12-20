import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import {
  cabecalhoDaParte,
  legendaDoDocumento,
  type Bloco,
  type Documento,
  type Trecho,
} from './documento.ts';
import { lerFonte } from './fontes.ts';

/**
 * PDF em A5 (livro de bolso), com as fontes do app embutidas. O layout é nosso: linhas quebradas
 * pela largura real de cada palavra, texto justificado, número de página no pé.
 */

const LARGURA = 419.5;
const ALTURA = 595.3;
const MARGEM_LATERAL = 52;
const MARGEM_DE_CIMA = 62;
const MARGEM_DE_BAIXO = 66;
const AREA = LARGURA - 2 * MARGEM_LATERAL;
const CORPO = 11.5;
const ENTRELINHA = CORPO * 1.42;
const RECUO = 16;
const TINTA = rgb(0.1, 0.09, 0.08);
const TINTA_SUAVE = rgb(0.42, 0.4, 0.37);

interface Fontes {
  leitura: PDFFont;
  italico: PDFFont;
  ui: PDFFont;
  uiNegrito: PDFFont;
  titulo: PDFFont;
  tituloItalico: PDFFont;
  tem: Set<number>;
}

/** Uma palavra pode juntar pedaços de estilos diferentes (`*assim*,` vira dois). */
interface Palavra {
  pedacos: { texto: string; fonte: PDFFont }[];
  largura: number;
}

/** Tira o que a fonte não desenha, para não quebrar a geração. */
function limpar(texto: string, tem: Set<number>): string {
  let saida = '';
  for (const c of texto.replace(/[\t\u00a0\u2009\u202f]/g, ' ')) {
    const ponto = c.codePointAt(0) ?? 0;
    if (ponto < 32 || !tem.has(ponto)) continue;
    saida += c;
  }
  return saida;
}

function palavrasDe(trechos: Trecho[], tamanho: number, fontes: Fontes): Palavra[] {
  const palavras: Palavra[] = [];
  let atual: Palavra = { pedacos: [], largura: 0 };
  const fechar = () => {
    if (atual.pedacos.length > 0) palavras.push(atual);
    atual = { pedacos: [], largura: 0 };
  };
  for (const trecho of trechos) {
    const fonte = trecho.italico ? fontes.italico : fontes.leitura;
    for (const parte of limpar(trecho.texto, fontes.tem).split(/(\s+)/)) {
      if (parte === '') continue;
      if (/^\s+$/.test(parte)) fechar();
      else {
        atual.pedacos.push({ texto: parte, fonte });
        atual.largura += fonte.widthOfTextAtSize(parte, tamanho);
      }
    }
  }
  fechar();
  return palavras;
}

class Folhas {
  paginas: PDFPage[] = [];
  y = 0;
  constructor(
    private readonly pdf: PDFDocument,
    readonly fontes: Fontes,
  ) {}

  get pagina(): PDFPage {
    return this.paginas[this.paginas.length - 1] as PDFPage;
  }

  nova(): void {
    const pagina = this.pdf.addPage([LARGURA, ALTURA]);
    this.paginas.push(pagina);
    this.y = ALTURA - MARGEM_DE_CIMA;
  }

  /** Garante espaço para mais uma linha; senão, abre outra página. */
  espaco(altura: number): void {
    if (this.paginas.length === 0 || this.y - altura < MARGEM_DE_BAIXO) this.nova();
  }

  linha(palavras: Palavra[], tamanho: number, opcoes: { recuo?: number; justificar: boolean }) {
    this.espaco(ENTRELINHA);
    const recuo = opcoes.recuo ?? 0;
    const largura = AREA - recuo;
    const soma = palavras.reduce((total, p) => total + p.largura, 0);
    const espacoNatural = this.fontes.leitura.widthOfTextAtSize(' ', tamanho);
    let espaco = espacoNatural;
    if (opcoes.justificar && palavras.length > 1) {
      espaco = Math.min((largura - soma) / (palavras.length - 1), espacoNatural * 2.2);
    }
    let x = MARGEM_LATERAL + recuo;
    this.y -= ENTRELINHA;
    for (const palavra of palavras) {
      for (const { texto, fonte } of palavra.pedacos) {
        this.pagina.drawText(texto, { x, y: this.y, size: tamanho, font: fonte, color: TINTA });
        x += fonte.widthOfTextAtSize(texto, tamanho);
      }
      x += espaco;
    }
  }

  paragrafo(trechos: Trecho[], opcoes: { recuo: boolean; fonteUi?: boolean }) {
    const tamanho = opcoes.fonteUi ? CORPO - 1.5 : CORPO;
    const palavras = palavrasDe(trechos, tamanho, this.fontes);
    if (palavras.length === 0) return;
    let linha: Palavra[] = [];
    let usado = 0;
    let primeira = true;
    const espaco = this.fontes.leitura.widthOfTextAtSize(' ', tamanho);
    const largura = () => AREA - (primeira && opcoes.recuo ? RECUO : 0);
    const despejar = (ultima: boolean) => {
      this.linha(linha, tamanho, {
        ...(primeira && opcoes.recuo ? { recuo: RECUO } : {}),
        justificar: !ultima && !opcoes.fonteUi,
      });
      primeira = false;
      linha = [];
      usado = 0;
    };
    for (const palavra of palavras) {
      const precisa = usado + (linha.length > 0 ? espaco : 0) + palavra.largura;
      if (linha.length > 0 && precisa > largura()) despejar(false);
      usado += (linha.length > 0 ? espaco : 0) + palavra.largura;
      linha.push(palavra);
    }
    despejar(true);
  }

  centralizado(texto: string, fonte: PDFFont, tamanho: number, cor = TINTA, depois = 0) {
    const limpo = limpar(texto, this.fontes.tem);
    // Títulos compridos quebram em linhas, cada uma centralizada.
    const linhas: string[] = [];
    let atual = '';
    for (const palavra of limpo.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (atual && fonte.widthOfTextAtSize(tentativa, tamanho) > AREA) {
        linhas.push(atual);
        atual = palavra;
      } else atual = tentativa;
    }
    if (atual) linhas.push(atual);
    for (const l of linhas) {
      this.espaco(tamanho * 1.3);
      this.y -= tamanho * 1.25;
      const largura = fonte.widthOfTextAtSize(l, tamanho);
      this.pagina.drawText(l, {
        x: MARGEM_LATERAL + (AREA - largura) / 2,
        y: this.y,
        size: tamanho,
        font: fonte,
        color: cor,
      });
    }
    this.y -= depois;
  }
}

export async function gerarPdf(documento: Documento): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const embutir = (nome: Parameters<typeof lerFonte>[0]) =>
    pdf.embedFont(lerFonte(nome), { subset: true });
  const leitura = await embutir('leitura');
  const fontes: Fontes = {
    leitura,
    italico: await embutir('leitura-italico'),
    ui: await embutir('ui'),
    uiNegrito: await embutir('ui-negrito'),
    titulo: await embutir('titulo'),
    tituloItalico: await embutir('titulo-italico'),
    tem: new Set(leitura.getCharacterSet()),
  };
  pdf.setTitle(documento.titulo);
  pdf.setLanguage('pt-BR');
  pdf.setProducer('Gerador de Contos');
  pdf.setCreator('Gerador de Contos');
  pdf.setCreationDate(documento.geradoEm);

  const folhas = new Folhas(pdf, fontes);

  // Página de rosto.
  folhas.nova();
  folhas.y = ALTURA * 0.62;
  folhas.centralizado(documento.titulo, fontes.titulo, 30, TINTA, 14);
  folhas.centralizado(legendaDoDocumento(documento), fontes.italico, 13, TINTA_SUAVE);

  for (const parte of documento.partes) {
    folhas.nova();
    const nome = cabecalhoDaParte(documento, parte);
    if (nome) {
      folhas.y -= 40;
      if (parte.rotulo) {
        folhas.centralizado(parte.rotulo.toUpperCase(), fontes.uiNegrito, 9, TINTA_SUAVE, 8);
      }
      folhas.centralizado(parte.titulo || nome, fontes.titulo, 22, TINTA, 26);
    }
    let primeiro = true;
    for (const bloco of parte.blocos) {
      desenhar(folhas, bloco, primeiro);
      primeiro = bloco.tipo !== 'paragrafo';
    }
  }

  // Números de página, menos na capa.
  folhas.paginas.forEach((pagina, i) => {
    if (i === 0) return;
    const numero = String(i);
    const largura = fontes.ui.widthOfTextAtSize(numero, 9);
    pagina.drawText(numero, {
      x: (LARGURA - largura) / 2,
      y: MARGEM_DE_BAIXO / 2 - 4,
      size: 9,
      font: fontes.ui,
      color: TINTA_SUAVE,
    });
  });

  return Buffer.from(await pdf.save());
}

function desenhar(folhas: Folhas, bloco: Bloco, primeiro: boolean): void {
  const { fontes } = folhas;
  switch (bloco.tipo) {
    case 'cena':
      folhas.y -= ENTRELINHA * 0.5;
      folhas.centralizado('*   *   *', fontes.leitura, CORPO, TINTA, ENTRELINHA * 0.4);
      break;
    case 'subtitulo':
      folhas.espaco(ENTRELINHA * 3);
      folhas.y -= ENTRELINHA * 0.6;
      folhas.paragrafo([{ texto: bloco.texto, italico: false }], { recuo: false, fonteUi: true });
      folhas.y -= 4;
      break;
    case 'nota':
      folhas.paragrafo(bloco.trechos, { recuo: false, fonteUi: true });
      folhas.y -= 6;
      break;
    case 'paragrafo':
      folhas.paragrafo(bloco.trechos, { recuo: !primeiro });
      break;
  }
}
