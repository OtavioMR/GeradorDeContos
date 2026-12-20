import { randomUUID } from 'node:crypto';
import { montarZip, type EntradaDoZip } from '../backup/zip.ts';
import {
  cabecalhoDaParte,
  legendaDoDocumento,
  type Bloco,
  type Documento,
  type Trecho,
} from './documento.ts';
import { xml } from './docx.ts';
import { ARQUIVO_DA_FONTE, lerFonte, type NomeDaFonte } from './fontes.ts';

/** E-book (EPUB 3): um capítulo por arquivo, índice, e as fontes do app dentro do arquivo. */

const FONTES_NO_EPUB: [NomeDaFonte, string, string, string][] = [
  ['leitura', 'Alegreya', 'normal', '400'],
  ['leitura-italico', 'Alegreya', 'italic', '400'],
  ['leitura-negrito', 'Alegreya', 'normal', '700'],
  ['leitura-negrito-italico', 'Alegreya', 'italic', '700'],
  ['ui', 'Alegreya Sans', 'normal', '400'],
  ['ui-negrito', 'Alegreya Sans', 'normal', '700'],
  ['titulo', 'IM Fell English', 'normal', '400'],
];

const css = () => `${FONTES_NO_EPUB.map(
  ([nome, familia, estilo, peso]) =>
    `@font-face { font-family: "${familia}"; font-style: ${estilo}; font-weight: ${peso}; src: url("fontes/${ARQUIVO_DA_FONTE[nome]}"); }`,
).join('\n')}
body { font-family: "Alegreya", Georgia, serif; line-height: 1.5; margin: 0 4%; text-align: justify; hyphens: auto; }
p { margin: 0; text-indent: 1.4em; }
p.primeiro, h1 + p, h2 + p, .cena + p { text-indent: 0; }
h1 { font-family: "IM Fell English", Georgia, serif; font-weight: normal; font-size: 1.9em; text-align: center; margin: 3em 0 1.6em; line-height: 1.2; }
h1 .rotulo { display: block; font-family: "Alegreya Sans", sans-serif; font-size: 0.45em; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.8em; }
h2 { font-family: "Alegreya Sans", sans-serif; font-size: 1.15em; text-align: left; margin: 1.6em 0 0.4em; }
.cena { text-align: center; text-indent: 0; margin: 1.2em 0; }
.nota { font-family: "Alegreya Sans", sans-serif; font-size: 0.9em; text-indent: 0; text-align: left; margin: 0 0 0.8em; }
.rosto { text-align: center; margin-top: 30%; }
.rosto h1 { margin-bottom: 0.4em; font-size: 2.4em; }
.rosto p { text-indent: 0; font-style: italic; }
`;

const trechos = (lista: Trecho[]) =>
  lista.map((t) => (t.italico ? `<em>${xml(t.texto)}</em>` : xml(t.texto))).join('');

function blocoHtml(bloco: Bloco, primeiro: boolean): string {
  switch (bloco.tipo) {
    case 'cena':
      return '<p class="cena">* * *</p>';
    case 'subtitulo':
      return `<h2>${xml(bloco.texto)}</h2>`;
    case 'nota':
      return `<p class="nota">${trechos(bloco.trechos)}</p>`;
    case 'paragrafo':
      return `<p${primeiro ? ' class="primeiro"' : ''}>${trechos(bloco.trechos)}</p>`;
  }
}

const pagina = (titulo: string, corpo: string, para = '') => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="pt-BR" xml:lang="pt-BR">
<head><meta charset="utf-8"/><title>${xml(titulo)}</title><link rel="stylesheet" type="text/css" href="${para}estilo.css"/></head>
<body>${corpo}</body>
</html>`;

export function gerarEpub(documento: Documento): Buffer {
  const agora = documento.geradoEm;
  const arquivo = (nome: string, conteudo: string | Buffer, guardar = false): EntradaDoZip => ({
    nome,
    conteudo: typeof conteudo === 'string' ? Buffer.from(conteudo, 'utf8') : conteudo,
    modificadoEm: agora,
    ...(guardar ? { guardar: true } : {}),
  });

  const rosto = pagina(
    documento.titulo,
    `<section class="rosto" epub:type="titlepage"><h1>${xml(documento.titulo)}</h1><p>${xml(legendaDoDocumento(documento))}</p></section>`,
  );

  const capitulos = documento.partes.map((parte, i) => {
    const nome = cabecalhoDaParte(documento, parte);
    const cabecalho = nome
      ? `<h1>${parte.rotulo ? `<span class="rotulo">${xml(parte.rotulo)}</span>` : ''}${xml(parte.titulo || nome)}</h1>`
      : '';
    let primeiro = true;
    const blocos = parte.blocos.map((b) => {
      const html = blocoHtml(b, primeiro);
      primeiro = b.tipo !== 'paragrafo';
      return html;
    });
    return {
      id: `parte${i + 1}`,
      arquivo: `texto/${parte.tipo === 'biblia' ? 'biblia' : `cap${String(i + 1).padStart(3, '0')}`}.xhtml`,
      titulo: nome ?? documento.titulo,
      html: pagina(
        nome ?? documento.titulo,
        `<section>${cabecalho}${blocos.join('\n')}</section>`,
        '../',
      ),
    };
  });

  const idDoLivro = `urn:uuid:${randomUUID()}`;
  const modificado = agora.toISOString().replace(/\.\d+Z$/, 'Z');
  const indice = [{ arquivo: 'rosto.xhtml', titulo: documento.titulo }, ...capitulos];

  const nav = pagina(
    'Índice',
    `<nav epub:type="toc" id="toc"><h1>Índice</h1><ol>${indice
      .map((item) => `<li><a href="${item.arquivo}">${xml(item.titulo)}</a></li>`)
      .join('')}</ol></nav>`,
  );

  const itens = [
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
    '<item id="css" href="estilo.css" media-type="text/css"/>',
    '<item id="rosto" href="rosto.xhtml" media-type="application/xhtml+xml"/>',
    ...capitulos.map(
      (c) => `<item id="${c.id}" href="${c.arquivo}" media-type="application/xhtml+xml"/>`,
    ),
    ...FONTES_NO_EPUB.map(
      ([nome], i) =>
        `<item id="fonte${i + 1}" href="fontes/${ARQUIVO_DA_FONTE[nome]}" media-type="font/woff"/>`,
    ),
  ];
  const ordem = ['rosto', ...capitulos.map((c) => c.id)];

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="pt-BR">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">${idDoLivro}</dc:identifier>
<dc:title>${xml(documento.titulo)}</dc:title>
<dc:language>pt-BR</dc:language>
<meta property="dcterms:modified">${modificado}</meta>
</metadata>
<manifest>
${itens.join('\n')}
</manifest>
<spine>
${ordem.map((id) => `<itemref idref="${id}"/>`).join('\n')}
</spine>
</package>`;

  return montarZip([
    // O `mimetype` vem primeiro e sem compressão, como o formato manda.
    arquivo('mimetype', 'application/epub+zip', true),
    arquivo(
      'META-INF/container.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`,
    ),
    arquivo('OEBPS/content.opf', opf),
    arquivo('OEBPS/nav.xhtml', nav),
    arquivo('OEBPS/estilo.css', css()),
    arquivo('OEBPS/rosto.xhtml', rosto),
    ...capitulos.map((c) => arquivo(`OEBPS/${c.arquivo}`, c.html)),
    ...FONTES_NO_EPUB.map(([nome]) =>
      arquivo(`OEBPS/fontes/${ARQUIVO_DA_FONTE[nome]}`, lerFonte(nome)),
    ),
  ]);
}
