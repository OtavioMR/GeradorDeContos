import {
  configPadrao,
  nomeDoPersonagem,
  type Escolha,
  type PersonagemDaGaleria,
} from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ID_DO_PERSONAGEM,
  ID_DO_TRABALHO,
  fichaDaIA,
  personagem,
  retratoDoTrabalho,
} from '../../testes/personagens.ts';
import {
  prepararPagina,
  renderizarApp,
  simularServidor,
  type PedidoFeito,
  type RespostasDeTeste,
} from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

beforeEach(() => prepararPagina('escuro'));

const t = textos.personagens;

const isadora = personagem({
  id: 'p0000001',
  campos: {
    nome: { valor: 'Isadora Lins', origem: 'eu' },
    idade: { valor: '27', origem: 'eu' },
    papel: { valor: 'Protagonista', origem: 'eu' },
  },
  resumo: 'Gótica, irônica e apegada demais.',
  historias: [{ id: 'h0000001', titulo: 'O farol', cor: 'marinho' }],
});
const caio = personagem({
  id: 'p0000002',
  campos: {
    nome: { valor: 'Caio', origem: 'eu' },
    papel: { valor: 'Rival', origem: 'eu' },
    ocupacao: { valor: 'Faroleiro', origem: 'eu' },
  },
  inspiradoEmMim: true,
});

const pedidosDe = (pedidos: PedidoFeito[], metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url === url);

const servidor = (lista: PersonagemDaGaleria[], extras: RespostasDeTeste = {}) =>
  simularServidor(configPadrao(), {
    'GET /api/personagens': lista,
    [`GET /api/personagens/${ID_DO_PERSONAGEM}`]: lista[0],
    ...extras,
  });

describe('Galeria de personagens', () => {
  it('vazia: explica e oferece o Novo personagem', async () => {
    servidor([]);
    renderizarApp('/personagens');
    expect(await screen.findByText(t.vazio)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.novo })).toBeInTheDocument();
  });

  it('mostra cada ficha como um cartão, com iniciais, papel, idade, resumo e histórias', async () => {
    servidor([isadora, caio]);
    renderizarApp('/personagens');
    const link = await screen.findByRole('link', { name: 'Isadora Lins' });
    expect(link).toHaveAttribute('href', '/personagens/p0000001');
    const cartao = link.closest('li');
    expect(cartao).not.toBeNull();
    const dentro = within(cartao as HTMLElement);
    expect(dentro.getByText('IL')).toBeInTheDocument();
    expect(dentro.getByText('Protagonista, 27 anos')).toBeInTheDocument();
    expect(dentro.getByText('Gótica, irônica e apegada demais.')).toBeInTheDocument();
    expect(dentro.getByText('Aparece em: O farol')).toBeInTheDocument();
    // O selo leva a cor da primeira história
    expect(dentro.getByText('IL')).toHaveStyle({ background: 'var(--capa-marinho)' });

    // Sem resumo, entra a ocupação; "Inspirado em você" é um sinal discreto
    const outro = screen.getByRole('link', { name: 'Caio' }).closest('li') as HTMLElement;
    expect(within(outro).getByText('Faroleiro')).toBeInTheDocument();
    expect(within(outro).getByText(t.inspirado)).toBeInTheDocument();
    expect(within(outro).queryByText(/Aparece em/)).not.toBeInTheDocument();
  });

  it('filtra por papel e, sem resultado, oferece "Mostrar todos"', async () => {
    servidor([isadora, caio]);
    renderizarApp('/personagens');
    await screen.findByRole('link', { name: 'Isadora Lins' });

    await userEvent.click(screen.getByRole('button', { name: 'Rival' }));
    expect(screen.queryByRole('link', { name: 'Isadora Lins' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Caio' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Família' }));
    expect(screen.getByText(t.nadaNoFiltro('Família'))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.mostrarTodos }));
    expect(screen.getByRole('link', { name: 'Isadora Lins' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Caio' })).toBeInTheDocument();
  });

  it('o cartão abre a ficha', async () => {
    servidor([isadora]);
    const { roteador } = renderizarApp('/personagens');
    await userEvent.click(await screen.findByRole('link', { name: 'Isadora Lins' }));
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/personagens/p0000001'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Isadora Lins' }),
    ).toBeInTheDocument();
  });
});

describe('Novo personagem', () => {
  const abrir = async () => {
    renderizarApp('/personagens');
    await userEvent.click(await screen.findByRole('button', { name: t.novo }));
    return screen.findByRole('dialog', { name: t.criar.titulo });
  };

  it('"/personagens?novo=1" abre o diálogo (para a busca rápida)', async () => {
    servidor([]);
    renderizarApp('/personagens?novo=1');
    expect(await screen.findByRole('dialog', { name: t.criar.titulo })).toBeInTheDocument();
  });

  it('"Eu preencho" cria a ficha vazia e abre a ficha', async () => {
    const { pedidos } = servidor([], { 'POST /api/personagens': personagem() });
    const { roteador } = renderizarApp('/personagens');
    await userEvent.click(await screen.findByRole('button', { name: t.novo }));
    const dialogo = await screen.findByRole('dialog', { name: t.criar.titulo });
    expect(within(dialogo).getByRole('radio', { name: /Eu preencho/ })).toBeChecked();
    await userEvent.click(within(dialogo).getByRole('button', { name: t.criar.botao }));
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/personagens/p0000001'));
    expect(pedidosDe(pedidos, 'POST', '/api/personagens')[0]?.corpo).toEqual({
      jeitoDeCriar: 'eu_preencho',
      inspiradoEmMim: false,
      campos: {},
    });
    expect(pedidosDe(pedidos, 'POST', '/api/tarefas')).toHaveLength(0);
  });

  it('"Inspirado em mim" só existe em "Eu preencho" e vai no pedido', async () => {
    const { pedidos } = servidor([], { 'POST /api/personagens': personagem() });
    const dialogo = await abrir();
    expect(within(dialogo).getByText(t.criar.inspiradoDica)).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole('radio', { name: /Com ajuda da IA/ }));
    expect(within(dialogo).queryByRole('switch')).not.toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole('radio', { name: /Eu preencho/ }));
    await userEvent.click(within(dialogo).getByRole('switch', { name: t.criar.inspirado }));
    await userEvent.click(within(dialogo).getByRole('button', { name: t.criar.botao }));
    await waitFor(() => expect(pedidosDe(pedidos, 'POST', '/api/personagens')).toHaveLength(1));
    expect(pedidosDe(pedidos, 'POST', '/api/personagens')[0]?.corpo).toMatchObject({
      inspiradoEmMim: true,
    });
  });

  it('"Com ajuda da IA" manda a ideia, espera a IA e só então grava a ficha', async () => {
    const { pedidos } = servidor([], {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: retratoDoTrabalho('concluido', {
        ficha: fichaDaIA({ nome: 'Isadora Lins', tracos: ['Irônico', 'Leal'] }),
        resumo: 'Bibliotecária irônica e apegada.',
      }),
      'POST /api/personagens': personagem(),
    });
    const dialogo = await abrir();
    await userEvent.click(within(dialogo).getByRole('radio', { name: /Com ajuda da IA/ }));
    const criar = within(dialogo).getByRole('button', { name: t.criar.botao });
    expect(criar).toBeDisabled();
    await userEvent.type(
      within(dialogo).getByRole('textbox', { name: t.criar.ideia }),
      'gótica, nordestina e irônica',
    );
    await userEvent.click(criar);

    await waitFor(() => expect(pedidosDe(pedidos, 'POST', '/api/personagens')).toHaveLength(1));
    expect(pedidosDe(pedidos, 'POST', '/api/tarefas')[0]?.corpo).toEqual({
      tarefa: 'criar_personagem',
      parametros: { ideia: 'gótica, nordestina e irônica' },
    });
    const corpo = pedidosDe(pedidos, 'POST', '/api/personagens')[0]?.corpo as {
      jeitoDeCriar: string;
      ideia: string;
      campos: Record<string, Escolha>;
      resumo?: string;
    };
    expect(corpo.jeitoDeCriar).toBe('com_ajuda');
    expect(corpo.ideia).toBe('gótica, nordestina e irônica');
    expect(corpo.resumo).toBe('Bibliotecária irônica e apegada.');
    expect(corpo.campos.nome).toEqual({ valor: 'Isadora Lins', origem: 'ia' });
    expect(corpo.campos.tracos).toEqual({ valor: 'Irônico, Leal', origem: 'ia' });
    expect(nomeDoPersonagem({ campos: corpo.campos })).toBe('Isadora Lins');
  });

  it('"A IA cria" manda o papel escolhido', async () => {
    const { pedidos } = servidor([], {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: retratoDoTrabalho('concluido', {
        ficha: fichaDaIA(),
        resumo: 'Uma rival calada.',
      }),
      'POST /api/personagens': personagem(),
    });
    const dialogo = await abrir();
    await userEvent.click(within(dialogo).getByRole('radio', { name: /A IA cria/ }));
    await userEvent.selectOptions(within(dialogo).getByLabelText(t.criar.papel), 'Rival');
    await userEvent.click(within(dialogo).getByRole('button', { name: t.criar.botao }));
    await waitFor(() => expect(pedidosDe(pedidos, 'POST', '/api/personagens')).toHaveLength(1));
    expect(pedidosDe(pedidos, 'POST', '/api/tarefas')[0]?.corpo).toEqual({
      tarefa: 'criar_personagem',
      parametros: { papel: 'Rival' },
    });
    expect(pedidosDe(pedidos, 'POST', '/api/personagens')[0]?.corpo).toMatchObject({
      jeitoDeCriar: 'ia_cria',
    });
  });

  it('cancelar a IA não grava ficha nenhuma', async () => {
    const { pedidos } = servidor([], {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: retratoDoTrabalho('rodando'),
      [`POST /api/trabalhos/${ID_DO_TRABALHO}/cancelar`]: {},
    });
    const dialogo = await abrir();
    await userEvent.click(within(dialogo).getByRole('radio', { name: /A IA cria/ }));
    await userEvent.click(within(dialogo).getByRole('button', { name: t.criar.botao }));
    expect(await within(dialogo).findByText(t.criar.criando)).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole('button', { name: t.criar.cancelar }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/trabalhos/${ID_DO_TRABALHO}/cancelar`)).toHaveLength(
        1,
      ),
    );
    expect(within(dialogo).queryByText(t.criar.criando)).not.toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: t.criar.botao })).toBeEnabled();
    expect(pedidosDe(pedidos, 'POST', '/api/personagens')).toHaveLength(0);
  });
});
