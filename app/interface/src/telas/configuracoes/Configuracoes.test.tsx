import { configPadrao } from '@gc/compartilhado';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { prepararPagina, renderizarApp, simularServidor } from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

beforeEach(() => prepararPagina('escuro'));

const agora = '2026-12-15T10:00:00Z';
const estadoDasIAs = {
  programas: [
    {
      provedor: 'claude',
      encontrado: true,
      versao: '2.1.346',
      login: 'desconhecido',
      usaPlano: 'desconhecido',
      verificadoEm: agora,
    },
    {
      provedor: 'agy',
      encontrado: true,
      versao: '1.5.30',
      login: 'ok',
      usaPlano: 'sim',
      verificadoEm: agora,
    },
  ],
  cotas: [
    {
      provedor: 'claude',
      janelas: [
        { nome: 'cinco_horas', usado: 0.3, renovaEm: '2026-12-15T21:40:00Z' },
        { nome: 'semana', usado: 0.92 },
      ],
      atualizadaEm: agora,
    },
  ],
  modelosDisponiveis: [
    'claude-sonnet',
    'claude-haiku',
    'claude-opus',
    'agy-claude-sonnet',
    'agy-gemini-carbon',
  ],
  modelosDoAgy: [],
};

describe('Configurações › IAs', () => {
  it('/configuracoes abre direto em Aparência, e a aba IAs fica a um clique', async () => {
    simularServidor(configPadrao(), { '/api/ia': estadoDasIAs });
    renderizarApp('/configuracoes');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('group', { name: textos.aparencia.tema })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aparência' })).toHaveAttribute('aria-current', 'page');

    await userEvent.click(screen.getByRole('link', { name: 'IAs' }));
    expect(
      await screen.findByRole('heading', { level: 2, name: textos.configuracoes.ias.programas }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'IAs' })).toHaveAttribute('aria-current', 'page');
  });

  it('uma aba que não existe mostra a tela de "não encontrada"', () => {
    simularServidor(configPadrao());
    renderizarApp('/configuracoes/inventada');
    expect(
      screen.getByRole('heading', { level: 1, name: textos.naoEncontrada.titulo }),
    ).toBeInTheDocument();
  });

  it('mostra cada programa: encontrado, versão, login e se usa o plano', async () => {
    simularServidor(configPadrao(), { '/api/ia': estadoDasIAs });
    renderizarApp('/configuracoes/ias');
    const claude = await screen.findByRole('region', { name: 'Claude (plano Pro)' });
    expect(within(claude).getByText(/Encontrado, versão 2\.1\.346/)).toBeInTheDocument();
    expect(
      within(claude).getByText(textos.configuracoes.ias.loginDesconhecido),
    ).toBeInTheDocument();

    const agy = screen.getByRole('region', { name: 'Antigravity' });
    expect(within(agy).getByText(textos.configuracoes.ias.loginOk)).toBeInTheDocument();
    expect(within(agy).getByText(textos.configuracoes.ias.usaPlano)).toBeInTheDocument();
  });

  it('programa que não foi encontrado diz isso e o que fazer', async () => {
    simularServidor(configPadrao(), {
      '/api/ia': {
        ...estadoDasIAs,
        programas: [
          {
            provedor: 'agy',
            encontrado: false,
            login: 'desconhecido',
            usaPlano: 'desconhecido',
            problema: 'Não encontrei o programa agy. Instale o Antigravity ou informe o caminho.',
            verificadoEm: agora,
          },
        ],
      },
    });
    renderizarApp('/configuracoes/ias');
    const agy = await screen.findByRole('region', { name: 'Antigravity' });
    expect(within(agy).getByText(textos.configuracoes.ias.naoEncontrado)).toBeInTheDocument();
    expect(within(agy).getByText(/Instale o Antigravity/)).toBeInTheDocument();
  });

  it('as cotas mostram o que foi USADO, com a hora de renovação e o aviso perto do fim', async () => {
    simularServidor(configPadrao(), { '/api/ia': estadoDasIAs });
    renderizarApp('/configuracoes/ias');
    const cinco = await screen.findByRole('meter', { name: 'Janela de 5 horas' });
    expect(cinco).toHaveAttribute('aria-valuenow', '30');
    expect(screen.getByText('30% usado')).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Semana' })).toHaveAttribute('aria-valuenow', '92');
    expect(screen.getByText(textos.cota.quaseAcabando)).toBeInTheDocument();
    expect(screen.getByText(/Renova às \d{2}h\d{2}/)).toBeInTheDocument();
  });

  it('sem cota conhecida, explica quando ela aparece', async () => {
    simularServidor(configPadrao());
    renderizarApp('/configuracoes/ias');
    expect(await screen.findByText(textos.configuracoes.ias.cotasVazio)).toBeInTheDocument();
  });

  it('Testar IAs chama o servidor e mostra o resultado de cada IA, inclusive que o acesso vem do plano', async () => {
    const servidor = simularServidor(configPadrao(), {
      '/api/ia': estadoDasIAs,
      'POST /api/ia/testar': [
        {
          provedor: 'claude',
          modelo: 'claude-haiku',
          ok: true,
          segundos: 1.4,
          resposta: 'Estou funcionando.',
          origemDaChave: 'none',
          modeloReal: 'claude-haiku-5-5',
        },
        {
          provedor: 'agy',
          modelo: 'agy-gemini-carbon',
          ok: false,
          erro: { codigo: 'SEM_LOGIN', mensagem: 'O Antigravity está sem login.' },
        },
      ],
    });
    renderizarApp('/configuracoes/ias');
    await userEvent.click(
      await screen.findByRole('button', { name: textos.configuracoes.ias.testar }),
    );

    expect(await screen.findByText('Funcionou, em 1,4 s.')).toBeInTheDocument();
    expect(screen.getByText(/Respondeu: Estou funcionando\./)).toBeInTheDocument();
    expect(screen.getByText(textos.configuracoes.ias.origemPlano)).toBeInTheDocument();
    expect(screen.getByText(/Não funcionou: O Antigravity está sem login\./)).toBeInTheDocument();
    expect(servidor.pedidos.some((p) => p.metodo === 'POST' && p.url === '/api/ia/testar')).toBe(
      true,
    );
  });

  it('Atualizar cota do Claude só aparece se o Claude foi encontrado', async () => {
    simularServidor(configPadrao(), { '/api/ia': estadoDasIAs });
    renderizarApp('/configuracoes/ias');
    expect(
      await screen.findByRole('button', { name: textos.configuracoes.ias.atualizarCota }),
    ).toBeInTheDocument();
  });

  it('mudar a IA de um tipo de tarefa grava na hora, sem botão Salvar', async () => {
    const servidor = simularServidor(configPadrao(), { '/api/ia': estadoDasIAs });
    renderizarApp('/configuracoes/ias');
    const seletor = await screen.findByRole('combobox', { name: 'Tarefas leves: IA' });
    expect(seletor).toHaveValue('claude-haiku');
    await userEvent.selectOptions(seletor, 'claude-sonnet');
    await waitFor(() => {
      const pedido = servidor.pedidos.find((p) => p.metodo === 'PATCH');
      expect(pedido?.url).toBe('/api/config');
      expect(
        (pedido?.corpo as { ia: { porGrupo: Record<string, string> } }).ia.porGrupo.leves,
      ).toBe('claude-sonnet');
    });
    expect(screen.queryByRole('button', { name: /salvar/i })).not.toBeInTheDocument();
  });

  it('o alternador de apagar as conversas do Antigravity está ligado por padrão e grava ao mudar', async () => {
    const servidor = simularServidor(configPadrao(), { '/api/ia': estadoDasIAs });
    renderizarApp('/configuracoes/ias');
    const alternador = await screen.findByRole('switch', {
      name: new RegExp(textos.configuracoes.ias.apagarConversas),
    });
    expect(alternador).toBeChecked();
    await userEvent.click(alternador);
    await waitFor(() =>
      expect(
        (
          servidor.pedidos.find((p) => p.metodo === 'PATCH')?.corpo as {
            ia: { apagarConversasDoAgy: boolean };
          }
        ).ia.apagarConversasDoAgy,
      ).toBe(false),
    );
  });
});

describe('Configurações › Aparência', () => {
  it('trocar o tema e o tamanho da letra salva na hora e muda a prévia', async () => {
    const { pedidos } = simularServidor(configPadrao());
    renderizarApp('/configuracoes/aparencia');

    await userEvent.click(
      await screen.findByRole('radio', { name: textos.aparencia.temaOpcoes.claro }),
    );
    await waitFor(() =>
      expect(pedidos.find((p) => p.metodo === 'PATCH')?.corpo).toEqual({
        aparencia: { tema: 'claro' },
      }),
    );
    expect(document.documentElement).toHaveAttribute('data-tema', 'claro');

    const controle = screen.getByRole('slider', {
      name: new RegExp(textos.aparencia.tamanhoDaLetra),
    });
    expect(controle).toHaveValue('19');
    // O jsdom não move um controle deslizante com o teclado; o evento de mudança é o mesmo.
    fireEvent.change(controle, { target: { value: '21' } });
    await waitFor(() => expect(controle).toHaveValue('21'));
    const previa = screen.getByRole('region', { name: textos.aparencia.previa });
    expect(previa.firstElementChild).toHaveStyle({ fontSize: '21px' });
    expect(pedidos.filter((p) => p.metodo === 'PATCH').at(-1)?.corpo).toEqual({
      aparencia: { tamanhoDaLetra: 21 },
    });
  });

  it('largura e fonte de leitura mudam a prévia', async () => {
    simularServidor(configPadrao());
    renderizarApp('/configuracoes/aparencia');
    await userEvent.selectOptions(await screen.findByLabelText(textos.aparencia.largura), 'larga');
    await userEvent.selectOptions(screen.getByLabelText(textos.aparencia.fonte), 'sem-serifa');
    const previa = screen.getByRole('region', { name: textos.aparencia.previa }).firstElementChild;
    await waitFor(() => expect(previa).toHaveStyle({ maxWidth: '78ch' }));
    expect((previa as HTMLElement).style.fontFamily).toBe('var(--f-ui)');
  });
});

describe('Configurações › Escrita', () => {
  it('trocar o tamanho padrão e escolher personalizado grava na hora', async () => {
    let configAtual = {
      ...configPadrao(),
      boasVindasConcluidaEm: '2026-12-15T09:00:00.000Z',
    };
    const { pedidos } = simularServidor(configAtual, {
      'GET /api/config': () => configAtual,
      'PATCH /api/config': (pedido: { corpo: { escrita?: typeof configAtual.escrita } }) => {
        configAtual = {
          ...configAtual,
          escrita: { ...configAtual.escrita, ...pedido.corpo.escrita },
        };
        return configAtual;
      },
    });
    renderizarApp('/configuracoes/escrita');

    await userEvent.click(await screen.findByRole('radio', { name: /^Gigante/ }));
    await waitFor(() =>
      expect(pedidos.filter((p) => p.metodo === 'PATCH').at(-1)?.corpo).toEqual({
        escrita: { tamanhoPadrao: { tipo: 'gigante' } },
      }),
    );

    const campo = screen.getByRole('spinbutton', { name: textos.escrita.palavrasRotulo });
    expect(campo).toBeDisabled();
    await userEvent.click(
      screen.getByRole('radio', { name: new RegExp(textos.escrita.personalizado) }),
    );
    await waitFor(() =>
      expect(pedidos.filter((p) => p.metodo === 'PATCH').at(-1)?.corpo).toEqual({
        escrita: { tamanhoPadrao: { tipo: 'personalizado', palavras: 4000 } },
      }),
    );
    await waitFor(() => expect(campo).toBeEnabled());
  });
});
