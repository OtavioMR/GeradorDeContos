import {
  configPadrao,
  type Acontecimento,
  type Historia,
  type MapaDeCapitulos,
} from '@gc/compartilhado';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  prepararPagina,
  renderizarApp,
  simularServidor,
  type PedidoFeito,
} from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

beforeEach(() => prepararPagina('escuro'));

const ID = 's0000001';
const t = textos.mapa;

const serie = (extras: Partial<Historia> = {}): Historia => ({
  formato: 1,
  id: ID,
  titulo: 'Hotel das Cartas',
  tipo: 'serie',
  situacao: 'biblia_pronta',
  arquivada: false,
  criadaEm: '2026-12-19T10:00:00.000Z',
  alteradaEm: '2026-12-19T10:00:00.000Z',
  capa: { cor: 'marinho' },
  premissa: { valor: 'Dois irmãos herdam um hotel.', origem: 'eu' },
  escolhas: {},
  elenco: [],
  acontecimentos: [
    { id: 'ac000001', descricao: 'Chegada na tempestade', momento: 'comeco', origem: 'eu' },
    {
      id: 'ac000002',
      descricao: 'Cofre descoberto no porão',
      momento: { capitulo: 2 },
      origem: 'eu',
    },
  ],
  tamanho: { tipo: 'normal' },
  serie: { capitulosPlanejados: 3, tamanhoPorCapitulo: { '2': { tipo: 'gigante' } } },
  biblia: { existe: true, aprovada: true, versaoAprovada: 1 },
  progresso: { capitulosEscritos: 0, palavras: 0 },
  ...extras,
});

const acontecimentos: Acontecimento[] = [
  { id: 'ac000001', descricao: 'Chegada na tempestade', momento: 'comeco', origem: 'eu' },
  {
    id: 'ac000002',
    descricao: 'Cofre descoberto no porão',
    momento: { capitulo: 2 },
    origem: 'eu',
  },
];

const mapaBase = (): MapaDeCapitulos => ({
  formato: 1,
  versao: 1,
  geradaEm: '2026-12-19T10:05:00.000Z',
  motivo: 'gerado',
  capitulos: [
    {
      numero: 1,
      tituloProvisorio: 'Chuva no cais',
      objetivo: 'Chegada dos irmãos.',
      cenasPrincipais: ['Estrada vazia', 'Chave enferrujada'],
      avancoEmocional: 'Estranhamento inicial.',
      conflito: 'Decidir ficar.',
      final: { tipo: 'calmo', descricao: 'Silêncio no saguão.' },
      acontecimentos: ['ac000001'],
      situacao: 'planejado',
      travado: false,
    },
    {
      numero: 2,
      tituloProvisorio: 'O porão',
      objetivo: 'Encontrar as cartas.',
      cenasPrincipais: ['Queda de luz', 'O cofre', 'A primeira carta'],
      avancoEmocional: 'Desconfiança cresce.',
      conflito: 'Quem sabia do segredo.',
      final: { tipo: 'revelacao', descricao: 'O nome no envelope.' },
      tamanho: { tipo: 'gigante' },
      acontecimentos: ['ac000002'],
      situacao: 'planejado',
      travado: false,
    },
    {
      numero: 3,
      tituloProvisorio: 'Amanhecer',
      objetivo: 'Confrontar a escolha.',
      cenasPrincipais: ['Café frio', 'A partida'],
      avancoEmocional: 'Pacto silencioso.',
      conflito: 'Ficar ou vender.',
      final: { tipo: 'gancho', descricao: 'Carro na entrada.' },
      acontecimentos: [],
      situacao: 'planejado',
      travado: false,
    },
  ],
});

const pedidosDe = (pedidos: PedidoFeito[], metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url === url);

describe('Mapa de capítulos', () => {
  it('mostra o estado vazio e dispara POST /mapa/gerar', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: serie(),
      [`GET /api/historias/${ID}/mapa`]: {
        mapa: null,
        acontecimentos,
        capitulosComTexto: [],
        versoes: [],
        trabalhoId: null,
      },
      [`POST /api/historias/${ID}/mapa/gerar`]: { trabalhoId: 'trab0001' },
    });
    renderizarApp(`/historia/${ID}/mapa`);
    expect(
      await screen.findByText(/Esta série ainda não tem mapa de capítulos/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.gerar }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/mapa/gerar`)).toHaveLength(1),
    );
  });

  it('mostra aviso se aberto para um conto único', async () => {
    simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: serie({ tipo: 'conto', serie: undefined }),
      [`GET /api/historias/${ID}/mapa`]: {
        mapa: null,
        acontecimentos: [],
        capitulosComTexto: [],
        versoes: [],
        trabalhoId: null,
      },
    });
    renderizarApp(`/historia/${ID}/mapa`);
    expect(await screen.findByText(t.soParaSeries)).toBeInTheDocument();
  });

  it('exibe linha do tempo, cartões e permite reordenar pelo teclado na alça', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: serie(),
      [`GET /api/historias/${ID}/mapa`]: {
        mapa: mapaBase(),
        acontecimentos,
        capitulosComTexto: [],
        versoes: [{ versao: 1, motivo: 'gerado', capitulos: 3 }],
        trabalhoId: null,
      },
      [`POST /api/historias/${ID}/mapa/reordenar`]: mapaBase(),
    });
    renderizarApp(`/historia/${ID}/mapa`);
    expect(await screen.findByRole('region', { name: t.linhaDoTempo })).toBeInTheDocument();
    expect(screen.getByText('Capítulo 2: Cofre descoberto no porão')).toBeInTheDocument();

    const alca2 = screen.getByRole('button', { name: t.alcaRotulo(2) });
    alca2.focus();
    await userEvent.keyboard('{ArrowUp}');

    await waitFor(() => {
      const ultimo = pedidosDe(pedidos, 'POST', `/api/historias/${ID}/mapa/reordenar`).at(-1);
      expect(ultimo?.corpo).toEqual({ ordem: [2, 1, 3], versaoEsperada: 1 });
    });
  });

  it('abre o diálogo de dividir e envia os acontecimentos escolhidos para a parte 2', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: serie(),
      [`GET /api/historias/${ID}/mapa`]: {
        mapa: mapaBase(),
        acontecimentos,
        capitulosComTexto: [],
        versoes: [{ versao: 1, motivo: 'gerado', capitulos: 3 }],
        trabalhoId: null,
      },
      [`POST /api/historias/${ID}/mapa/dividir`]: mapaBase(),
    });
    renderizarApp(`/historia/${ID}/mapa`);
    await userEvent.click(await screen.findByRole('button', { name: t.menuDoCapitulo(2) }));
    await userEvent.click(screen.getByRole('menuitem', { name: t.dividir }));

    expect(
      await screen.findByRole('dialog', { name: t.dividirDialogo.titulo(2) }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: t.dividirDialogo.parte2(2) }));
    await userEvent.click(screen.getByRole('button', { name: t.dividirDialogo.confirmar }));

    await waitFor(() => {
      const ultimo = pedidosDe(pedidos, 'POST', `/api/historias/${ID}/mapa/dividir`).at(-1);
      expect(ultimo?.corpo).toMatchObject({
        numero: 2,
        acontecimentosParte2: ['ac000002'],
        versaoEsperada: 1,
      });
    });
  });
});
