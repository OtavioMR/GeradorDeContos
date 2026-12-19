import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { ProvedorDeAvisos } from '../componentes/Aviso.tsx';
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

/** Respostas de teste de outras rotas da API, pelo caminho (sem o `?...`). */
export type RespostasDeTeste = Record<string, unknown>;

const ESTADO_VAZIO_DAS_IAS = {
  programas: [],
  cotas: [],
  modelosDisponiveis: ['claude-sonnet', 'claude-haiku', 'claude-opus'],
  modelosDoAgy: [],
};

/**
 * Troca o `fetch` por um falso que guarda os pedidos. Responde com a configuração em `/api/config`,
 * com listas vazias nas outras rotas, e com o que o teste mandar em `respostas`.
 */
export function simularServidor(
  configInicial: unknown,
  respostas: RespostasDeTeste = {},
  /** Pasta de dados nova: a configuração não tem o fim das boas-vindas. */
  opcoes: { primeiraExecucao?: boolean } = {},
) {
  let config = {
    ...(opcoes.primeiraExecucao ? {} : { boasVindasConcluidaEm: '2026-12-15T09:00:00.000Z' }),
    ...(configInicial as object),
  } as { aparencia: Record<string, unknown> };
  const pedidos: PedidoFeito[] = [];
  const falso = vi.fn((url: string, init?: RequestInit) => {
    const metodo = init?.method ?? 'GET';
    const corpo = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    const pedido: PedidoFeito = {
      url,
      metodo,
      cabecalhos: { ...(init?.headers as Record<string, string> | undefined) },
      corpo,
    };
    pedidos.push(pedido);
    const caminho = url.split('?')[0] ?? url;

    const resposta = (dados: unknown) =>
      Promise.resolve(
        new Response(JSON.stringify(dados), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );

    const chave = `${metodo} ${caminho}`;
    const personalizada = respostas[chave] ?? respostas[caminho];
    if (personalizada !== undefined) {
      return resposta(
        typeof personalizada === 'function'
          ? (personalizada as (pedido: PedidoFeito) => unknown)(pedido)
          : personalizada,
      );
    }
    if (
      caminho === '/api/trabalhos' ||
      (metodo === 'GET' && (caminho === '/api/historias' || caminho === '/api/personagens'))
    ) {
      return resposta([]);
    }
    if (caminho === '/api/ia') return resposta(ESTADO_VAZIO_DAS_IAS);

    if (metodo === 'PATCH') {
      const mudanca = corpo as { aparencia?: Record<string, unknown> };
      config = { ...config, aparencia: { ...config.aparencia, ...mudanca.aparencia } };
    }
    return resposta(config);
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
            <ProvedorDeAvisos>
              <RouterProvider router={roteador} />
            </ProvedorDeAvisos>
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
      <ProvedorDeDicas delayDuration={0}>
        <ProvedorDeAvisos>{ui}</ProvedorDeAvisos>
      </ProvedorDeDicas>
    </QueryClientProvider>,
  );
}
