import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { ProvedorDeDicas } from '../componentes/Dica.tsx';
import { ProvedorDeEventos } from '../dados/eventos.tsx';
import { rotas } from '../rotas.tsx';
import { ProvedorDeTema } from '../tema/ProvedorDeTema.tsx';
import type { ReactNode } from 'react';

export const CHAVE = 'chave-de-teste';

/** Como o servidor escreve a página: a chave de segurança e o tema, em <meta>. */
export function prepararPagina(tema: 'escuro' | 'claro' | 'sistema' = 'escuro'): void {
  document.head.innerHTML = `<meta name="gc-chave" content="${CHAVE}"><meta name="gc-tema" content="${tema}">`;
  document.documentElement.setAttribute('data-tema', tema === 'claro' ? 'claro' : 'escuro');
}

export interface PedidoFeito {
  url: string;
  metodo: string;
  cabecalhos: Record<string, string>;
  corpo: unknown;
}

/** Troca o `fetch` por um falso que guarda os pedidos e responde com a configuração. */
export function simularServidor(configInicial: unknown) {
  let config = configInicial as { aparencia: Record<string, unknown> };
  const pedidos: PedidoFeito[] = [];
  const falso = vi.fn((url: string, init?: RequestInit) => {
    const metodo = init?.method ?? 'GET';
    const corpo = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    pedidos.push({
      url,
      metodo,
      cabecalhos: { ...(init?.headers as Record<string, string> | undefined) },
      corpo,
    });
    if (metodo === 'PATCH') {
      const mudanca = corpo as { aparencia?: Record<string, unknown> };
      config = { ...config, aparencia: { ...config.aparencia, ...mudanca.aparencia } };
    }
    return Promise.resolve(
      new Response(JSON.stringify(config), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
  });
  vi.stubGlobal('fetch', falso);
  return { pedidos, fetch: falso };
}

/** Desenha uma tela inteira, com as rotas, o tema e as dicas, como no app de verdade. */
export function renderizarApp(endereco = '/') {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const roteador = createMemoryRouter(rotas, { initialEntries: [endereco] });
  const resultado = render(
    <QueryClientProvider client={cliente}>
      <ProvedorDeEventos>
        <ProvedorDeTema>
          <ProvedorDeDicas delayDuration={0}>
            <RouterProvider router={roteador} />
          </ProvedorDeDicas>
        </ProvedorDeTema>
      </ProvedorDeEventos>
    </QueryClientProvider>,
  );
  return { ...resultado, roteador, cliente };
}

/** Desenha só um componente, com o tema e as dicas. */
export function renderizarComponente(ui: ReactNode) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <ProvedorDeDicas delayDuration={0}>{ui}</ProvedorDeDicas>
    </QueryClientProvider>,
  );
}
