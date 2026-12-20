import {
  configPadrao,
  type AvisoDeRevisaoComStatus,
  type CapituloInfo,
  type Historia,
  type RespostaDeCapitulo,
  type ResultadoDoRaioX,
} from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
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

const ID = 'h0000009';
const pedidosDe = (pedidos: PedidoFeito[], metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url === url);

const historiaBase: Historia = {
  formato: 1,
  id: ID,
  titulo: 'A Noite do Café',
  tipo: 'serie',
  situacao: 'escrevendo',
  arquivada: false,
  criadaEm: '2026-12-19T10:00:00.000Z',
  alteradaEm: '2026-12-19T10:00:00.000Z',
  capa: { cor: 'vinho' },
  premissa: { valor: 'Dois colegas no cemitério.', origem: 'eu' },
  escolhas: {},
  elenco: [],
  acontecimentos: [],
  tamanho: { tipo: 'normal' },
  serie: { capitulosPlanejados: 3 },
  biblia: { existe: false, aprovada: false },
  progresso: { capitulosEscritos: 1, palavras: 3200 },
};

const avisosBase: AvisoDeRevisaoComStatus[] = [
  {
    id: 'aviso001',
    tipo: 'continuidade',
    gravidade: 'alta',
    trecho: 'Caio enfiou o copo vazio dentro do outro',
    problema: 'Quem ficou com o copo vazio foi Isadora.',
    sugestao: 'Caio olhou para o copo vazio na mão dela',
    referencia: 'cena 1, parágrafo final',
    estado: 'aberto',
    ocorrencias: 1,
    aplicavel: true,
  },
  {
    id: 'aviso002',
    tipo: 'repeticao',
    gravidade: 'baixa',
    trecho: 'com o copo vazio',
    problema: 'Trecho repetido.',
    sugestao: 'com o copo amassado',
    referencia: 'capítulo 1',
    estado: 'aberto',
    ocorrencias: 2,
    aplicavel: false,
  },
];

const infoBase: CapituloInfo = {
  formato: 1,
  numero: 1,
  titulo: 'Chuva de sábado',
  situacao: 'pronto',
  palavras: 3200,
  caracteres: 18500,
  cenas: 2,
  versaoAtual: 1,
  versoes: [
    {
      numero: 1,
      criadaEm: '2026-12-19T10:05:00.000Z',
      motivo: 'gerado',
      ia: { provedor: 'claude', modelo: 'claude-sonnet' },
      palavras: 3200,
    },
  ],
  revisao: {
    em: '2026-12-19T10:06:00.000Z',
    versao: 1,
    avisos: avisosBase.map(({ ocorrencias: _o, aplicavel: _a, ...resto }) => resto),
  },
};

const raioXBase: ResultadoDoRaioX = {
  palavrasDemais: [{ palavra: 'olhou', ocorrencias: 15, porMil: 4.7 }],
  frasesRepetidas: [{ frase: 'com o copo vazio', ocorrencias: 3, noCapituloAnterior: false }],
  vicios: [
    {
      trecho: 'um sorriso que não chegou aos olhos',
      regra: 'Frases feitas',
      ocorrencias: 1,
    },
  ],
  gestosRepetidos: [{ gesto: 'canto da boca', ocorrencias: 3, exemplos: ['canto da boca'] }],
  nomesSuspeitos: [{ encontrado: 'Isadorra', parecidoCom: 'Isadora', ocorrencias: 1 }],
  ritmo: {
    palavrasTotal: 3200,
    paragrafosTotal: 40,
    paragrafosDeDialogo: 20,
    proporcaoDeDialogo: 0.5,
    mediaPalavrasPorFrase: 12.4,
    mediaPalavrasPorParagrafo: 80,
    palavrasPorCena: [
      { cena: 1, palavras: 1500 },
      { cena: 2, palavras: 1700 },
    ],
  },
};

describe('PainelDeRevisao na tela do capítulo', () => {
  it('abre Raio-x com marcas no texto e na aba Revisão permite Aplicar (só único) e Ignorar', async () => {
    const capResposta: RespostaDeCapitulo = {
      capitulo: infoBase,
      texto:
        'Ela ficou com o copo vazio na mão. Isadorra sorriu com um sorriso que não chegou aos olhos.\n\n* * *\n\nCaio enfiou o copo vazio dentro do outro e abriu o guarda-chuva.',
      plano: null,
      trabalhoId: null,
      revisaoAvisos: avisosBase,
    };

    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: historiaBase,
      [`GET /api/historias/${ID}/capitulos`]: [infoBase],
      [`GET /api/historias/${ID}/capitulos/1`]: capResposta,
      [`GET /api/historias/${ID}/mapa`]: {
        mapa: null,
        acontecimentos: [],
        versoes: [],
        trabalhoId: null,
      },
      [`GET /api/historias/${ID}/capitulos/1/raio-x`]: { raioX: raioXBase },
      [`POST /api/historias/${ID}/capitulos/1/revisao/aplicar`]: {
        capitulo: {
          ...infoBase,
          versaoAtual: 2,
          versoes: [
            ...infoBase.versoes,
            {
              numero: 2,
              criadaEm: '2026-12-19T10:10:00.000Z',
              motivo: 'revisao_aplicada',
              palavras: 3201,
            },
          ],
        },
        revisaoAvisos: avisosBase.map((a) =>
          a.id === 'aviso001' ? { ...a, estado: 'aplicado', aplicavel: false } : a,
        ),
        aplicados: 1,
        ignoradosPorTrecho: [],
        versaoCriada: 2,
      },
      [`POST /api/historias/${ID}/capitulos/1/revisao/aviso002/ignorar`]: {
        capitulo: infoBase,
        revisaoAvisos: avisosBase.map((a) =>
          a.id === 'aviso002' ? { ...a, estado: 'ignorado', aplicavel: false } : a,
        ),
      },
    });

    renderizarApp(`/historia/${ID}/capitulo/1`);
    const botao = await screen.findByRole('button', { name: textos.revisao.botaoComAvisos(2) });
    await userEvent.click(botao);

    // Aba Raio-x
    const painel = await screen.findByRole('complementary', { name: textos.revisao.titulo });
    const dentro = within(painel);
    expect(await dentro.findByText(/com o copo vazio/)).toBeInTheDocument();
    expect(dentro.getByText('canto da boca')).toBeInTheDocument();
    expect(dentro.getByText('Isadorra')).toBeInTheDocument();
    expect(dentro.getByText('olhou')).toBeInTheDocument();
    expect(dentro.getByText(textos.revisao.raioX.dialogo(50))).toBeInTheDocument();

    // Aba Revisão
    await userEvent.click(dentro.getByRole('tab', { name: /Revisão \(2\)/ }));
    const botoesAplicar = dentro.getAllByRole('button', { name: textos.revisao.ia.aplicar });
    expect(botoesAplicar).toHaveLength(1); // apenas o aviso de ocorrência única tem botão Aplicar
    expect(dentro.getByText(textos.revisao.ia.naoAplicavel)).toBeInTheDocument();

    await userEvent.click(botoesAplicar[0]!);
    await waitFor(() =>
      expect(
        pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/revisao/aplicar`).at(-1)
          ?.corpo,
      ).toEqual({ avisoIds: ['aviso001'] }),
    );

    const botoesIgnorar = dentro.getAllByRole('button', { name: textos.revisao.ia.ignorar });
    await userEvent.click(botoesIgnorar[1]!);
    await waitFor(() =>
      expect(
        pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/revisao/aviso002/ignorar`),
      ).toHaveLength(1),
    );
  });
});
