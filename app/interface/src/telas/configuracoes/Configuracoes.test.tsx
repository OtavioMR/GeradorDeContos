import { configPadrao } from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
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
  it('/configuracoes abre direto em IAs', async () => {
    simularServidor(configPadrao(), { '/api/ia': estadoDasIAs });
    renderizarApp('/configuracoes');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeInTheDocument();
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
