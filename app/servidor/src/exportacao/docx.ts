import { montarZip, type EntradaDoZip } from '../backup/zip.ts';
import {
  cabecalhoDaParte,
  legendaDoDocumento,
  type Bloco,
  type Documento,
  type Trecho,
} from './documento.ts';

/**
 * Documento do Word (.docx): um zip com XML escrito à mão, sem biblioteca.
 * Tipografia do app (05_interface.md, 2.2): títulos em IM Fell English, texto em Alegreya, notas
 * em Alegreya Sans. As fontes não vão dentro do arquivo; o Word usa a Georgia se não as tiver.
 */

const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

export const xml = (texto: string): string =>
  texto
    // Caracteres de controle não existem em XML 1.0.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const corrida = (trecho: Trecho) =>
  `<w:r>${trecho.italico ? '<w:rPr><w:i/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(trecho.texto)}</w:t></w:r>`;

const paragrafo = (estilo: string, trechos: Trecho[], extra = '') =>
  `<w:p><w:pPr><w:pStyle w:val="${estilo}"/>${extra}</w:pPr>${trechos.map(corrida).join('')}</w:p>`;

const texto = (estilo: string, conteudo: string, extra = '') =>
  paragrafo(estilo, [{ texto: conteudo, italico: false }], extra);

function corpo(documento: Documento): string {
  const saida: string[] = [
    texto('Titulo', documento.titulo),
    texto('Legenda', legendaDoDocumento(documento)),
    texto('Legenda', documento.geradoEm.toLocaleDateString('pt-BR')),
  ];
  for (const parte of documento.partes) {
    const nome = cabecalhoDaParte(documento, parte);
    // Cada capítulo (e a bíblia) começa em página nova; o título e a legenda acima já ocupam a primeira.
    if (nome) saida.push(texto('Cabecalho', nome));
    let primeiro = true;
    let quebra = nome === undefined;
    for (const bloco of parte.blocos) {
      saida.push(desenhar(bloco, primeiro, quebra));
      primeiro = bloco.tipo !== 'paragrafo';
      quebra = false;
    }
  }
  return saida.join('');
}

function desenhar(bloco: Bloco, primeiro: boolean, quebra: boolean): string {
  const antes = quebra ? '<w:pageBreakBefore/>' : '';
  switch (bloco.tipo) {
    case 'cena':
      return texto('Cena', '* * *', antes);
    case 'subtitulo':
      return texto('Subtitulo', bloco.texto, antes);
    case 'nota':
      return paragrafo('Nota', bloco.trechos, antes);
    case 'paragrafo':
      return paragrafo(primeiro ? 'Primeiro' : 'Normal', bloco.trechos, antes);
  }
}

const FONTE_TITULO = 'IM Fell English';
const FONTE_LEITURA = 'Alegreya';
const FONTE_UI = 'Alegreya Sans';

const fonte = (nome: string) =>
  `<w:rFonts w:ascii="${nome}" w:hAnsi="${nome}" w:cs="${nome}" w:eastAsia="${nome}"/>`;

const estilos = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles ${NS}>
<w:docDefaults>
<w:rPrDefault><w:rPr>${fonte(FONTE_LEITURA)}<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="pt-BR" w:eastAsia="pt-BR" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault>
</w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>
<w:pPr><w:ind w:firstLine="397"/><w:jc w:val="both"/></w:pPr></w:style>
<w:style w:type="paragraph" w:customStyle="1" w:styleId="Primeiro"><w:name w:val="Primeiro parágrafo"/><w:basedOn w:val="Normal"/><w:qFormat/>
<w:pPr><w:ind w:firstLine="0"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Titulo"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>
<w:pPr><w:keepNext/><w:spacing w:before="3200" w:after="240" w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/><w:jc w:val="center"/></w:pPr>
<w:rPr>${fonte(FONTE_TITULO)}<w:sz w:val="68"/><w:szCs w:val="68"/></w:rPr></w:style>
<w:style w:type="paragraph" w:customStyle="1" w:styleId="Legenda"><w:name w:val="Legenda da capa"/><w:basedOn w:val="Normal"/><w:qFormat/>
<w:pPr><w:spacing w:after="80"/><w:ind w:firstLine="0"/><w:jc w:val="center"/></w:pPr>
<w:rPr>${fonte(FONTE_LEITURA)}<w:i/><w:iCs/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Primeiro"/><w:qFormat/>
<w:pPr><w:keepNext/><w:pageBreakBefore/><w:spacing w:before="1200" w:after="480" w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/><w:jc w:val="center"/><w:outlineLvl w:val="0"/></w:pPr>
<w:rPr>${fonte(FONTE_TITULO)}<w:sz w:val="44"/><w:szCs w:val="44"/></w:rPr></w:style>
<w:style w:type="paragraph" w:customStyle="1" w:styleId="Cabecalho"><w:name w:val="Cabeçalho do capítulo"/><w:basedOn w:val="Heading1"/><w:next w:val="Primeiro"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:customStyle="1" w:styleId="Subtitulo"><w:name w:val="Subtítulo"/><w:basedOn w:val="Normal"/><w:next w:val="Primeiro"/><w:qFormat/>
<w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:ind w:firstLine="0"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/></w:pPr>
<w:rPr>${fonte(FONTE_UI)}<w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:customStyle="1" w:styleId="Cena"><w:name w:val="Mudança de cena"/><w:basedOn w:val="Normal"/><w:next w:val="Primeiro"/><w:qFormat/>
<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="240"/><w:ind w:firstLine="0"/><w:jc w:val="center"/></w:pPr></w:style>
<w:style w:type="paragraph" w:customStyle="1" w:styleId="Nota"><w:name w:val="Nota"/><w:basedOn w:val="Normal"/><w:qFormat/>
<w:pPr><w:spacing w:after="160"/><w:ind w:firstLine="0"/><w:jc w:val="left"/></w:pPr>
<w:rPr>${fonte(FONTE_UI)}<w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Rodap"><w:name w:val="footer"/><w:basedOn w:val="Normal"/>
<w:pPr><w:ind w:firstLine="0"/><w:jc w:val="center"/></w:pPr><w:rPr>${fonte(FONTE_UI)}<w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr></w:style>
</w:styles>`;

const fontes = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:fonts ${NS}>
<w:font w:name="${FONTE_LEITURA}"><w:altName w:val="Georgia"/><w:family w:val="roman"/></w:font>
<w:font w:name="${FONTE_TITULO}"><w:altName w:val="Georgia"/><w:family w:val="roman"/></w:font>
<w:font w:name="${FONTE_UI}"><w:altName w:val="Segoe UI"/><w:family w:val="swiss"/></w:font>
</w:fonts>`;

const rodape = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr ${NS}><w:p><w:pPr><w:pStyle w:val="Rodap"/></w:pPr>
<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>
</w:p></w:ftr>`;

export function gerarDocx(documento: Documento): Buffer {
  const agora = documento.geradoEm;
  const iso = agora.toISOString().replace(/\.\d+Z$/, 'Z');
  const arquivo = (nome: string, conteudo: string): EntradaDoZip => ({
    nome,
    conteudo: Buffer.from(conteudo, 'utf8'),
    modificadoEm: agora,
  });
  // A4 com margens de 2,5 cm; a primeira página (a capa) não leva número.
  const pagina =
    '<w:sectPr><w:footerReference w:type="default" r:id="rId3"/>' +
    '<w:pgSz w:w="11906" w:h="16838"/>' +
    '<w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" w:header="709" w:footer="709" w:gutter="0"/>' +
    '<w:titlePg/></w:sectPr>';

  return montarZip([
    arquivo(
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`,
    ),
    arquivo(
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`,
    ),
    arquivo(
      'word/_rels/document.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`,
    ),
    arquivo(
      'docProps/core.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${xml(documento.titulo)}</dc:title><dc:language>pt-BR</dc:language>
<dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created>
</cp:coreProperties>`,
    ),
    arquivo('word/styles.xml', estilos()),
    arquivo('word/fontTable.xml', fontes()),
    arquivo('word/footer1.xml', rodape()),
    arquivo(
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${NS}><w:body>${corpo(documento)}${pagina}</w:body></w:document>`,
    ),
  ]);
}
