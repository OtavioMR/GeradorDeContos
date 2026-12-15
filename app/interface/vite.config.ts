import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { prepararPagina, type Tema } from '@gc/compartilhado';

const raizDoProjeto = resolve(import.meta.dirname, '../..');
const portaDoServidor = Number(process.env.GC_PORTA ?? 4317);
const servidor = `http://127.0.0.1:${portaDoServidor}`;

/** Lê o tema salvo na pasta de dados de desenvolvimento, para a página já abrir no tema certo. */
function temaSalvo(): Tema {
  try {
    const pasta = process.env.GC_DADOS ?? join(raizDoProjeto, '.dados-dev');
    const config = JSON.parse(readFileSync(join(pasta, 'config.json'), 'utf8')) as {
      aparencia?: { tema?: Tema };
    };
    return config.aparencia?.tema ?? 'escuro';
  } catch {
    return 'escuro';
  }
}

/**
 * No desenvolvimento a página vem do Vite, não do servidor. Este plugin faz o mesmo que o
 * servidor faz na versão publicada: escreve na página a chave de segurança e o tema.
 * A chave vem de `GC_CHAVE`, criada por `npm run dev` e passada para o servidor e para o Vite.
 */
function paginaComChaveEmDesenvolvimento(): Plugin {
  return {
    name: 'gc-pagina-com-chave',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        prepararPagina(html, { chave: process.env.GC_CHAVE ?? '', tema: temaSalvo() }),
    },
  };
}

export default defineConfig({
  plugins: [react(), paginaComChaveEmDesenvolvimento()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: servidor,
        // O servidor só aceita o próprio endereço: o Vite o reescreve (só no desenvolvimento).
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('proxyReq', (requisicao) => {
            if (requisicao.getHeader('origin')) requisicao.setHeader('origin', servidor);
          });
        },
      },
    },
  },
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
});
