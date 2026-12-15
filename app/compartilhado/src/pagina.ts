import { META_DA_CHAVE, META_DO_TEMA } from './api.ts';
import type { Tema } from './esquemas/config.ts';

/**
 * Escreve a chave de segurança e o tema na página antes de enviá-la. Assim a janela já abre
 * no tema certo, sem piscada, e a interface lê a chave sem precisar pedir a ninguém.
 * O servidor e o servidor de desenvolvimento (Vite) usam esta mesma função.
 */
export function prepararPagina(html: string, opcoes: { chave: string; tema: Tema }): string {
  const { chave, tema } = opcoes;
  const dataTema = tema === 'claro' ? 'claro' : 'escuro';
  const metas =
    `<meta name="${META_DA_CHAVE}" content="${chave}">\n    ` +
    `<meta name="${META_DO_TEMA}" content="${tema}">\n    `;
  return html
    .replace(/<html([^>]*?)\sdata-tema="[^"]*"/, '<html$1')
    .replace('<html', `<html data-tema="${dataTema}"`)
    .replace('</head>', `${metas}</head>`);
}
