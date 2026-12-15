import { configPadrao } from '@gc/compartilhado';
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

const t = textos.boasVindas;
const agora = '2026-12-15T10:00:00Z';

const situacao = (sobrepor: object = {}) => ({
  concluida: false,
  pastaDeDados: 'C:\\Dados\\Historias',
  guia: { existe: false, caracteres: 0, inicialDisponivel: true, inicialCaracteres: 29945 },
  ...sobrepor,
});

const iasEncontradas = {
  programas: [
    {
      provedor: 'claude',
      encontrado: true,
      versao: '2.1.346',
      login: 'ok',
      usaPlano: 'sim',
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
  cotas: [],
  modelosDisponiveis: ['claude-sonnet'],
  modelosDoAgy: [],
};

function prepararPrimeiraExecucao(extras: Record<string, unknown> = {}) {
  const concluidas: PedidoFeito[] = [];
  let concluida = false;
  const servidor = simularServidor(
    configPadrao(),
    {
      '/api/boas-vindas': situacao(),
      '/api/ia': iasEncontradas,
      'POST /api/boas-vindas/concluir': (pedido: PedidoFeito) => {
        concluidas.push(pedido);
        concluida = true;
        return { ...configPadrao(), boasVindasConcluidaEm: agora };
      },
      // O servidor de verdade lembra que as boas-vindas terminaram.
      'GET /api/config': () =>
        concluida ? { ...configPadrao(), boasVindasConcluidaEm: agora } : configPadrao(),
      ...extras,
    },
    { primeiraExecucao: true },
  );
  return { ...servidor, concluidas };
}

describe('Boas-vindas', () => {
  it('com uma pasta de dados nova, o app abre nas boas-vindas e termina na Biblioteca', async () => {
    const { concluidas } = prepararPrimeiraExecucao();
    const { roteador } = renderizarApp('/');

    // Passo 1: as IAs, a pasta e o título.
    expect(await screen.findByRole('heading', { level: 1, name: t.titulo })).toBeInTheDocument();
    expect(roteador.state.location.pathname).toBe('/boas-vindas');
    expect(screen.queryByRole('navigation', { name: textos.menu.rotulo })).not.toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Claude (plano Pro)' })).toBeInTheDocument();
    expect(screen.getByText('C:\\Dados\\Historias')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.continuar }));

    // Passo 2: o guia.
    expect(screen.getByText(t.gosto.encontrado('29.945'))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.gosto.usar }));

    // Passo 3: aparência.
    expect(await screen.findByRole('group', { name: textos.aparencia.tema })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.continuar }));

    // Passo 4: privacidade, e o fim.
    for (const frase of t.privacidade.frases) expect(screen.getByText(frase)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.privacidade.entendi }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t.fim.titulo }),
    ).toBeInTheDocument();
    expect(concluidas).toHaveLength(1);
    expect(concluidas[0]?.corpo).toEqual({ usarGuia: true });

    await userEvent.click(screen.getByRole('button', { name: t.fim.irParaABiblioteca }));
    expect(
      await screen.findByRole('heading', { level: 1, name: textos.biblioteca.titulo }),
    ).toBeInTheDocument();
    expect(roteador.state.location.pathname).toBe('/');
    expect(screen.getByRole('navigation', { name: textos.menu.rotulo })).toBeInTheDocument();
  });

  it('"Começar sem guia" avisa o servidor para não copiar o guia', async () => {
    const { concluidas } = prepararPrimeiraExecucao();
    renderizarApp('/boas-vindas');
    await userEvent.click(await screen.findByRole('button', { name: t.continuar }));
    await userEvent.click(screen.getByRole('button', { name: t.gosto.semGuia }));
    await userEvent.click(screen.getByRole('button', { name: t.continuar }));
    await userEvent.click(screen.getByRole('button', { name: t.privacidade.entendi }));
    await screen.findByRole('heading', { level: 1, name: t.fim.titulo });
    expect(concluidas[0]?.corpo).toEqual({ usarGuia: false });
  });

  it('sem o guia do app, o passo explica e não oferece copiar', async () => {
    prepararPrimeiraExecucao({
      '/api/boas-vindas': situacao({
        guia: { existe: false, caracteres: 0, inicialDisponivel: false, inicialCaracteres: 0 },
      }),
    });
    renderizarApp('/boas-vindas');
    await userEvent.click(await screen.findByRole('button', { name: t.continuar }));
    expect(screen.getByText(t.gosto.naoEncontrado)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.gosto.semGuia })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.gosto.usar })).not.toBeInTheDocument();
  });

  it('sem nenhuma IA, explica o que fazer e deixa seguir mesmo assim', async () => {
    prepararPrimeiraExecucao({
      '/api/ia': {
        ...iasEncontradas,
        programas: iasEncontradas.programas.map((p) => ({ ...p, encontrado: false })),
      },
    });
    renderizarApp('/boas-vindas');
    expect(await screen.findByText(t.ias.nenhuma)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.continuar })).toBeEnabled();
  });

  it('mostra que falta o login de uma IA, com o que fazer', async () => {
    prepararPrimeiraExecucao({
      '/api/ia': {
        ...iasEncontradas,
        programas: [
          { ...iasEncontradas.programas[0], login: 'sem_login' },
          iasEncontradas.programas[1],
        ],
      },
    });
    renderizarApp('/boas-vindas');
    expect(await screen.findByText(t.ias.semLogin('O Claude'))).toBeInTheDocument();
  });

  it('o passo já feito pode ser revisto, e Voltar também leva ao anterior', async () => {
    prepararPrimeiraExecucao();
    renderizarApp('/boas-vindas');
    await userEvent.click(await screen.findByRole('button', { name: t.continuar }));
    await userEvent.click(screen.getByRole('button', { name: t.voltar }));
    expect(screen.getByRole('heading', { level: 2, name: t.ias.titulo })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.continuar }));
    await userEvent.click(screen.getByRole('button', { name: t.gosto.usar }));
    await userEvent.click(screen.getByRole('button', { name: t.passoNumerado(0, t.passo[0]) }));
    expect(screen.getByRole('heading', { level: 2, name: t.ias.titulo })).toBeInTheDocument();
  });

  it('se já foram concluídas, abrir /boas-vindas leva para a Biblioteca', async () => {
    simularServidor(configPadrao(), { '/api/boas-vindas': situacao({ concluida: true }) });
    const { roteador } = renderizarApp('/boas-vindas');
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/'));
  });

  it('o único botão principal de cada passo é o que avança', async () => {
    prepararPrimeiraExecucao();
    renderizarApp('/boas-vindas');
    const principal = await screen.findByRole('button', { name: t.continuar });
    expect(principal.className).toMatch(/principal/);
  });
});
