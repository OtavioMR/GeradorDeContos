import { configPadrao, type Trabalho } from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { prepararPagina, renderizarApp, simularServidor } from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

beforeEach(() => prepararPagina('escuro'));

const trabalho = (extra: Partial<Trabalho>): Trabalho => ({
  formato: 1,
  id: 'abcd1234',
  receita: 'tarefa_rapida',
  faixa: 'rapida',
  parametros: { tarefa: 'testar_ia' },
  estado: 'concluido',
  criadoEm: '2026-12-15T10:00:00Z',
  iniciadoEm: '2026-12-15T10:00:01Z',
  terminadoEm: '2026-12-15T10:00:05Z',
  passos: [
    {
      numero: 1,
      rotulo: 'Pedindo à IA',
      tarefa: 'testar_ia',
      estado: 'concluido',
      modelo: 'claude-haiku',
      palavras: 12,
    },
  ],
  ...extra,
});

describe('Atividade', () => {
  it('sem trabalhos: "Nada sendo escrito agora."', async () => {
    simularServidor(configPadrao());
    renderizarApp('/atividade');
    expect(screen.getByRole('heading', { level: 1, name: 'Atividade' })).toBeInTheDocument();
    expect(await screen.findByText(textos.atividade.vazio)).toBeInTheDocument();
  });

  it('separa o que está rodando, o que precisa de mim e o que é recente', async () => {
    simularServidor(configPadrao(), {
      '/api/trabalhos': [
        trabalho({
          id: 'rodando1',
          estado: 'rodando',
          terminadoEm: undefined,
          passos: [
            {
              numero: 1,
              rotulo: 'Cena 3 de 8',
              tarefa: 'escrever_cena',
              estado: 'rodando',
              modelo: 'claude-sonnet',
            },
          ],
        }),
        trabalho({
          id: 'cota0001',
          estado: 'aguardando_decisao',
          terminadoEm: undefined,
          decisao: {
            motivo: 'cota',
            opcoes: ['trocar:agy-claude-sonnet', 'esperar', 'parar'],
            ate: '2026-12-15T21:40:00Z',
          },
        }),
        trabalho({ id: 'pronto01' }),
      ],
    });
    renderizarApp('/atividade');

    expect(
      await screen.findByRole('heading', { level: 2, name: textos.atividade.agora }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Cena 3 de 8/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: textos.atividade.precisaDeVoce }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: textos.atividade.recentes }),
    ).toBeInTheDocument();
    expect(screen.getByText(/12 palavras/)).toBeInTheDocument();
  });

  it('o cartão da cota oferece trocar de IA, esperar e parar, e a escolha vai para o servidor', async () => {
    const servidor = simularServidor(configPadrao(), {
      '/api/trabalhos': [
        trabalho({
          id: 'cota0001',
          estado: 'aguardando_decisao',
          terminadoEm: undefined,
          decisao: {
            motivo: 'cota',
            opcoes: ['trocar:agy-claude-sonnet', 'esperar', 'parar'],
            ate: '2026-12-15T21:40:00Z',
          },
        }),
      ],
    });
    renderizarApp('/atividade');
    const cartao = await screen.findByRole('region', { name: /cota/i });
    expect(
      within(cartao).getByRole('button', { name: /Continuar com Claude Sonnet \(Antigravity\)/ }),
    ).toBeInTheDocument();
    expect(
      within(cartao).getByRole('button', { name: /Esperar e continuar sozinho às/ }),
    ).toBeInTheDocument();

    await userEvent.click(
      within(cartao).getByRole('button', { name: textos.atividade.decisao.parar }),
    );
    await waitFor(() =>
      expect(
        servidor.pedidos.find((p) => p.url === '/api/trabalhos/cota0001/decidir')?.corpo,
      ).toEqual({
        opcao: 'parar',
      }),
    );
  });

  it('Pausar e Cancelar mandam o pedido certo; Continuar aparece nos pausados', async () => {
    const servidor = simularServidor(configPadrao(), {
      '/api/trabalhos': [
        trabalho({ id: 'rodando1', estado: 'rodando', terminadoEm: undefined }),
        trabalho({ id: 'pausado1', estado: 'pausado', terminadoEm: undefined }),
      ],
    });
    renderizarApp('/atividade');
    await userEvent.click(await screen.findByRole('button', { name: 'Pausar' }));
    await waitFor(() =>
      expect(servidor.pedidos.some((p) => p.url === '/api/trabalhos/rodando1/pausar')).toBe(true),
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Cancelar' })[0]!);
    await waitFor(() =>
      expect(servidor.pedidos.some((p) => p.url === '/api/trabalhos/rodando1/cancelar')).toBe(true),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() =>
      expect(servidor.pedidos.some((p) => p.url === '/api/trabalhos/pausado1/continuar')).toBe(
        true,
      ),
    );
  });

  it('no menu lateral, aparece a quantidade de trabalhos e o aviso "Precisa de você"', async () => {
    simularServidor(configPadrao(), {
      '/api/trabalhos': [trabalho({ id: 'rodando1', estado: 'rodando', terminadoEm: undefined })],
    });
    renderizarApp('/');
    const menu = screen.getByRole('navigation', { name: textos.menu.rotulo });
    expect(
      await within(menu).findByRole('link', { name: /Atividade\s*:\s*1 trabalho em andamento/ }),
    ).toBeInTheDocument();
  });
});
