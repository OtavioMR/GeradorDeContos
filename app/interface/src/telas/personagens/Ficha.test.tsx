import { configPadrao, type Personagem } from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ID_DA_HISTORIA,
  ID_DO_PERSONAGEM,
  ID_DO_TRABALHO,
  copia,
  historia,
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

const t = textos.personagens.ficha;
const CAMINHO = `/personagens/${ID_DO_PERSONAGEM}`;
const CAMINHO_DA_COPIA = `/historia/${ID_DA_HISTORIA}/elenco/${ID_DO_PERSONAGEM}`;

const pedidosDe = (pedidos: PedidoFeito[], metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url === url);

const caio = personagem({
  id: 'p0000002',
  campos: { nome: { valor: 'Caio Mendes', origem: 'eu' } },
});

const servidor = (principal: Personagem = personagem(), extras: RespostasDeTeste = {}) =>
  simularServidor(configPadrao(), {
    [`GET /api/personagens/${ID_DO_PERSONAGEM}`]: principal,
    'GET /api/personagens': [personagem(), caio],
    'GET /api/historias': [historia(), historia({ id: 'h0000002', titulo: 'A ponte' })],
    [`GET /api/historias/${ID_DA_HISTORIA}`]: historia(),
    [`GET /api/historias/${ID_DA_HISTORIA}/elenco/${ID_DO_PERSONAGEM}`]: copia(),
    [`PATCH /api/personagens/${ID_DO_PERSONAGEM}`]: personagem(),
    [`PATCH /api/historias/${ID_DA_HISTORIA}/elenco/${ID_DO_PERSONAGEM}`]: copia(),
    ...extras,
  });

describe('Ficha do personagem (galeria)', () => {
  it('mostra o nome no título, o índice das partes e as partes na ordem', async () => {
    servidor(personagem({ campos: { nome: { valor: 'Isadora Lins', origem: 'eu' } } }));
    renderizarApp(CAMINHO);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Isadora Lins' }),
    ).toBeInTheDocument();
    const indice = screen.getByRole('navigation', { name: t.indice });
    expect(
      within(indice)
        .getAllByRole('link')
        .map((link) => link.textContent?.split('.')[0]),
    ).toEqual([
      'Básico',
      'Aparência',
      'Personalidade',
      'Voz',
      'Interior',
      'Gostos e rotina',
      'Afeto',
      'Relações',
    ]);
    expect(screen.queryByRole('heading', { name: t.nestaHistoria })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('Isadora Lins');
    expect(screen.getByText('Eu defini')).toBeInTheDocument();
  });

  it('sem nome, o título é "Sem nome"', async () => {
    servidor();
    renderizarApp(CAMINHO);
    expect(
      await screen.findByRole('heading', { level: 1, name: textos.personagens.semNome }),
    ).toBeInTheDocument();
  });

  it('salva sozinho depois de parar de digitar, e mostra "Salvo"', async () => {
    const { pedidos } = servidor();
    renderizarApp(CAMINHO);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nome' }), 'Isadora');
    const url = `/api/personagens/${ID_DO_PERSONAGEM}`;
    expect(pedidosDe(pedidos, 'PATCH', url)).toHaveLength(0);
    await waitFor(() => expect(pedidosDe(pedidos, 'PATCH', url)).toHaveLength(1), {
      timeout: 3000,
    });
    expect(pedidosDe(pedidos, 'PATCH', url)[0]?.corpo).toEqual({
      campos: { nome: { valor: 'Isadora', origem: 'eu' } },
    });
    expect(await screen.findByText(textos.salvamento.salvo)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Isadora' })).toBeInTheDocument();
  });

  it('ao sair do campo, salva na hora', async () => {
    const { pedidos } = servidor();
    renderizarApp(CAMINHO);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nome' }), 'Isa');
    await userEvent.tab();
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/personagens/${ID_DO_PERSONAGEM}`)).toHaveLength(1),
    );
  });

  it('a faixa conta os campos da IA; "Marcar tudo como revisado" vira "Eu defini"', async () => {
    const { pedidos } = servidor(
      personagem({
        campos: {
          nome: { valor: 'Isadora', origem: 'ia' },
          medos: { valor: 'Ficar sozinha', origem: 'ia', justificativa: 'Apego.' },
          idade: { valor: '27', origem: 'eu' },
        },
      }),
    );
    renderizarApp(CAMINHO);
    expect(await screen.findByText(t.iaPreencheu(2))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.marcarTudo }));
    expect(screen.queryByText(t.iaPreencheu(2))).not.toBeInTheDocument();
    expect(screen.queryByText('A IA decidiu')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/personagens/${ID_DO_PERSONAGEM}`)).toHaveLength(1),
    );
    expect(pedidosDe(pedidos, 'PATCH', `/api/personagens/${ID_DO_PERSONAGEM}`)[0]?.corpo).toEqual({
      campos: {
        nome: { valor: 'Isadora', origem: 'eu' },
        medos: { valor: 'Ficar sozinha', origem: 'eu' },
      },
    });
  });

  it('Sugerir leva o id do personagem e o campo; "Usar esta" grava como "Eu defini"', async () => {
    const { pedidos } = servidor(personagem(), {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: retratoDoTrabalho('concluido', {
        opcoes: [
          { valor: 'Rival', motivo: 'Cria atrito.' },
          { valor: 'Amigo', motivo: 'Dá apoio.' },
          { valor: 'Família', motivo: 'Tem passado.' },
        ],
      }),
    });
    renderizarApp(CAMINHO);
    const campo = (await screen.findByRole('heading', { name: 'Papel na história' })).closest(
      'section',
    ) as HTMLElement;
    await userEvent.click(within(campo).getByRole('button', { name: /^Sugerir/ }));
    expect(pedidosDe(pedidos, 'POST', '/api/tarefas')[0]?.corpo).toEqual({
      tarefa: 'sugerir_opcoes',
      parametros: { personagemId: ID_DO_PERSONAGEM, campo: 'papel', evitar: [] },
    });
    await userEvent.click(
      await within(campo).findByRole('button', { name: /^Usar esta\s*: Amigo/ }),
    );
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/personagens/${ID_DO_PERSONAGEM}`)).toHaveLength(1),
    );
    expect(pedidosDe(pedidos, 'PATCH', `/api/personagens/${ID_DO_PERSONAGEM}`)[0]?.corpo).toEqual({
      campos: { papel: { valor: 'Amigo', origem: 'eu' } },
    });
  });

  it('personagem "inspirado em mim" fica sem Sugerir e sem Decide por mim', async () => {
    servidor(personagem({ inspiradoEmMim: true }));
    renderizarApp(CAMINHO);
    await screen.findByRole('textbox', { name: 'Nome' });
    expect(screen.getByRole('switch', { name: t.inspirado })).toBeChecked();
    expect(screen.queryByRole('button', { name: /Sugerir/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Decide por mim/ })).not.toBeInTheDocument();
  });

  it('ligar "Inspirado em mim" grava na hora e esconde as ações de IA', async () => {
    const { pedidos } = servidor();
    renderizarApp(CAMINHO);
    await screen.findByRole('textbox', { name: 'Nome' });
    expect(screen.getAllByRole('button', { name: /^Sugerir/ }).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('switch', { name: t.inspirado }));
    expect(screen.queryByRole('button', { name: /^Sugerir/ })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', `/api/personagens/${ID_DO_PERSONAGEM}`)[0]?.corpo).toEqual(
        {
          inspiradoEmMim: true,
        },
      ),
    );
  });

  it('relações: o nome de alguém da galeria guarda o personagemId', async () => {
    const { pedidos } = servidor();
    renderizarApp(CAMINHO);
    await userEvent.click(await screen.findByRole('button', { name: t.adicionarRelacao }));
    const linha = screen.getByRole('group', { name: t.relacao(1) });
    const nome = within(linha).getByRole('combobox', { name: new RegExp(t.nomeDaRelacao) });
    // A lista de sugestões vem dos outros personagens da galeria
    const lista = document.getElementById(nome.getAttribute('list') ?? '');
    expect([...(lista?.querySelectorAll('option') ?? [])].map((o) => o.value)).toEqual([
      'Caio Mendes',
    ]);
    await userEvent.type(nome, 'Caio Mendes');
    await userEvent.selectOptions(within(linha).getByLabelText(t.tipoDaRelacao), 'Amizade');
    await userEvent.type(
      within(linha).getByRole('textbox', { name: t.fraseDaRelacao }),
      'Se falam pouco.',
    );
    await userEvent.tab();

    const url = `/api/personagens/${ID_DO_PERSONAGEM}`;
    await waitFor(() => {
      const ultimo = pedidosDe(pedidos, 'PATCH', url).at(-1)?.corpo as { relacoes?: unknown[] };
      expect(ultimo.relacoes).toEqual([
        expect.objectContaining({
          nome: 'Caio Mendes',
          personagemId: 'p0000002',
          tipo: 'Amizade',
          frase: 'Se falam pouco.',
        }),
      ]);
    });

    // Tirar a relação grava a lista vazia
    await userEvent.click(screen.getByRole('button', { name: /^Tirar/ }));
    expect(screen.queryByRole('group', { name: t.relacao(1) })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'PATCH', url).at(-1)?.corpo).toEqual({ relacoes: [] }),
    );
  }, 15_000);

  it('um nome escrito à mão fica sem personagemId', async () => {
    const { pedidos } = servidor();
    renderizarApp(CAMINHO);
    await userEvent.click(await screen.findByRole('button', { name: t.adicionarRelacao }));
    const linha = screen.getByRole('group', { name: t.relacao(1) });
    await userEvent.type(
      within(linha).getByRole('combobox', { name: new RegExp(t.nomeDaRelacao) }),
      'A vizinha',
    );
    await userEvent.tab();
    await waitFor(() => {
      const ultimo = pedidosDe(pedidos, 'PATCH', `/api/personagens/${ID_DO_PERSONAGEM}`).at(-1)
        ?.corpo as { relacoes?: Record<string, unknown>[] };
      expect(ultimo.relacoes?.[0]).toMatchObject({ nome: 'A vizinha' });
      expect(ultimo.relacoes?.[0]).not.toHaveProperty('personagemId');
    });
  });

  it('"Usar numa história" lista as histórias, marca a que já tem a cópia e avisa ao copiar', async () => {
    const { pedidos } = servidor(personagem(), {
      'GET /api/personagens/p0000001': personagem({
        historias: [{ id: ID_DA_HISTORIA, titulo: 'O farol', cor: 'marinho' }],
      }),
      'POST /api/historias/h0000002/elenco': copia(),
    });
    renderizarApp(CAMINHO);
    await userEvent.click(await screen.findByRole('button', { name: t.usarNumaHistoria }));
    const jaTem = await screen.findByRole('menuitem', { name: /O farol/ });
    await waitFor(() => expect(jaTem).toHaveAttribute('aria-disabled', 'true'));
    expect(jaTem).toHaveTextContent(t.jaTemACopia);
    await userEvent.click(screen.getByRole('menuitem', { name: 'A ponte' }));
    expect(await screen.findByText(t.copiado('A ponte'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.abrirNaHistoria })).toBeInTheDocument();
    expect(pedidosDe(pedidos, 'POST', '/api/historias/h0000002/elenco')[0]?.corpo).toEqual({
      personagemId: ID_DO_PERSONAGEM,
    });
  });

  it('"Mover para a lixeira" volta para a galeria, com Desfazer que restaura', async () => {
    const { pedidos } = servidor(personagem({ campos: { nome: { valor: 'Isa', origem: 'eu' } } }), {
      [`DELETE /api/personagens/${ID_DO_PERSONAGEM}`]: { id: 'na-lixeira' },
      'POST /api/lixeira/na-lixeira/restaurar': {},
    });
    const { roteador } = renderizarApp(CAMINHO);
    await userEvent.click(await screen.findByRole('button', { name: t.menu('Isa') }));
    await userEvent.click(screen.getByRole('menuitem', { name: t.paraALixeira }));
    expect(await screen.findByText(t.movido)).toBeInTheDocument();
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/personagens'));
    await userEvent.click(screen.getByRole('button', { name: t.desfazer }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', '/api/lixeira/na-lixeira/restaurar')).toHaveLength(1),
    );
  });
});

describe('Ficha da cópia numa história', () => {
  it('mostra a faixa da cópia e a parte "Nesta história", e grava nela', async () => {
    const { pedidos } = servidor();
    renderizarApp(CAMINHO_DA_COPIA);
    expect(await screen.findByText(t.copiaDe('O farol'))).toBeInTheDocument();
    expect(screen.getByText(t.copiaExplicacao)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: t.abrirHistoria('O farol') })).toHaveAttribute(
      'href',
      `/historia/${ID_DA_HISTORIA}`,
    );
    expect(screen.getByRole('heading', { name: t.nestaHistoria })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.usarNumaHistoria })).not.toBeInTheDocument();

    await userEvent.type(
      screen.getByRole('textbox', { name: t.nesta.estadoEmocional }),
      'Desconfiada',
    );
    await userEvent.tab();
    const url = `/api/historias/${ID_DA_HISTORIA}/elenco/${ID_DO_PERSONAGEM}`;
    await waitFor(() => expect(pedidosDe(pedidos, 'PATCH', url)).toHaveLength(1));
    expect(pedidosDe(pedidos, 'PATCH', url)[0]?.corpo).toMatchObject({
      nestaHistoria: { estadoEmocional: 'Desconfiada', oQueSabe: '' },
    });
    expect(pedidosDe(pedidos, 'PATCH', `/api/personagens/${ID_DO_PERSONAGEM}`)).toHaveLength(0);
  });

  it('os botões de IA levam o id da história', async () => {
    const { pedidos } = servidor(personagem(), {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: retratoDoTrabalho('concluido', {
        decisoes: { papel: { valor: 'Rival', justificativa: 'Cria atrito.' } },
      }),
    });
    renderizarApp(CAMINHO_DA_COPIA);
    const campo = (await screen.findByRole('heading', { name: 'Papel na história' })).closest(
      'section',
    ) as HTMLElement;
    await userEvent.click(within(campo).getByRole('button', { name: /^Decide por mim/ }));
    expect(await within(campo).findByText('A IA decidiu')).toBeInTheDocument();
    expect(within(campo).getByText('Motivo: Cria atrito.')).toBeInTheDocument();
    expect(pedidosDe(pedidos, 'POST', '/api/tarefas')[0]?.corpo).toEqual({
      tarefa: 'decidir_por_mim',
      historiaId: ID_DA_HISTORIA,
      parametros: { personagemId: ID_DO_PERSONAGEM, campos: ['papel'] },
    });
  });

  it('"Tirar da história" volta para a visão geral, com Desfazer', async () => {
    const { pedidos } = servidor(personagem(), {
      [`DELETE /api/historias/${ID_DA_HISTORIA}/elenco/${ID_DO_PERSONAGEM}`]: { id: 'na-lixeira' },
      'POST /api/lixeira/na-lixeira/restaurar': {},
      [`GET /api/historias/${ID_DA_HISTORIA}/elenco`]: [],
    });
    const { roteador } = renderizarApp(CAMINHO_DA_COPIA);
    await userEvent.click(
      await screen.findByRole('button', { name: t.menu(textos.personagens.semNome) }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: t.tirarDaHistoria }));
    expect(await screen.findByText(t.tiradoDaHistoria)).toBeInTheDocument();
    await waitFor(() =>
      expect(roteador.state.location.pathname).toBe(`/historia/${ID_DA_HISTORIA}`),
    );
    await userEvent.click(screen.getByRole('button', { name: t.desfazer }));
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', '/api/lixeira/na-lixeira/restaurar')).toHaveLength(1),
    );
  });
});

describe('Elenco na visão geral da história', () => {
  it('mostra as cópias, e o botão traz personagens da galeria que ainda não estão nela', async () => {
    const { pedidos } = servidor(personagem(), {
      [`GET /api/historias/${ID_DA_HISTORIA}`]: historia({ elenco: [ID_DO_PERSONAGEM] }),
      [`GET /api/historias/${ID_DA_HISTORIA}/elenco`]: [
        copia({
          campos: {
            nome: { valor: 'Isadora Lins', origem: 'eu' },
            papel: { valor: 'Protagonista', origem: 'eu' },
          },
        }),
      ],
      [`POST /api/historias/${ID_DA_HISTORIA}/elenco`]: copia({ id: 'p0000002' }),
    });
    renderizarApp(`/historia/${ID_DA_HISTORIA}`);
    const link = await screen.findByRole('link', {
      name: textos.historia.abrirFicha('Isadora Lins'),
    });
    expect(link).toHaveAttribute('href', CAMINHO_DA_COPIA);
    expect(screen.getByText('Protagonista')).toBeInTheDocument();

    await userEvent.click(
      await screen.findByRole('button', { name: textos.historia.adicionarDaGaleria }),
    );
    const itens = screen.getAllByRole('menuitem');
    expect(itens.map((item) => item.textContent)).toEqual(['Caio Mendes']);
    await userEvent.click(itens[0] as HTMLElement);
    await waitFor(() =>
      expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID_DA_HISTORIA}/elenco`)).toHaveLength(1),
    );
    expect(pedidosDe(pedidos, 'POST', `/api/historias/${ID_DA_HISTORIA}/elenco`)[0]?.corpo).toEqual(
      {
        personagemId: 'p0000002',
      },
    );
  });

  it('sem elenco e sem personagens na galeria: frase vazia e link "Criar na galeria"', async () => {
    servidor(personagem(), {
      'GET /api/personagens': [],
      [`GET /api/historias/${ID_DA_HISTORIA}/elenco`]: [],
    });
    renderizarApp(`/historia/${ID_DA_HISTORIA}`);
    expect(await screen.findByText(textos.historia.elencoVazio)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: textos.historia.criarNaGaleria })).toHaveAttribute(
      'href',
      '/personagens?novo=1',
    );
  });
});

describe('Busca rápida e menu', () => {
  it('o menu tem Personagens e a busca acha personagens e a ação "Novo personagem"', async () => {
    servidor();
    const { roteador } = renderizarApp('/');
    expect(
      within(screen.getByRole('navigation', { name: 'Menu principal' })).getByRole('link', {
        name: 'Personagens',
      }),
    ).toHaveAttribute('href', '/personagens');
    await userEvent.keyboard('{Control>}k{/Control}');
    const campo = within(
      await screen.findByRole('dialog', { name: textos.busca.titulo }),
    ).getByRole('combobox');
    await userEvent.type(campo, 'caio');
    await userEvent.click(
      await screen.findByRole('option', { name: textos.busca.personagem('Caio Mendes') }),
    );
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/personagens/p0000002'));

    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(
      within(await screen.findByRole('dialog', { name: textos.busca.titulo })).getByRole(
        'combobox',
      ),
      'novo pers',
    );
    await userEvent.click(
      await screen.findByRole('option', { name: textos.busca.acoes.novoPersonagem }),
    );
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/personagens'));
    expect(
      await screen.findByRole('dialog', { name: textos.personagens.criar.titulo }),
    ).toBeInTheDocument();
  });
});

describe('Voz: resumo, exemplos de fala e Testar a voz', () => {
  const FALAS = {
    irritado: '— Some daqui.',
    carinho: '— Vem cá, fica mais um pouco.',
    ciume: '— Quem era ela, hein?',
  };
  const url = `/api/personagens/${ID_DO_PERSONAGEM}`;
  const ultimoPatch = (pedidos: PedidoFeito[]) => pedidosDe(pedidos, 'PATCH', url).at(-1)?.corpo;

  /** As duas tarefas respondem pelo mesmo trabalho: o que sai depende da última tarefa pedida. */
  const comTarefas = (principal: Personagem = personagem()) => {
    const feito: { pedidos: PedidoFeito[] } = { pedidos: [] };
    const resposta = servidor(principal, {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: () => {
        const tarefa = (
          pedidosDe(feito.pedidos, 'POST', '/api/tarefas').at(-1)?.corpo as { tarefa: string }
        ).tarefa;
        return retratoDoTrabalho(
          'concluido',
          tarefa === 'testar_voz' ? FALAS : { resumo: 'Bibliotecária irônica.' },
        );
      },
    });
    feito.pedidos = resposta.pedidos;
    return resposta;
  };

  it('Testar a voz mostra as três falas, cada uma com a sua situação', async () => {
    const { pedidos } = comTarefas();
    renderizarApp(CAMINHO);
    await userEvent.click(await screen.findByRole('button', { name: t.testarAVoz }));
    const painel = await screen.findByRole('region', { name: t.testarAVoz });
    expect(await within(painel).findByText(FALAS.irritado)).toBeInTheDocument();
    expect(within(painel).getByText(FALAS.carinho)).toBeInTheDocument();
    expect(within(painel).getByText(FALAS.ciume)).toBeInTheDocument();
    expect(within(painel).getByText('Irritado')).toBeInTheDocument();
    expect(within(painel).getByText('Com carinho')).toBeInTheDocument();
    expect(within(painel).getByText('Com ciúme')).toBeInTheDocument();
    expect(pedidosDe(pedidos, 'POST', '/api/tarefas')[0]?.corpo).toEqual({
      tarefa: 'testar_voz',
      parametros: { personagemId: ID_DO_PERSONAGEM, evitar: [] },
    });
    await waitFor(() => expect(painel).toHaveAttribute('aria-busy', 'false'));
    expect(within(painel).getByRole('heading', { name: t.testarAVoz })).toHaveFocus();

    // Testar de novo manda as falas já vistas em "evitar"
    await userEvent.click(within(painel).getByRole('button', { name: t.testarDeNovo }));
    await waitFor(() => expect(pedidosDe(pedidos, 'POST', '/api/tarefas')).toHaveLength(2));
    expect(pedidosDe(pedidos, 'POST', '/api/tarefas')[1]?.corpo).toEqual({
      tarefa: 'testar_voz',
      parametros: {
        personagemId: ID_DO_PERSONAGEM,
        evitar: [FALAS.irritado, FALAS.carinho, FALAS.ciume],
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: t.fecharTeste }));
    expect(screen.queryByRole('region', { name: t.testarAVoz })).not.toBeInTheDocument();
  });

  it('Guardar como exemplo de fala grava o exemplo e vira "Guardado"', async () => {
    const { pedidos } = comTarefas();
    renderizarApp(CAMINHO);
    await userEvent.click(await screen.findByRole('button', { name: t.testarAVoz }));
    await userEvent.click(
      await screen.findByRole('button', { name: t.guardarFala('Com carinho') }),
    );
    await waitFor(() => expect(ultimoPatch(pedidos)).toBeDefined());
    const corpo = ultimoPatch(pedidos) as { exemplosDeFala: Record<string, string>[] };
    expect(corpo.exemplosDeFala).toEqual([
      {
        id: expect.stringMatching(/^[a-z0-9]{8}$/) as string,
        situacao: 'Com carinho',
        texto: FALAS.carinho,
      },
    ]);
    expect(await screen.findByRole('button', { name: t.guardado })).toBeDisabled();
    // O exemplo aparece na lista editável
    const grupo = screen.getByRole('group', { name: t.exemplo(1) });
    expect(within(grupo).getByRole('textbox', { name: t.textoDoExemplo })).toHaveValue(
      FALAS.carinho,
    );
  });

  it('Escrever um exemplo acrescenta uma linha vazia; Tirar apaga e para em 8', async () => {
    const { pedidos } = comTarefas();
    renderizarApp(CAMINHO);
    const escrever = await screen.findByRole('button', { name: t.escreverExemplo });
    await userEvent.click(escrever);
    const grupo = screen.getByRole('group', { name: t.exemplo(1) });
    await userEvent.type(
      within(grupo).getByRole('textbox', { name: t.situacaoDoExemplo }),
      'Bravo',
    );
    await userEvent.type(within(grupo).getByRole('textbox', { name: t.textoDoExemplo }), 'Chega.');
    await userEvent.tab();
    await waitFor(() =>
      expect((ultimoPatch(pedidos) as { exemplosDeFala: unknown[] }).exemplosDeFala).toEqual([
        expect.objectContaining({ situacao: 'Bravo', texto: 'Chega.' }) as unknown,
      ]),
    );
    await userEvent.click(screen.getByRole('button', { name: t.tirarExemplo(1) }));
    expect(screen.queryByRole('group', { name: t.exemplo(1) })).not.toBeInTheDocument();
    await waitFor(() => expect(ultimoPatch(pedidos)).toEqual({ exemplosDeFala: [] }));

    for (let i = 0; i < 8; i += 1) await userEvent.click(escrever);
    expect(escrever).toBeDisabled();
    expect(screen.getByText(t.fichaCheiaDeExemplos(8))).toBeInTheDocument();
  });

  it('Resumir com a IA grava o resumo; o campo salva sozinho', async () => {
    const { pedidos } = comTarefas();
    renderizarApp(CAMINHO);
    await userEvent.click(await screen.findByRole('button', { name: t.resumirComIa }));
    expect(pedidosDe(pedidos, 'POST', '/api/tarefas')[0]?.corpo).toEqual({
      tarefa: 'resumir_personagem',
      parametros: { personagemId: ID_DO_PERSONAGEM },
    });
    const campo = screen.getByRole('textbox', { name: t.resumo });
    await waitFor(() => expect(campo).toHaveValue('Bibliotecária irônica.'));
    await waitFor(() => expect(ultimoPatch(pedidos)).toEqual({ resumo: 'Bibliotecária irônica.' }));

    await userEvent.clear(campo);
    await userEvent.type(campo, 'Outro');
    await userEvent.tab();
    await waitFor(() => expect(ultimoPatch(pedidos)).toEqual({ resumo: 'Outro' }));
  });

  it('inspirado em mim: sem Testar a voz nem Resumir com a IA, mas os exemplos continuam', async () => {
    comTarefas(personagem({ inspiradoEmMim: true }));
    renderizarApp(CAMINHO);
    await screen.findByRole('textbox', { name: t.resumo });
    expect(screen.queryByRole('button', { name: t.testarAVoz })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.resumirComIa })).not.toBeInTheDocument();
    expect(screen.getByText(t.testarAVozInspirado)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.escreverExemplo })).toBeEnabled();
  });

  it('erro da IA aparece no painel, com botão para tentar de novo', async () => {
    servidor(personagem(), {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: {
        ...retratoDoTrabalho('rodando'),
        trabalho: {
          ...retratoDoTrabalho('rodando').trabalho,
          estado: 'falhou',
          erro: { codigo: 'COTA_ESGOTADA', mensagem: 'x' },
        },
      },
    });
    renderizarApp(CAMINHO);
    await userEvent.click(await screen.findByRole('button', { name: t.testarAVoz }));
    const painel = await screen.findByRole('region', { name: t.testarAVoz });
    expect(await within(painel).findByRole('alert')).toBeInTheDocument();
    expect(within(painel).getByRole('button', { name: t.tentarDeNovo })).toBeEnabled();
  });
});
