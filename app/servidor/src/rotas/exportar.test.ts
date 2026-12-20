import { inflateRawSync } from 'node:zlib';
import { IDS_SECOES_DO_CONTO, type Historia } from '@gc/compartilhado';
import { PDFDocument } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { salvarNovaBibliaDaIA } from '../dominio/biblia.ts';
import { salvarCapitulo } from '../dominio/capitulos.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
beforeEach(async () => {
  ambiente = await criarAmbiente();
});
afterEach(async () => {
  await ambiente.fechar();
});

const pedir = (url: string, payload: object) =>
  ambiente.app.inject({ method: 'POST', url, headers: cabecalhosValidos, payload });
const exportar = (corpo: object) => pedir('/api/exportar', corpo);

async function criar(tipo: 'conto' | 'serie', titulo: string, capitulos: (string | null)[]) {
  const historia = (await pedir('/api/historias', { tipo, titulo })).json<Historia>();
  for (const [i, corpo] of capitulos.entries()) {
    if (corpo === null) continue;
    await salvarCapitulo(ambiente.contexto.caminhos, historia.id, i + 1, {
      titulo: `Título ${i + 1}`,
      corpo,
      situacao: 'pronto',
      trabalho: `semente${i + 1}`,
      motivo: 'gerado',
      tamanho: { tipo: 'curto' },
    });
  }
  return historia;
}

/** Os arquivos de um zip, pelo índice central. */
function lerZip(zip: Buffer): {
  nomes: string[];
  metodos: number[];
  textos: Record<string, string>;
} {
  const nomes: string[] = [];
  const metodos: number[] = [];
  const textos: Record<string, string> = {};
  let i = 0;
  while (zip.readUInt32LE(i) === 0x04034b50) {
    const metodo = zip.readUInt16LE(i + 8);
    const comprimido = zip.readUInt32LE(i + 18);
    const nome = zip.readUInt16LE(i + 26);
    const inicio = i + 30 + nome;
    const dados = zip.subarray(inicio, inicio + comprimido);
    const chave = zip.toString('utf8', i + 30, inicio);
    nomes.push(chave);
    metodos.push(metodo);
    textos[chave] = (metodo === 0 ? dados : inflateRawSync(dados)).toString('utf8');
    i = inicio + comprimido;
  }
  return { nomes, metodos, textos };
}

/** Confere que o XML abre e fecha as marcas na ordem (sem biblioteca de XML no projeto). */
function xmlBemFormado(texto: string): boolean {
  const pilha: string[] = [];
  const limpo = texto.replace(/<\?[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[^>]*>/g, '');
  for (const achado of limpo.matchAll(/<(\/?)([\w:.-]+)[^>]*?(\/?)>/g)) {
    const [, fecha, nome, autoFecha] = achado;
    if (autoFecha) continue;
    if (fecha) {
      if (pilha.pop() !== nome) return false;
    } else pilha.push(nome ?? '');
  }
  return pilha.length === 0;
}

const TEXTO =
  'Ela abriu a porta & olhou *devagar* para <fora>.\n\n* * *\n\n"Você veio", disse ele — “enfim”.';

describe('POST /api/exportar', () => {
  it('Word: um zip com capa, capítulos, itálico e mudança de cena, em XML bem formado', async () => {
    const serie = await criar('serie', 'Inverno em Recife', [TEXTO, 'Segundo capítulo.']);
    const resposta = await exportar({ historiaId: serie.id, formato: 'docx' });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.headers['content-type']).toContain('wordprocessingml.document');
    expect(String(resposta.headers['content-disposition'])).toContain(
      encodeURIComponent('Inverno em Recife.docx'),
    );
    const { textos } = lerZip(resposta.rawPayload);
    for (const nome of ['word/document.xml', 'word/styles.xml', 'word/footer1.xml']) {
      expect(xmlBemFormado(textos[nome] ?? '<')).toBe(true);
    }
    const documento = textos['word/document.xml'] ?? '';
    expect(documento).toContain('Inverno em Recife');
    expect(documento).toContain('Capítulo 1: Título 1');
    expect(documento).toContain('Capítulo 2: Título 2');
    expect(documento).toContain('<w:i/>');
    expect(documento).toContain('&amp; olhou ');
    expect(documento).toContain('&lt;fora&gt;');
    expect(documento).toContain('* * *');
    expect(textos['word/styles.xml']).toContain('IM Fell English');
    expect(textos['word/styles.xml']).toContain('Alegreya');
  });

  it('e-book: mimetype guardado primeiro, índice, um arquivo por capítulo e as fontes dentro', async () => {
    const serie = await criar('serie', 'Inverno em Recife', [TEXTO, 'Segundo capítulo.']);
    const resposta = await exportar({ historiaId: serie.id, formato: 'epub', biblia: false });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.headers['content-type']).toBe('application/epub+zip');
    const { nomes, metodos, textos } = lerZip(resposta.rawPayload);
    expect(nomes[0]).toBe('mimetype');
    expect(metodos[0]).toBe(0);
    expect(textos['mimetype']).toBe('application/epub+zip');
    expect(nomes.filter((n) => n.startsWith('OEBPS/texto/'))).toEqual([
      'OEBPS/texto/cap001.xhtml',
      'OEBPS/texto/cap002.xhtml',
    ]);
    expect(nomes.some((n) => n.endsWith('.woff'))).toBe(true);
    for (const nome of nomes.filter(
      (n) => /\.(xhtml|opf)$/.test(n) || n.endsWith('container.xml'),
    )) {
      expect(xmlBemFormado(textos[nome] ?? '<'), nome).toBe(true);
    }
    expect(textos['OEBPS/content.opf']).toContain('<dc:language>pt-BR</dc:language>');
    expect(textos['OEBPS/texto/cap001.xhtml']).toContain('<em>devagar</em>');
    expect(textos['OEBPS/nav.xhtml']).toContain('Capítulo 2: Título 2');
  });

  it('PDF: abre, tem capa e páginas numeradas, e não quebra com caractere que a fonte não tem', async () => {
    const longo = Array.from({ length: 40 }, () => TEXTO.replace('<fora>', 'fora 😀')).join('\n\n');
    const conto = await criar('conto', 'A casa dos ventos', [longo]);
    const resposta = await exportar({ historiaId: conto.id, formato: 'pdf' });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
    const pdf = await PDFDocument.load(resposta.rawPayload);
    expect(pdf.getTitle()).toBe('A casa dos ventos');
    expect(pdf.getPageCount()).toBeGreaterThan(3);
  });

  it('texto e Markdown juntam os capítulos', async () => {
    const serie = await criar('serie', 'Inverno', ['Um *dois*.', 'Três.']);
    const md = await exportar({ historiaId: serie.id, formato: 'md' });
    expect(md.body).toContain('# Inverno');
    expect(md.body).toContain('## Capítulo 2: Título 2');
    expect(md.body).toContain('Um *dois*.');
    const txt = await exportar({ historiaId: serie.id, formato: 'txt' });
    expect(txt.body).toContain('CAPÍTULO 1: TÍTULO 1');
    expect(txt.body).toContain('Um dois.');
  });

  it('exporta só os capítulos escolhidos e pula os que não têm texto quando nada foi escolhido', async () => {
    const serie = await criar('serie', 'Inverno', ['Um.', null, 'Três.']);
    const todos = await exportar({ historiaId: serie.id, formato: 'md' });
    expect(todos.body).toContain('Capítulo 1');
    expect(todos.body).toContain('Capítulo 3');
    expect(todos.body).not.toContain('Capítulo 2');
    const so3 = await exportar({ historiaId: serie.id, formato: 'md', capitulos: [3] });
    expect(so3.body).not.toContain('Capítulo 1');
    const vazio = await exportar({ historiaId: serie.id, formato: 'md', capitulos: [2] });
    expect(vazio.statusCode).toBe(409);
    expect(vazio.json<{ erro: { mensagem: string } }>().erro.mensagem).toContain('capítulo 2');
  });

  it('a bíblia vai ao fim, sozinha ou junto; sem bíblia, avisa', async () => {
    const conto = await criar('conto', 'Chuva de terça', ['Ela esperou.']);
    const sem = await exportar({ historiaId: conto.id, formato: 'md', biblia: true });
    expect(sem.statusCode).toBe(404);
    await salvarNovaBibliaDaIA(
      ambiente.contexto.caminhos,
      conto.id,
      { premissa: [{ texto: 'Dois vizinhos que se evitam.', origem: 'eu' }] },
      IDS_SECOES_DO_CONTO,
    );
    const junto = await exportar({ historiaId: conto.id, formato: 'md', biblia: true });
    expect(junto.body.indexOf('Ela esperou.')).toBeLessThan(junto.body.indexOf('Dois vizinhos'));
    const sozinha = await exportar({
      historiaId: conto.id,
      formato: 'docx',
      biblia: true,
      capitulos: [],
    });
    expect(sozinha.statusCode).toBe(200);
    expect(String(sozinha.headers['content-disposition'])).toContain(
      encodeURIComponent('Bíblia - Chuva de terça.docx'),
    );
    expect(lerZip(sozinha.rawPayload).textos['word/document.xml']).toContain('Dois vizinhos');
    expect(lerZip(sozinha.rawPayload).textos['word/document.xml']).not.toContain('Ela esperou.');
  });

  it('recusa pedido inválido, história que não existe e história sem texto', async () => {
    expect((await exportar({ formato: 'docx' })).statusCode).toBe(400);
    expect((await exportar({ historiaId: 'x', formato: 'rtf' })).statusCode).toBe(400);
    const vazia = await criar('conto', 'Vazio', []);
    expect((await exportar({ historiaId: vazia.id, formato: 'pdf' })).statusCode).toBe(409);
    const inexistente = await exportar({ historiaId: 'aaaaaaaa', formato: 'pdf' });
    expect(inexistente.statusCode).toBe(404);
  });
});
