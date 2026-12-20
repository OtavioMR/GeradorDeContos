import { camposDoConto, configPadrao, type Escolha, type Historia } from '@gc/compartilhado';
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

const ID = 'h0000001';

function historia(mudancas: Partial<Historia> = {}): Historia {
  return {
    formato: 1,
    id: ID,
    titulo: '',
    tipo: 'conto',
    situacao: 'planejando',
    arquivada: false,
    criadaEm: '2026-12-15T10:00:00.000Z',
    alteradaEm: '2026-12-15T10:00:00.000Z',
    capa: { cor: 'vinho' },
    premissa: { origem: 'eu' },
    escolhas: {},
    personagensSimples: [],
    elenco: [],
    acontecimentos: [],
    tamanho: { tipo: 'normal' },
    biblia: { existe: false, aprovada: false },
    progresso: { capitulosEscritos: 0, palavras: 0 },
    rascunhoDoPassoAPasso: { passo: 'premissa' },
    ...mudancas,
  };
}

const t = textos.novoConto;
const pedidosDe = (pedidos: PedidoFeito[], metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url === url);

describe('Novo conto', () => {
  it('só cria a história na primeira mudança, e o endereço ganha o id sem recarregar a tela', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      'POST /api/historias': historia(),
      [`PATCH /api/historias/${ID}`]: historia(),
    });
    const { roteador } = renderizarApp('/nova/conto');
    const campo = await screen.findByRole('textbox', { name: t.premissa.pergunta });
    await new Promise((r) => setTimeout(r, 50));
    expect(pedidosDe(pedidos, 'POST', '/api/historias')).toHaveLength(0);

    await userEvent.type(campo, 'Dois colegas');
    await waitFor(() => expect(pedidosDe(pedidos, 'POST', '/api/historias')).toHaveLength(1), {
      timeout: 3000,
    });
    await waitFor(() => expect(roteador.state.location.pathname).toBe(`/nova/conto/${ID}`));
    const gravado = pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}`).at(-1)?.corpo;
    expect(gravado).toMatchObject({ premissa: { valor: 'Dois colegas', origem: 'eu' } });
    // O que foi digitado continua na tela, no mesmo campo
    expect(screen.getByRole('textbox', { name: t.premissa.pergunta })).toHaveValue('Dois colegas');
    expect(await screen.findByText(t.salvamento.salvo)).toBeInTheDocument();
  });

  it('"Decide o resto por mim" só vale com uma premissa, e leva ao resumo', async () => {
    simularServidor(configPadrao(), {
      'POST /api/historias': historia(),
      [`PATCH /api/historias/${ID}`]: historia(),
      [`PATCH /api/historias/${ID}/escolhas`]: historia(),
      'POST /api/tarefas': { trabalhoId: 'abcd1234' },
    });
    renderizarApp('/nova/conto');
    const decide = await screen.findByRole('button', { name: t.decideORestoPorMim });
    expect(decide).toBeDisabled();
    expect(screen.getByText(t.decideORestoPrecisaDePremissa)).toBeInTheDocument();
    await userEvent.type(
      screen.getByRole('textbox', { name: t.premissa.pergunta }),
      'Um faroleiro',
    );
    expect(decide).toBeEnabled();
    await userEvent.click(decide);
    expect(await screen.findByRole('heading', { name: t.resumo.titulo })).toBeInTheDocument();
  });

  it('abrir um planejamento salvo retoma no mesmo passo, com as escolhas e as marcas', async () => {
    simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: historia({
        titulo: 'Chuva',
        premissa: { valor: 'Uma carta atrasada.', origem: 'eu' },
        escolhas: {
          atmosfera: { valor: 'Tensa', origem: 'eu' },
          ciume: { valor: 'Contido', origem: 'ia', justificativa: 'Combina.' },
          ponto_de_vista: { livre: true, origem: 'ia' },
        },
        rascunhoDoPassoAPasso: { passo: 'conceito' },
      }),
    });
    renderizarApp(`/nova/conto/${ID}`);
    const passos = await screen.findByRole('navigation', { name: t.passosRotulo });
    expect(passos.querySelector('[aria-current="step"]')).toHaveTextContent(t.passos.conceito);
    // Voltar a um passo feito mostra o que foi escrito
    await userEvent.click(
      screen.getByRole('button', { name: new RegExp(`^${t.passos.premissa}`) }),
    );
    expect(await screen.findByRole('textbox', { name: t.premissa.pergunta })).toHaveValue(
      'Uma carta atrasada.',
    );
  });

  it('um planejamento que não existe mostra o aviso, sem quebrar', async () => {
    simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: () => {
        throw new Error('sem rede');
      },
    });
    renderizarApp(`/nova/conto/${ID}`);
    // O servidor de mentira respondeu 200 com a configuração: o zod recusa e a tela avisa.
    expect(await screen.findByText(t.naoAchei)).toBeInTheDocument();
  });
});

describe('Novo conto › Tamanho e IA', () => {
  const comCota = (usado: number) => ({
    '/api/ia': {
      programas: [],
      cotas: [
        {
          provedor: 'claude',
          janelas: [{ nome: 'cinco_horas', usado }],
          atualizadaEm: '2026-12-15T10:00:00.000Z',
        },
      ],
      modelosDisponiveis: ['claude-sonnet', 'claude-haiku', 'claude-opus'],
      modelosDoAgy: [],
    },
    [`GET /api/historias/${ID}`]: historia({
      premissa: { valor: 'Uma carta.', origem: 'eu' },
      tamanho: { tipo: 'gigante' },
      rascunhoDoPassoAPasso: { passo: 'tamanho' },
    }),
  });

  it('mostra o tempo, a cota que o conto gasta e quanto da cota já foi usada', async () => {
    simularServidor(configPadrao(), comCota(0.34));
    renderizarApp(`/nova/conto/${ID}`);
    const estimativa = await screen.findByTestId('estimativa');
    await waitFor(() => expect(estimativa).toHaveTextContent('Você está em 34%.'));
    expect(estimativa).toHaveTextContent('cerca de 12% da cota de 5 h (Claude Sonnet)');
    expect(screen.getByRole('radio', { name: /Gigante/ })).toBeChecked();
    expect(screen.queryByText(t.tamanho.naoCabe)).not.toBeInTheDocument();
  });

  it('avisa quando o conto não cabe no que resta da cota', async () => {
    simularServidor(configPadrao(), comCota(0.95));
    renderizarApp(`/nova/conto/${ID}`);
    expect(await screen.findByText(t.tamanho.naoCabe)).toBeInTheDocument();
    expect(screen.getByText(t.tamanho.naoCabeDetalhe)).toBeInTheDocument();
  });

  it('trocar o tamanho grava na hora', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      ...comCota(0.1),
      [`PATCH /api/historias/${ID}`]: historia(),
    });
    renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('radio', { name: /Curto/ }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}`).at(-1)?.corpo).toMatchObject({
        tamanho: { tipo: 'curto' },
      }),
    );
  });
});

describe('Biblioteca › planejamentos', () => {
  it('lista o que está em planejamento e leva de volta ao passo certo', async () => {
    simularServidor(configPadrao(), {
      'GET /api/historias': [
        historia({ titulo: 'Chuva', rascunhoDoPassoAPasso: { passo: 'tamanho' } }),
        historia({ id: 'h0000002', rascunhoDoPassoAPasso: { passo: 'resumo' } }),
        historia({
          id: 'h0000003',
          titulo: 'Aprovada',
          situacao: 'biblia_pronta',
          biblia: { existe: true, aprovada: true, versaoAprovada: 1 },
          rascunhoDoPassoAPasso: { passo: 'biblia' },
        }),
      ],
    });
    renderizarApp('/');
    expect(await screen.findAllByText('Chuva')).not.toHaveLength(0);
    expect(screen.getByText('Planejando: passo 8 de 10')).toBeInTheDocument();
    expect(screen.getAllByText(textos.biblioteca.semTitulo)).not.toHaveLength(0);
    expect(screen.getByText(textos.biblioteca.planejamentoPronto)).toBeInTheDocument();
    expect(screen.getByText(textos.biblioteca.bibliaPronta)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Continuar o planejamento: Chuva/ })).toHaveAttribute(
      'href',
      `/nova/conto/${ID}`,
    );
    expect(
      screen.getByRole('link', { name: /Continuar o planejamento: Aprovada/ }),
    ).toHaveAttribute('href', '/nova/conto/h0000003');
    expect(screen.getByRole('link', { name: /Ver o planejamento/ })).toHaveAttribute(
      'href',
      '/nova/conto/h0000002',
    );
  });

  it('"Novo conto" abre o passo a passo', async () => {
    simularServidor(configPadrao());
    const { roteador } = renderizarApp('/');
    await userEvent.click(await screen.findByRole('button', { name: textos.biblioteca.novoConto }));
    expect(roteador.state.location.pathname).toBe('/nova/conto');
    expect(await screen.findByRole('heading', { level: 1, name: t.titulo })).toBeInTheDocument();
  });
});

describe('Novo conto › Resumo (escrita)', () => {
  // Todas as perguntas respondidas: nada pendente, então o Resumo não chama a IA ao abrir.
  const historiaNoResumo = () =>
    historia({
      premissa: { valor: 'Uma carta atrasada.', origem: 'eu' },
      escolhas: Object.fromEntries(
        camposDoConto().map((campo): [string, Escolha] => [
          campo.id,
          campo.id === 'final' ? { origem: 'aberto' } : { valor: 'Tensa', origem: 'eu' },
        ]),
      ),
      rascunhoDoPassoAPasso: { passo: 'resumo' },
    });

  it('"Ver o plano de cenas antes" chama POST /plano e abre o capítulo', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: historiaNoResumo(),
      [`PATCH /api/historias/${ID}`]: historiaNoResumo(),
      [`POST /api/historias/${ID}/capitulos/1/plano`]: { trabalhoId: 'trab0001' },
      [`GET /api/historias/${ID}/capitulos/1`]: { capitulo: null, texto: '', plano: null },
    });
    const { roteador } = renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('button', { name: t.resumo.verOPlano }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/plano`)).toHaveLength(1),
    );
    await waitFor(() =>
      expect(roteador.state.location.pathname).toBe(`/historia/${ID}/capitulo/1`),
    );
  });

  it('"Escrever o conto" chama POST /escrever e abre o capítulo', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: historiaNoResumo(),
      [`PATCH /api/historias/${ID}`]: historiaNoResumo(),
      [`POST /api/historias/${ID}/capitulos/1/escrever`]: { trabalhoId: 'trab0002' },
      [`GET /api/historias/${ID}/capitulos/1`]: { capitulo: null, texto: '', plano: null },
    });
    const { roteador } = renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('button', { name: t.resumo.escrever }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/escrever`)).toHaveLength(
        1,
      ),
    );
    await waitFor(() =>
      expect(roteador.state.location.pathname).toBe(`/historia/${ID}/capitulo/1`),
    );
  });

  it('"Mini bíblia" garante a história salva e avança para o passo da mini bíblia', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: historiaNoResumo(),
      [`PATCH /api/historias/${ID}`]: historiaNoResumo(),
      [`GET /api/historias/${ID}/biblia`]: {
        biblia: null,
        versaoAprovada: null,
        mudouDesdeAprovacao: false,
        trabalhoId: null,
        versoes: [],
      },
    });
    renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('button', { name: t.resumo.irParaBiblia }));
    expect(
      await screen.findByRole('heading', { level: 2, name: t.biblia.titulo }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}`).at(-1)?.corpo).toMatchObject({
        rascunhoDoPassoAPasso: { passo: 'biblia' },
      }),
    );
  });
});

describe('Novo conto › Mini bíblia', () => {
  const bibliaDaHistoria = (aprovadaEm?: string) => ({
    formato: 1 as const,
    versao: 1,
    geradaEm: '2026-12-19T12:00:00.000Z',
    alteradaEm: '2026-12-19T12:00:00.000Z',
    motivo: 'gerada' as const,
    ...(aprovadaEm ? { aprovadaEm } : {}),
    secoes: [
      {
        id: 'identidade' as const,
        titulo: 'Título e identidade',
        itens: [
          { id: 'it000001', texto: 'Romance gótico.', origem: 'ia' as const, travado: false },
        ],
      },
    ],
  });

  it('sem bíblia gerada, oferece "Gerar mini bíblia" e chama POST /biblia/gerar', async () => {
    const h = historia({
      premissa: { valor: 'Uma carta atrasada.', origem: 'eu' },
      rascunhoDoPassoAPasso: { passo: 'biblia', ritmo: 'completo' },
    });
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: h,
      [`GET /api/historias/${ID}/biblia`]: {
        biblia: null,
        versaoAprovada: null,
        mudouDesdeAprovacao: false,
        trabalhoId: null,
        versoes: [],
      },
      [`POST /api/historias/${ID}/biblia/gerar`]: { trabalhoId: 'trab0010' },
    });
    renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('button', { name: t.biblia.gerar }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/biblia/gerar`)).toHaveLength(1),
    );
  });

  it('com mini bíblia não aprovada, "Aprovar e escrever" aprova e inicia o capítulo', async () => {
    const h = historia({
      premissa: { valor: 'Uma carta atrasada.', origem: 'eu' },
      rascunhoDoPassoAPasso: { passo: 'biblia', ritmo: 'completo' },
    });
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: h,
      [`PATCH /api/historias/${ID}`]: h,
      [`GET /api/historias/${ID}/biblia`]: {
        biblia: bibliaDaHistoria(),
        versaoAprovada: null,
        mudouDesdeAprovacao: false,
        trabalhoId: null,
        versoes: [],
      },
      [`POST /api/historias/${ID}/biblia/aprovar`]: {
        biblia: bibliaDaHistoria('2026-12-19T12:05:00.000Z'),
        trabalhoId: 'trab0011',
      },
      [`POST /api/historias/${ID}/capitulos/1/escrever`]: { trabalhoId: 'trab0012' },
      [`GET /api/historias/${ID}/capitulos/1`]: { capitulo: null, texto: '', plano: null },
    });
    const { roteador } = renderizarApp(`/nova/conto/${ID}`);
    expect(await screen.findByDisplayValue('Romance gótico.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.biblia.aprovarEEscrever }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/biblia/aprovar`)).toHaveLength(1),
    );
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/escrever`)).toHaveLength(
        1,
      ),
    );
    await waitFor(() =>
      expect(roteador.state.location.pathname).toBe(`/historia/${ID}/capitulo/1`),
    );
  });

  it('com mini bíblia já aprovada, mostra "Escrever o conto" sem aprovar de novo', async () => {
    const h = historia({
      situacao: 'biblia_pronta',
      premissa: { valor: 'Uma carta atrasada.', origem: 'eu' },
      biblia: { existe: true, aprovada: true, versaoAprovada: 1 },
      rascunhoDoPassoAPasso: { passo: 'biblia', ritmo: 'completo' },
    });
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: h,
      [`PATCH /api/historias/${ID}`]: h,
      [`GET /api/historias/${ID}/biblia`]: {
        biblia: bibliaDaHistoria('2026-12-19T12:05:00.000Z'),
        versaoAprovada: 1,
        mudouDesdeAprovacao: false,
        trabalhoId: null,
        versoes: [],
      },
      [`POST /api/historias/${ID}/capitulos/1/escrever`]: { trabalhoId: 'trab0013' },
      [`GET /api/historias/${ID}/capitulos/1`]: { capitulo: null, texto: '', plano: null },
    });
    const { roteador } = renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('button', { name: t.biblia.escrever }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/escrever`)).toHaveLength(
        1,
      ),
    );
    expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/biblia/aprovar`)).toHaveLength(0);
    await waitFor(() =>
      expect(roteador.state.location.pathname).toBe(`/historia/${ID}/capitulo/1`),
    );
  });
});
