import { camposDoConto, configPadrao, type Escolha, type Historia } from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { copia, personagem, retratoDoTrabalho } from '../../testes/personagens.ts';
import {
  prepararPagina,
  renderizarApp,
  simularServidor,
  type PedidoFeito,
  type RespostasDeTeste,
} from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

beforeEach(() => prepararPagina('escuro'));

const ID = 'h0000001';
const TRABALHO = 'abcd1234';
const t = textos.novoConto;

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
    premissa: { valor: 'Uma carta atrasada.', origem: 'eu' },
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

const noPasso = (passo: string, mudancas: Partial<Historia> = {}) =>
  historia({ rascunhoDoPassoAPasso: { passo, ritmo: 'completo' } as never, ...mudancas });

const pedidosDe = (pedidos: PedidoFeito[], metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url === url);

const servidor = (h: Historia, extras: RespostasDeTeste = {}) =>
  simularServidor(configPadrao(), {
    [`GET /api/historias/${ID}`]: h,
    [`PATCH /api/historias/${ID}`]: h,
    [`PATCH /api/historias/${ID}/escolhas`]: h,
    [`GET /api/historias/${ID}/elenco`]: [],
    ...extras,
  });

const passosDaBarra = async () => {
  const barra = await screen.findByRole('navigation', { name: t.passosRotulo });
  return within(barra).getAllByRole('listitem');
};

describe('Novo conto › ritmo', () => {
  it('um rascunho antigo, sem ritmo, abre no Completo (10 passos), mesmo com o passo com nome antigo', async () => {
    servidor(historia({ rascunhoDoPassoAPasso: { passo: 'escolhas' } as never }));
    renderizarApp(`/nova/conto/${ID}`);
    const itens = await passosDaBarra();
    expect(itens).toHaveLength(10);
    expect(itens.map((item) => item.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining('Tom'), expect.stringContaining('Final')]),
    );
    expect(
      await screen.findByRole('heading', { level: 2, name: t.rodadas.conceito.titulo }),
    ).toBeVisible();
  });

  it('escolher Rápido mostra 4 passos, liga "A IA cria" e grava o ritmo', async () => {
    const { pedidos } = servidor(historia());
    renderizarApp(`/nova/conto/${ID}`);
    expect(await passosDaBarra()).toHaveLength(10);
    expect(
      screen.getByRole('radio', { name: new RegExp(t.premissa.ritmo.completo.nome) }),
    ).toBeChecked();

    await userEvent.click(
      screen.getByRole('radio', { name: new RegExp(t.premissa.ritmo.rapido.nome) }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('navigation', { name: t.passosRotulo }).querySelectorAll('li'),
      ).toHaveLength(4),
    );
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}`).at(-1)?.corpo).toMatchObject({
        rascunhoDoPassoAPasso: { passo: 'premissa', iaCriaPersonagens: true, ritmo: 'rapido' },
      }),
    );
    // O botão de seguir leva ao próximo passo do ritmo: Tamanho e IA
    await userEvent.click(screen.getByRole('button', { name: t.passos.tamanho }));
    expect(await screen.findByRole('group', { name: t.tamanho.grupo })).toBeVisible();
  });
});

describe('Novo conto › rodadas', () => {
  it('a escala do Tom grava "Eu defini" com o texto do ponto', async () => {
    const { pedidos } = servidor(noPasso('tom'));
    renderizarApp(`/nova/conto/${ID}`);
    const grupo = await screen.findByRole('radiogroup', { name: 'Romance' });
    await userEvent.click(within(grupo).getByRole('radio', { name: 'Muito' }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}/escolhas`).at(-1)?.corpo).toEqual({
        tom_romance: { valor: 'Muito', origem: 'eu' },
      }),
    );
    expect(within(grupo).getByRole('radio', { name: 'Muito' })).toBeChecked();
    // O painel "Até agora" lista as perguntas de todas as rodadas
    const painel = screen.getByRole('complementary');
    expect(within(painel).getByText('Atmosfera')).toBeInTheDocument();
    expect(within(painel).getByText('Brigas')).toBeInTheDocument();
    expect(within(painel).getByText('Intensidade emocional')).toBeInTheDocument();
  });
});

describe('Novo conto › acontecimentos', () => {
  it('adicionar um acontecimento, escrever e escolher o momento grava a lista inteira', async () => {
    const { pedidos } = servidor(noPasso('acontecimentos'));
    renderizarApp(`/nova/conto/${ID}`);
    expect(await screen.findByText(t.acontecimentos.vazio)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.acontecimentos.adicionar }));
    await userEvent.type(
      await screen.findByRole('textbox', { name: t.acontecimentos.descricao(1) }),
      'Um acidente de moto',
    );
    await userEvent.click(screen.getByRole('button', { name: t.acontecimentos.momentos.fim }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}`).at(-1)?.corpo).toMatchObject({
        acontecimentos: [{ descricao: 'Um acidente de moto', momento: 'fim', origem: 'eu' }],
      }),
    );
  });

  it('sugerir mostra 3 com o motivo; Aceitar vira acontecimento, Descartar some e "outros" evita as vistas', async () => {
    const sugeridos = {
      acontecimentos: [
        { descricao: 'Uma crise de abandono', momento: 'meio', motivo: 'Ela teme ser deixada.' },
        { descricao: 'Um reencontro na chuva', momento: 'fim', motivo: 'Fecha o ciclo.' },
        { descricao: 'Uma briga no corredor', momento: 'comeco', motivo: 'Mostra o atrito.' },
      ],
    };
    const { pedidos } = servidor(noPasso('acontecimentos'), {
      'POST /api/tarefas': { trabalhoId: TRABALHO },
      [`GET /api/trabalhos/${TRABALHO}`]: retratoDoTrabalho('concluido', sugeridos),
    });
    renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('button', { name: t.acontecimentos.sugerir }));
    expect(await screen.findByText('Uma crise de abandono')).toBeInTheDocument();
    expect(screen.getByText(t.acontecimentos.motivo('Fecha o ciclo.'))).toBeInTheDocument();
    const primeiro = pedidosDe(pedidos, 'POST', '/api/tarefas')[0]?.corpo;
    expect(primeiro).toMatchObject({
      tarefa: 'sugerir_acontecimentos',
      historiaId: ID,
      parametros: { evitar: [] },
    });

    await userEvent.click(screen.getByRole('button', { name: /^Aceitar.*Uma crise de abandono/ }));
    await userEvent.click(
      screen.getByRole('button', { name: /^Descartar.*Um reencontro na chuva/ }),
    );
    expect(screen.queryByText('Um reencontro na chuva')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}`).at(-1)?.corpo).toMatchObject({
        acontecimentos: [{ descricao: 'Uma crise de abandono', momento: 'meio', origem: 'eu' }],
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: t.acontecimentos.sugerirOutros }));
    await waitFor(() => expect(pedidosDe(pedidos, 'POST', '/api/tarefas')).toHaveLength(2));
    const segundo = pedidosDe(pedidos, 'POST', '/api/tarefas')[1]?.corpo as {
      parametros: { evitar: string[] };
    };
    expect(segundo.parametros.evitar).toEqual(
      expect.arrayContaining(['Uma crise de abandono', 'Um reencontro na chuva']),
    );
  });
});

describe('Novo conto › elenco', () => {
  const isadora = personagem({
    id: 'p0000001',
    campos: {
      nome: { valor: 'Isadora Lins', origem: 'eu' },
      papel: { valor: 'Protagonista', origem: 'eu' },
    },
  });
  const caio = personagem({
    id: 'p0000002',
    campos: { nome: { valor: 'Caio', origem: 'eu' } },
  });

  it('mostra o elenco da história com link para a ficha e escolhe outro da galeria', async () => {
    const dentro = copia({ id: 'p0000001', campos: isadora.campos, resumo: 'Gótica e irônica.' });
    const { pedidos } = servidor(noPasso('elenco'), {
      [`GET /api/historias/${ID}/elenco`]: [dentro],
      'GET /api/personagens': [isadora, caio],
      [`POST /api/historias/${ID}/elenco`]: copia({ id: 'p0000002', campos: caio.campos }),
    });
    renderizarApp(`/nova/conto/${ID}`);
    const link = await screen.findByRole('link', { name: t.elenco.abrirFicha('Isadora Lins') });
    expect(link).toHaveAttribute('href', `/historia/${ID}/elenco/p0000001`);
    expect(screen.getByText('Gótica e irônica.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: new RegExp(t.elenco.tirar) })).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: t.elenco.escolherDaGaleria }));
    const itens = await screen.findAllByRole('menuitem');
    // Só quem ainda não está no elenco
    expect(itens.map((item) => item.textContent)).toEqual(['Caio']);
    await userEvent.click(itens[0] as HTMLElement);
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID}/elenco`).at(-1)?.corpo).toEqual({
        personagemId: 'p0000002',
      }),
    );
  });

  it('o alternador da IA liga "iaCria" e um nome simples é guardado', async () => {
    const { pedidos } = servidor(noPasso('elenco'));
    renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('switch', { name: t.elenco.iaCria }));
    await userEvent.click(screen.getByRole('button', { name: t.elenco.adicionar }));
    await userEvent.type(await screen.findByRole('textbox', { name: /^Nome/ }), 'Isadora');
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}`).at(-1)?.corpo).toMatchObject({
        personagensSimples: [{ nome: 'Isadora', descricao: '' }],
      }),
    );
    expect(
      pedidosDe(pedidos, 'PATCH', `/api/historias/${ID}`).some(
        (pedido) =>
          (pedido.corpo as { rascunhoDoPassoAPasso?: { iaCriaPersonagens?: boolean } })
            .rascunhoDoPassoAPasso?.iaCriaPersonagens === true,
      ),
    ).toBe(true);
  });
});

describe('Novo conto › Resumo', () => {
  it('separa o que eu defini do que a IA decidiu, com acontecimentos e elenco', async () => {
    const escolhas: Record<string, Escolha> = Object.fromEntries(
      camposDoConto().map((campo): [string, Escolha] => [
        campo.id,
        campo.id === 'atmosfera'
          ? { valor: 'Tensa', origem: 'eu' }
          : campo.id === 'tom_humor'
            ? { valor: 'Pouco', origem: 'ia', justificativa: 'Combina com o drama.' }
            : { livre: true, origem: 'ia' },
      ]),
    );
    servidor(
      noPasso('resumo', {
        escolhas,
        acontecimentos: [
          { id: 'a0000001', descricao: 'Uma crise de abandono', momento: 'meio', origem: 'eu' },
        ],
        rascunhoDoPassoAPasso: { passo: 'resumo', iaCriaPersonagens: true, ritmo: 'rapido' },
      }),
      {
        [`GET /api/historias/${ID}/elenco`]: [
          copia({ id: 'p0000001', campos: { nome: { valor: 'Isadora Lins', origem: 'eu' } } }),
        ],
      },
    );
    renderizarApp(`/nova/conto/${ID}`);
    const definido = (await screen.findByRole('heading', { name: t.resumo.voceDefiniu })).closest(
      'section',
    ) as HTMLElement;
    expect(within(definido).getByText(/Uma carta atrasada/)).toBeInTheDocument();
    expect(await within(definido).findByText(/Isadora Lins/)).toBeInTheDocument();
    expect(within(definido).getByText(/Uma crise de abandono \(no meio\)/)).toBeInTheDocument();
    expect(within(definido).getByText(/Atmosfera/)).toBeInTheDocument();
    const decidido = screen
      .getByRole('heading', { name: t.resumo.aIaDecidiu })
      .closest('section') as HTMLElement;
    expect(within(decidido).getByText('Humor:')).toBeInTheDocument();
    expect(within(decidido).getByText('Combina com o drama.')).toBeInTheDocument();
    expect(screen.getByText(t.resumo.aIaCria)).toBeInTheDocument();
    expect(screen.getByText(/Fica livre para a IA:/)).toBeInTheDocument();

    // Trocar, no ritmo Rápido, passa para o Completo e leva à rodada do campo
    await userEvent.click(screen.getByRole('button', { name: /^Trocar.*Humor/ }));
    expect(
      await screen.findByRole('heading', { level: 2, name: t.rodadas.tom.titulo }),
    ).toBeVisible();
    expect(await passosDaBarra()).toHaveLength(10);
  });
});
