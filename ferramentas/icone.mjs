// Gera app/lancador/icone.ico a partir do favicon.svg (só é preciso se a marca mudar).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const raiz = resolve(import.meta.dirname, '..');
const svg = readFileSync(join(raiz, 'app/interface/public/favicon.svg'), 'utf8');
const TAMANHOS = [16, 32, 48, 64, 256];

const navegador = await chromium.launch({ channel: 'msedge' });
const pagina = await navegador.newPage();
const imagens = [];
for (const lado of TAMANHOS) {
  await pagina.setViewportSize({ width: lado, height: lado });
  await pagina.setContent(
    `<style>html,body{margin:0}img{display:block;width:${lado}px;height:${lado}px}</style>` +
      `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`,
  );
  imagens.push(await pagina.screenshot({ omitBackground: true }));
}
await navegador.close();

// Cabeçalho do .ico, uma entrada por tamanho e os PNGs em seguida.
const cabecalho = Buffer.alloc(6 + 16 * imagens.length);
cabecalho.writeUInt16LE(1, 2);
cabecalho.writeUInt16LE(imagens.length, 4);
let posicao = cabecalho.length;
imagens.forEach((imagem, i) => {
  const inicio = 6 + 16 * i;
  cabecalho.writeUInt8(TAMANHOS[i] % 256, inicio);
  cabecalho.writeUInt8(TAMANHOS[i] % 256, inicio + 1);
  cabecalho.writeUInt16LE(1, inicio + 4);
  cabecalho.writeUInt16LE(32, inicio + 6);
  cabecalho.writeUInt32LE(imagem.length, inicio + 8);
  cabecalho.writeUInt32LE(posicao, inicio + 12);
  posicao += imagem.length;
});
writeFileSync(join(raiz, 'app/lancador/icone.ico'), Buffer.concat([cabecalho, ...imagens]));
