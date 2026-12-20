import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Historia, RespostaDaContinuidade } from '@gc/compartilhado';
import * as Tooltip from '@radix-ui/react-tooltip';
import { ProvedorDeAvisos } from '../../componentes/Aviso.tsx';
import { Continuidade } from './Continuidade.tsx';

const historiaMock: Historia = {
  formato: 1,
  id: 'ser12345',
  tipo: 'serie',
  titulo: 'Noite de Vidro',
  criadaEm: '2026-12-19T10:00:00-03:00',
  alteradaEm: '2026-12-19T10:00:00-03:00',
  situacao: 'escrevendo',
  capa: { cor: 'vinho' },
  arquivada: false,
  premissa: { valor: 'Mistério na casa antiga', origem: 'eu' },
  escolhas: {},
  elenco: [],
  personagensSimples: [],
  acontecimentos: [],
  tamanho: { tipo: 'normal' },
  serie: { capitulosPlanejados: 6 },
  biblia: { existe: true, aprovada: true, versaoAprovada: 1 },
  progresso: { capitulosEscritos: 1, palavras: 3000 },
  ia: {},
};

const vazioMock: RespostaDaContinuidade = {
  registros: [],
  fatosManuais: [],
  estado: {
    ateCapitulo: 0,
    periodoAtual: '',
    proximoPasso: '',
    personagens: [],
    relacoes: [],
    escondido: [],
    pendenciasAbertas: [],
    pendenciasResolvidas: [],
    fatosFixos: [],
    linhaDoTempo: [],
  },
  trabalhoId: null,
};

const cheioMock: RespostaDaContinuidade = {
  registros: [
    {
      formato: 1,
      capitulo: 1,
      geradoEm: '2026-12-19T22:00:00-03:00',
      corrigidoPorMim: false,
      periodo: 'Sexta à noite',
      resumoFactual: 'Isadora achou o bilhete no corredor.',
      resumoCurto: 'Isadora achou o bilhete.',
      personagens: [
        {
          nome: 'Isadora',
          estadoEmocional: 'alerta',
          sabeAgora: ['Há alguém na casa'],
          esconde: ['Leu o bilhete'],
        },
      ],
      relacoes: [
        {
          entre: ['Isadora', 'Caio'],
          proximidade: 3,
          confianca: 2,
          tensao: 4,
          nota: 'Desconfiança inicial.',
        },
      ],
      revelado: [],
      escondido: [],
      pendencias: [
        {
          id: 'pend0001',
          descricao: 'Descobrir quem deixou o bilhete',
          estado: 'aberta',
          desde: 1,
        },
      ],
      fatosFixos: [{ id: 'fato0001', fato: 'Bilhete guardado no bolso do casaco', tipo: 'objeto' }],
      proximoPasso: 'Isadora confronta Caio.',
    },
  ],
  fatosManuais: [
    {
      id: 'manu0001',
      fato: 'O relógio parou às 23h15.',
      tipo: 'horario',
      criadoEm: '2026-12-19T22:05:00-03:00',
    },
  ],
  estado: {
    ateCapitulo: 1,
    periodoAtual: 'Sexta à noite',
    proximoPasso: 'Isadora confronta Caio.',
    personagens: [
      {
        nome: 'Isadora',
        estadoEmocional: 'alerta',
        sabeAgora: ['Há alguém na casa'],
        esconde: ['Leu o bilhete'],
        ultimoCapitulo: 1,
      },
    ],
    relacoes: [
      {
        entre: ['Isadora', 'Caio'],
        proximidade: 3,
        confianca: 2,
        tensao: 4,
        nota: 'Desconfiança inicial.',
        ultimoCapitulo: 1,
        historico: [
          { capitulo: 1, proximidade: 3, confianca: 2, tensao: 4, nota: 'Desconfiança inicial.' },
        ],
      },
    ],
    escondido: [],
    pendenciasAbertas: [
      { id: 'pend0001', descricao: 'Descobrir quem deixou o bilhete', estado: 'aberta', desde: 1 },
    ],
    pendenciasResolvidas: [],
    fatosFixos: [
      {
        id: 'fato0001',
        fato: 'Bilhete guardado no bolso do casaco',
        tipo: 'objeto',
        capitulo: 1,
        manual: false,
      },
      { id: 'manu0001', fato: 'O relógio parou às 23h15.', tipo: 'horario', manual: true },
    ],
    linhaDoTempo: [
      { capitulo: 1, periodo: 'Sexta à noite', resumoCurto: 'Isadora achou o bilhete.' },
    ],
  },
  trabalhoId: null,
};

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Tooltip.Provider>
        <ProvedorDeAvisos>
          <MemoryRouter initialEntries={['/historia/ser12345/continuidade']}>
            <Routes>
              <Route path="/historia/:id/continuidade" element={<Continuidade />} />
            </Routes>
          </MemoryRouter>
        </ProvedorDeAvisos>
      </Tooltip.Provider>
    </QueryClientProvider>,
  );
}

function mockFetch(dados: RespostaDaContinuidade) {
  let atual = dados;
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const metodo = init?.method ?? 'GET';
    if (url.endsWith('/api/historias/ser12345') && metodo === 'GET') {
      return Promise.resolve(new Response(JSON.stringify(historiaMock), { status: 200 }));
    }
    if (url.endsWith('/api/historias/ser12345/capitulos') && metodo === 'GET') {
      return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
    }
    if (url.endsWith('/api/historias/ser12345/continuidade') && metodo === 'GET') {
      return Promise.resolve(new Response(JSON.stringify(atual), { status: 200 }));
    }
    if (url.endsWith('/api/historias/ser12345/continuidade/1') && metodo === 'PUT') {
      const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<
        string,
        unknown
      >;
      const base = atual.registros[0]!;
      const salvo = { ...base, ...body, corrigidoPorMim: true };
      atual = { ...atual, registros: [salvo] };
      return Promise.resolve(
        new Response(JSON.stringify({ registro: salvo, estado: atual.estado }), { status: 200 }),
      );
    }
    if (url.endsWith('/api/historias/ser12345/continuidade/fatos-manuais') && metodo === 'POST') {
      const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as {
        fato: string;
        tipo: 'outro';
      };
      const novo = {
        id: 'novo0001',
        fato: body.fato,
        tipo: body.tipo,
        criadoEm: '2026-12-19T22:10:00-03:00',
      };
      atual = {
        ...atual,
        fatosManuais: [...atual.fatosManuais, novo],
        estado: {
          ...atual.estado,
          fatosFixos: [
            ...atual.estado.fatosFixos,
            { id: novo.id, fato: novo.fato, tipo: novo.tipo, manual: true },
          ],
        },
      };
      return Promise.resolve(
        new Response(JSON.stringify({ fato: novo, estado: atual.estado }), { status: 201 }),
      );
    }
    if (url.includes('/fatos-manuais/') && metodo === 'DELETE') {
      atual = {
        ...atual,
        fatosManuais: [],
        estado: { ...atual.estado, fatosFixos: atual.estado.fatosFixos.filter((f) => !f.manual) },
      };
      return Promise.resolve(
        new Response(JSON.stringify({ estado: atual.estado }), { status: 200 }),
      );
    }
    return Promise.resolve(new Response('{}', { status: 404 }));
  });
  return fetchSpy;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Continuidade', () => {
  it('exibe estado vazio quando não há registros', async () => {
    mockFetch(vazioMock);
    renderizar();
    expect(await screen.findByText('Nenhum registro de continuidade ainda')).toBeInTheDocument();
  });

  it('permite editar registro, gerenciar fatos manuais e consultar estado atual', async () => {
    mockFetch(cheioMock);
    const usuario = userEvent.setup();
    renderizar();

    const campoResumo = await screen.findByLabelText('Resumo curto (linha do tempo)');
    await usuario.clear(campoResumo);
    await usuario.type(campoResumo, 'Resumo atualizado.');
    await usuario.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await waitFor(() =>
      expect(screen.getAllByText('Corrigido por você').length).toBeGreaterThan(0),
    );

    await usuario.click(screen.getByRole('tab', { name: 'Fatos fixos' }));
    expect(await screen.findByText('O relógio parou às 23h15.')).toBeInTheDocument();
    await usuario.type(screen.getByLabelText('Descrição do fato'), 'A porta dos fundos range.');
    await usuario.click(screen.getByRole('button', { name: 'Adicionar fato' }));
    expect(await screen.findByText('A porta dos fundos range.')).toBeInTheDocument();

    await usuario.click(screen.getByRole('tab', { name: 'Estado atual' }));
    expect(await screen.findByText('Descobrir quem deixou o bilhete')).toBeInTheDocument();
    expect(screen.getByText('A porta dos fundos range.')).toBeInTheDocument();
  });
});
