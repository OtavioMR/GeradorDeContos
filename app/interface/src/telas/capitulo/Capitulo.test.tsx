import {
  configPadrao,
  type CapituloInfo,
  type Historia,
  type PlanoDeCenas,
  type RespostaDeCapitulo,
  type Trabalho,
} from '@gc/compartilhado';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  prepararPagina,
  renderizarApp,
  renderizarComponente,
  simularServidor,
  type PedidoFeito,
} from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';
import { AntesDeEscrever } from './AntesDeEscrever.tsx';
import { BarraDeEscrita } from './BarraDeEscrita.tsx';

beforeEach(() => prepararPagina('escuro'));

const ID = 'h0000001';
const pedidosDe = (pedidos: PedidoFeito[], metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url === url);

function historiaBase(mudancas: Partial<Historia> = {}): Historia {
  return {
    formato: 1,
    id: ID,
    titulo: 'O farol',
    tipo: 'conto',
    situacao: 'planejando',
    arquivada: false,
    criadaEm: '2026-12-15T10:00:00.000Z',
    alteradaEm: '2026-12-15T10:00:00.000Z',
    capa: { cor: 'vinho' },
    premissa: { valor: 'Um faroleiro que não sabe nadar.', origem: 'eu' },
    escolhas: {},
    personagensSimples: [],
    elenco: [],
    acontecimentos: [],
    tamanho: { tipo: 'normal' },
    biblia: { existe: false, aprovada: false },
    progresso: { capitulosEscritos: 0, palavras: 0 },
    ...mudancas,
  };
}

function planoBase(): PlanoDeCenas {
  return {
    formato: 1,
    capitulo: 1,
    titulo: 'A luz no nevoeiro',
    geradoEm: '2026-12-15T10:00:00.000Z',
    aprovado: false,
    cenas: [1, 2, 3].map((numero) => ({
      numero,
      objetivo: `Objetivo da cena ${numero}.`,
      local: 'Farol',
      momento: 'Noite',
      personagens: ['Caio'],
      avancoEmocional: 'Tensão aumenta.',
      palavrasAlvo: 1100,
    })),
    final: { tipo: 'calmo', descricao: 'Amanhece.' },
  };
}

function trabalhoBase(mudancas: Partial<Trabalho> = {}): Trabalho {
  return {
    formato: 1,
    id: 'trab0001',
    faixa: 'longa',
    receita: 'gerar_capitulo',
    estado: 'rodando',
    historiaId: ID,
    capitulo: 1,
    parametros: {},
    criadoEm: '2026-12-15T10:00:00.000Z',
    iniciadoEm: '2026-12-15T10:00:01.000Z',
    passos: [
      {
        numero: 1,
        rotulo: 'Plano',
        tarefa: 'plano_de_cenas',
        estado: 'concluido',
        modelo: 'claude-sonnet',
      },
      {
        numero: 2,
        rotulo: 'Cena 1',
        tarefa: 'escrever_cena',
        estado: 'concluido',
        modelo: 'claude-sonnet',
      },
      {
        numero: 3,
        rotulo: 'Cena 2',
        tarefa: 'escrever_cena',
        estado: 'rodando',
        modelo: 'claude-sonnet',
      },
      {
        numero: 4,
        rotulo: 'Cena 3',
        tarefa: 'escrever_cena',
        estado: 'pendente',
        modelo: 'claude-sonnet',
      },
    ],
    ...mudancas,
  };
}

const infoBase = (mudancas: Partial<CapituloInfo> = {}): CapituloInfo => ({
  formato: 1,
  numero: 1,
  titulo: 'A luz no nevoeiro',
  situacao: 'pronto',
  palavras: 3200,
  caracteres: 19000,
  cenas: 3,
  versaoAtual: 1,
  versoes: [
    {
      numero: 1,
      criadaEm: '2026-12-15T10:05:00.000Z',
      motivo: 'gerado',
      ia: { provedor: 'claude', modelo: 'claude-sonnet' },
      palavras: 3200,
    },
  ],
  ...mudancas,
});

describe('BarraDeEscrita', () => {
  it('mostra cena atual, modelo, Pausar e Cancelar com pergunta de guardar o texto', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      'POST /api/trabalhos/trab0001/pausar': { ok: true },
      'POST /api/trabalhos/trab0001/cancelar': { ok: true },
    });
    renderizarComponente(<BarraDeEscrita trabalho={trabalhoBase()} capitulo={1} />);

    expect(screen.getByText(textos.escrevendo.cena(2, 3))).toBeInTheDocument();
    expect(screen.getByText('Claude Sonnet')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: textos.escrevendo.pausar }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', '/api/trabalhos/trab0001/pausar')).toHaveLength(1),
    );

    await userEvent.click(screen.getByRole('button', { name: textos.escrevendo.cancelar }));
    expect(screen.getByText(textos.escrevendo.guardarOTexto)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: textos.escrevendo.guardar }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', '/api/trabalhos/trab0001/cancelar').at(-1)?.corpo).toEqual({
        guardarTexto: true,
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: textos.escrevendo.descartar }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', '/api/trabalhos/trab0001/cancelar').at(-1)?.corpo).toEqual({
        guardarTexto: false,
      }),
    );
  });

  it('mostra o cartão de cota esgotada e envia a decisão escolhida', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      'POST /api/trabalhos/trab0001/decidir': { ok: true },
    });
    const trabalho = trabalhoBase({
      estado: 'aguardando_decisao',
      decisao: {
        motivo: 'cota',
        ate: '2026-12-15T21:40:00.000Z',
        opcoes: ['esperar', 'parar'],
      },
    });
    renderizarComponente(<BarraDeEscrita trabalho={trabalho} capitulo={1} />);

    expect(
      screen.getByRole('region', {
        name: textos.escrevendo.cotaTitulo(textos.escrevendo.cotas.claude),
      }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: textos.atividade.decisao.parar }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', '/api/trabalhos/trab0001/decidir').at(-1)?.corpo).toEqual({
        opcao: 'parar',
      }),
    );
  });
});

describe('AntesDeEscrever', () => {
  const estadoIa = (usado: number) => ({
    programas: [],
    cotas: [
      {
        provedor: 'claude',
        janelas: [{ nome: 'cinco_horas', usado }],
        atualizadaEm: '2026-12-15T10:00:00.000Z',
      },
    ],
    modelosDisponiveis: ['claude-sonnet', 'claude-haiku'],
    modelosDoAgy: [],
  });

  it('sem plano: oferece fazer o plano e envia POST /plano', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      '/api/ia': estadoIa(0.2),
      [`POST /api/historias/${ID}/capitulos/1/plano`]: { trabalhoId: 'trab0002' },
    });
    renderizarComponente(
      <AntesDeEscrever
        historia={historiaBase()}
        numero={1}
        plano={null}
        planejando={false}
        falhaDoPlano={undefined}
        aoEscrever={() => undefined}
      />,
    );

    const t = textos.capitulo.antes;
    expect(screen.getByText(t.semPlano)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.fazerOPlano }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/plano`)).toHaveLength(1),
    );
  });

  it('com plano: edita uma cena no blur e envia pedido, tamanho e modelo ao escrever', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      '/api/ia': estadoIa(0.99),
      [`PUT /api/historias/${ID}/capitulos/1/plano`]: planoBase(),
      [`POST /api/historias/${ID}/capitulos/1/escrever`]: { trabalhoId: 'trab0003' },
    });
    let escreveu = false;
    renderizarComponente(
      <AntesDeEscrever
        historia={historiaBase()}
        numero={1}
        plano={planoBase()}
        planejando={false}
        falhaDoPlano={undefined}
        aoEscrever={() => {
          escreveu = true;
        }}
      />,
    );

    const t = textos.capitulo.antes;
    expect(await screen.findByText(t.naoCabe)).toBeInTheDocument();

    const cena2 = screen.getByRole('textbox', { name: t.objetivo(2) });
    await userEvent.clear(cena2);
    await userEvent.type(cena2, 'Nova cena 2.');
    await userEvent.click(screen.getByRole('textbox', { name: t.pedido }));
    await waitFor(() =>
      expect(
        pedidosDe(pedidos, 'PUT', `/api/historias/${ID}/capitulos/1/plano`).at(-1)?.corpo,
      ).toEqual({ cenas: [{ numero: 2, objetivo: 'Nova cena 2.' }] }),
    );

    await userEvent.type(screen.getByRole('textbox', { name: t.pedido }), 'Mais suspense.');
    await userEvent.click(screen.getByRole('button', { name: t.aprovarEEscrever }));
    await waitFor(() => expect(escreveu).toBe(true));
    expect(
      pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/escrever`).at(-1)?.corpo,
    ).toMatchObject({
      tamanho: { tipo: 'normal' },
      modelo: 'claude-sonnet',
      pedido: 'Mais suspense.',
    });
  });
});

describe('Capitulo › estados incompleto e curto', () => {
  it('incompleto mostra a faixa e botão Continuar', async () => {
    const resposta: RespostaDeCapitulo = {
      capitulo: infoBase({ situacao: 'incompleto', cenas: 1, palavras: 1000 }),
      texto: 'Um parágrafo salvo.',
      plano: planoBase(),
      trabalhoId: null,
    };
    const { pedidos } = simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: historiaBase({ situacao: 'escrevendo' }),
      [`GET /api/historias/${ID}/capitulos/1`]: resposta,
      [`POST /api/historias/${ID}/capitulos/1/continuar`]: { trabalhoId: 'trab0004' },
    });

    renderizarApp(`/historia/${ID}/capitulo/1`);
    expect(await screen.findByText(/Este capítulo parou na cena 1 de 3/)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: textos.capitulo.incompleto.continuar }),
    );
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/capitulos/1/continuar`)).toHaveLength(
        1,
      ),
    );
  });

  it('capítulo abaixo de 85% do mínimo pergunta se acrescenta uma cena', async () => {
    const resposta: RespostaDeCapitulo = {
      capitulo: infoBase({ situacao: 'pronto', palavras: 1800 }),
      texto: 'Um conto curto demais para o normal.',
      plano: planoBase(),
      trabalhoId: null,
    };
    simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: historiaBase({ situacao: 'concluida' }),
      [`GET /api/historias/${ID}/capitulos/1`]: resposta,
    });

    renderizarApp(`/historia/${ID}/capitulo/1`);
    const t = textos.capitulo.lendo;
    expect(await screen.findByText(t.curtoTitulo(1800, 'normal'))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.deixarAssim }));
    await waitFor(() =>
      expect(screen.queryByText(t.curtoTitulo(1800, 'normal'))).not.toBeInTheDocument(),
    );
  });

  it('série mostra Próximo capítulo, Índice e respeita tamanho por capítulo', async () => {
    const serie = historiaBase({
      tipo: 'serie',
      situacao: 'escrevendo',
      tamanho: { tipo: 'normal' },
      serie: { capitulosPlanejados: 3, tamanhoPorCapitulo: { '2': { tipo: 'gigante' } } },
    });
    const cap1: RespostaDeCapitulo = {
      capitulo: infoBase({ numero: 1, situacao: 'pronto', palavras: 3100, titulo: 'Um' }),
      texto: 'Primeiro capítulo da série.',
      plano: planoBase(),
      trabalhoId: null,
    };
    const cap2: RespostaDeCapitulo = {
      capitulo: null,
      texto: '',
      plano: null,
      trabalhoId: null,
    };
    simularServidor(configPadrao(), {
      [`GET /api/historias/${ID}`]: serie,
      [`GET /api/historias/${ID}/capitulos`]: [cap1.capitulo],
      [`GET /api/historias/${ID}/capitulos/1`]: cap1,
      [`GET /api/historias/${ID}/capitulos/2`]: cap2,
      [`GET /api/historias/${ID}/mapa`]: { mapa: null, versoes: [] },
    });

    renderizarApp(`/historia/${ID}/capitulo/1`);
    expect(
      await screen.findByRole('button', { name: textos.ajustes.proximoCapitulo }),
    ).toBeInTheDocument();

    // Abre a gaveta de índice e navega para o capítulo 2
    await userEvent.click(screen.getByRole('button', { name: textos.capitulo.indice.botao }));
    expect(
      await screen.findByRole('dialog', { name: textos.capitulo.indice.titulo }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: /2.*Capítulo 2/ }));

    expect(await screen.findByLabelText(textos.capitulo.antes.tamanho)).toHaveValue('gigante');
  });
});
