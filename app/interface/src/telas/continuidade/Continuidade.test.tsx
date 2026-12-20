import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Historia, RespostaDaContinuidade } from '@gc/compartilhado';
import { ProvedorDeAvisos } from '../../componentes/Aviso.tsx';
import { ProvedorDeDicas } from '../../componentes/Dica.tsx';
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
  progresso: { capitulosEscritos: 3, palavras: 9000 },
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
          proximidade: 2,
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
    {
      formato: 1,
      capitulo: 2,
      geradoEm: '2026-12-19T22:15:00-03:00',
      corrigidoPorMim: false,
      periodo: 'Sábado de manhã',
      resumoFactual: 'Os dois discutiram na cozinha.',
      resumoCurto: 'Discussão na cozinha.',
      personagens: [],
      relacoes: [
        {
          entre: ['Isadora', 'Caio'],
          proximidade: 3,
          confianca: 1,
          tensao: 5,
          nota: 'Tensão no auge.',
        },
      ],
      revelado: [],
      escondido: [],
      pendencias: [],
      fatosFixos: [],
      proximoPasso: 'Buscar a segunda chave.',
    },
    {
      formato: 1,
      capitulo: 3,
      geradoEm: '2026-12-19T22:30:00-03:00',
      corrigidoPorMim: false,
      periodo: 'Sábado à noite',
      resumoFactual: 'Caio mostrou a carta antiga para Isadora.',
      resumoCurto: 'Caio mostrou a carta.',
      personagens: [],
      relacoes: [
        {
          entre: ['Isadora', 'Caio'],
          proximidade: 4,
          confianca: 4,
          tensao: 2,
          nota: 'Reconciliação na varanda.',
        },
      ],
      revelado: [],
      escondido: [],
      pendencias: [],
      fatosFixos: [],
      proximoPasso: 'Abrir o cofre juntos.',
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
    ateCapitulo: 3,
    periodoAtual: 'Sábado à noite',
    proximoPasso: 'Abrir o cofre juntos.',
    personagens: [
      {
        nome: 'Isadora',
        estadoEmocional: 'aliviada',
        sabeAgora: ['Há alguém na casa', 'Caio não queimou a carta'],
        esconde: ['Leu o bilhete'],
        ultimaMudanca: 'Voltou a confiar em Caio',
        ultimoCapitulo: 3,
      },
      {
        nome: 'Caio',
        estadoEmocional: 'cauteloso',
        sabeAgora: ['A carta está segura'],
        esconde: ['Perdeu a cópia da chave'],
        ultimoCapitulo: 3,
      },
      {
        nome: 'Helena',
        estadoEmocional: 'curiosa',
        sabeAgora: [],
        esconde: [],
        ultimoCapitulo: 3,
      },
    ],
    relacoes: [
      {
        entre: ['Isadora', 'Caio'],
        proximidade: 4,
        confianca: 4,
        tensao: 2,
        nota: 'Reconciliação na varanda.',
        ultimoCapitulo: 3,
        historico: [
          { capitulo: 1, proximidade: 2, confianca: 2, tensao: 4, nota: 'Desconfiança inicial.' },
          { capitulo: 2, proximidade: 3, confianca: 1, tensao: 5, nota: 'Tensão no auge.' },
          {
            capitulo: 3,
            proximidade: 4,
            confianca: 4,
            tensao: 2,
            nota: 'Reconciliação na varanda.',
          },
        ],
      },
      {
        entre: ['Isadora', 'Helena'],
        proximidade: 2,
        confianca: 2,
        tensao: 3,
        nota: 'Contato distante.',
        ultimoCapitulo: 3,
        historico: [
          { capitulo: 3, proximidade: 2, confianca: 2, tensao: 3, nota: 'Contato distante.' },
        ],
      },
    ],
    escondido: [
      {
        fato: 'A chave reserva está no jardim',
        quemSabe: ['Caio'],
        quemSuspeita: ['Isadora'],
        quemAcreditaErrado: [{ quem: 'Helena', acredita: 'A chave foi jogada no rio' }],
        ultimoCapitulo: 3,
      },
    ],
    pendenciasAbertas: [
      { id: 'pend0001', descricao: 'Descobrir quem deixou o bilhete', estado: 'aberta', desde: 1 },
    ],
    pendenciasResolvidas: [
      { id: 'pend0002', descricao: 'Encontrar a carta antiga', estado: 'resolvida', desde: 1 },
    ],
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
      { capitulo: 2, periodo: 'Sábado de manhã', resumoCurto: 'Discussão na cozinha.' },
      { capitulo: 3, periodo: 'Sábado à noite', resumoCurto: 'Caio mostrou a carta.' },
    ],
  },
  trabalhoId: null,
};

function renderizar(rota = '/historia/ser12345/continuidade') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ProvedorDeDicas>
        <ProvedorDeAvisos>
          <MemoryRouter initialEntries={[rota]}>
            <Routes>
              <Route path="/historia/:id/continuidade" element={<Continuidade />} />
            </Routes>
          </MemoryRouter>
        </ProvedorDeAvisos>
      </ProvedorDeDicas>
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
      atual = {
        ...atual,
        registros: atual.registros.map((r) => (r.capitulo === 1 ? salvo : r)),
      };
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

describe('Painel da história (Continuidade)', () => {
  it('exibe estados vazios nas abas quando não há registros', async () => {
    mockFetch(vazioMock);
    const usuario = userEvent.setup();
    renderizar();

    expect(await screen.findByText('Nenhuma relação registrada ainda')).toBeInTheDocument();

    await usuario.click(screen.getByRole('tab', { name: 'Quem sabe o quê' }));
    expect(screen.getByText('Nenhum fato escondido registrado ainda')).toBeInTheDocument();

    await usuario.click(screen.getByRole('tab', { name: 'Pontas soltas' }));
    expect(screen.getByText('Nenhuma ponta solta registrada')).toBeInTheDocument();

    await usuario.click(screen.getByRole('tab', { name: 'Registros' }));
    expect(screen.getByText('Nenhum registro de continuidade ainda')).toBeInTheDocument();
  });

  it('mostra erro se a história falhar ao carregar', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }));
    renderizar();
    expect(await screen.findByText('Não achei essa história.')).toBeInTheDocument();
  });

  it('mostra gráfico de relações em 3 capítulos, matriz de quem sabe o quê, pontas soltas, fatos fixos e registros editáveis', async () => {
    mockFetch(cheioMock);
    const usuario = userEvent.setup();
    renderizar();

    // Aba Relações (padrão)
    expect(await screen.findByText('Isadora e Caio')).toBeInTheDocument();
    expect(screen.getByText('Próximos e confiantes')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Evolução de Isadora e Caio em 3 capítulos' }),
    ).toBeInTheDocument();

    // Inspeção do capítulo 2 no gráfico e tabela de valores
    await usuario.click(screen.getByRole('button', { name: 'Ver detalhes do capítulo 2' }));
    expect(
      screen.getByText('Capítulo 2: proximidade 3/5, confiança 1/5, tensão 5/5'),
    ).toBeInTheDocument();
    expect(screen.getByText('Tensão no auge.')).toBeInTheDocument();

    await usuario.click(screen.getAllByRole('button', { name: 'Ver valores em tabela' })[0]!);
    expect(screen.getByText('Desconfiança inicial.')).toBeInTheDocument();

    // Filtro por personagem
    await usuario.selectOptions(screen.getByLabelText('Filtrar por personagem'), 'Helena');
    expect(screen.queryByText('Isadora e Caio')).not.toBeInTheDocument();
    expect(screen.getByText('Isadora e Helena')).toBeInTheDocument();

    // Aba Quem sabe o quê (4 estados + situação dos personagens)
    await usuario.click(screen.getByRole('tab', { name: 'Quem sabe o quê' }));
    const tabela = screen.getByRole('table', { name: 'Tabela de fatos por personagem' });
    expect(within(tabela).getByText('A chave reserva está no jardim')).toBeInTheDocument();
    expect(within(tabela).getByText('Sabe')).toBeInTheDocument();
    expect(within(tabela).getByText('Suspeita')).toBeInTheDocument();
    expect(within(tabela).getByText('Acredita errado')).toBeInTheDocument();
    expect(within(tabela).getByText('Acredita: A chave foi jogada no rio')).toBeInTheDocument();
    expect(screen.getByText('Voltou a confiar em Caio')).toBeInTheDocument();

    // Aba Pontas soltas (abertas, resolvidas e atalho para capítulo)
    await usuario.click(screen.getByRole('tab', { name: 'Pontas soltas' }));
    expect(screen.getByText('Descobrir quem deixou o bilhete')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Resolvidas (1)' }));
    expect(screen.getByText('Encontrar a carta antiga')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Abertas (1)' }));
    await usuario.click(screen.getByRole('button', { name: 'Ver capítulo 1' }));

    // Levou para Registros no capítulo 1 e permite corrigir
    const campoResumo = await screen.findByLabelText('Resumo curto (linha do tempo)');
    expect(campoResumo).toHaveValue('Isadora achou o bilhete.');
    await usuario.clear(campoResumo);
    await usuario.type(campoResumo, 'Resumo atualizado.');
    await usuario.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await waitFor(() =>
      expect(screen.getAllByText('Corrigido por você').length).toBeGreaterThan(0),
    );

    // Aba Fatos fixos
    await usuario.click(screen.getByRole('tab', { name: 'Fatos fixos' }));
    expect(await screen.findByText('O relógio parou às 23h15.')).toBeInTheDocument();
    await usuario.type(screen.getByLabelText('Descrição do fato'), 'A porta dos fundos range.');
    await usuario.click(screen.getByRole('button', { name: 'Adicionar fato' }));
    expect(await screen.findByText('A porta dos fundos range.')).toBeInTheDocument();
  });
});
