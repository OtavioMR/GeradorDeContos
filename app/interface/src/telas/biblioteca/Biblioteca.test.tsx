import { configPadrao, type Historia } from '@gc/compartilhado';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderizarApp, simularServidor } from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

const ID = 'h0000001';

const historia = (parte: Partial<Historia> = {}): Historia => ({
  formato: 1,
  id: ID,
  titulo: 'O farol',
  tipo: 'conto',
  situacao: 'concluida',
  arquivada: false,
  criadaEm: '2026-12-10T10:00:00.000Z',
  alteradaEm: '2026-12-12T10:00:00.000Z',
  capa: { cor: 'vinho' },
  premissa: { origem: 'eu', valor: 'Uma luz que não apaga.' },
  escolhas: {},
  elenco: [],
  acontecimentos: [],
  tamanho: { tipo: 'normal' },
  biblia: { existe: false, aprovada: false },
  progresso: { capitulosEscritos: 1, palavras: 3000 },
  ...parte,
});

const capitulo = {
  capitulo: null,
  texto: 'A luz acendeu. Ela guardou o copo no bolso.',
  plano: null,
  trabalhoId: null,
};

const servidor = (lista: Historia[]) =>
  simularServidor(configPadrao(), {
    'GET /api/historias': lista,
    [`GET /api/historias/${ID}`]: lista[0],
    [`GET /api/historias/${ID}/capitulos/1`]: capitulo,
    [`POST /api/historias/${ID}/lixeira`]: { id: 'na-lixeira' },
    'POST /api/lixeira/na-lixeira/restaurar': {},
    'GET /api/dados': {
      pasta: 'C:\\dados',
      versao: '0.1.0',
      copias: [],
      lixeira: [
        {
          id: 'na-lixeira',
          tipo: 'historia',
          titulo: 'O farol',
          excluidaEm: '2026-12-12T10:00:00.000Z',
        },
      ],
    },
    'DELETE /api/lixeira': {},
  });

describe('Biblioteca', () => {
  it('mostra "Continuar de onde parei" com a frase e o filtro de arquivadas', async () => {
    servidor([
      historia({ ultimaLeitura: { capitulo: 1, posicao: 1, em: '2026-12-12T23:10:00.000Z' } }),
      historia({ id: 'h0000002', titulo: 'Guardada', arquivada: true }),
    ]);
    renderizarApp('/');
    expect(await screen.findByText(/Ela guardou o copo no bolso\./)).toBeInTheDocument();
    expect(screen.queryByText('Guardada')).not.toBeInTheDocument();

    await userEvent.selectOptions(
      screen.getByLabelText(textos.biblioteca.filtro),
      textos.biblioteca.filtros.arquivadas,
    );
    expect(screen.getAllByText('Guardada')).not.toHaveLength(0);
  });

  it('o menu manda para a lixeira e "Desfazer" restaura', async () => {
    const { pedidos } = servidor([historia()]);
    renderizarApp('/');
    await userEvent.click(
      await screen.findByRole('button', { name: textos.historia.menu('O farol') }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: textos.historia.lixeira }));
    await userEvent.click(await screen.findByRole('button', { name: textos.historia.desfazer }));
    expect(pedidos.map((p) => `${p.metodo} ${p.url}`)).toContain(
      'POST /api/lixeira/na-lixeira/restaurar',
    );
  });

  it('Ctrl+K procura e abre a visão geral da história', async () => {
    servidor([historia()]);
    const { roteador } = renderizarApp('/');
    await screen.findByRole('heading', { level: 1, name: textos.biblioteca.titulo });
    await userEvent.keyboard('{Control>}k{/Control}');
    const busca = await screen.findByRole('dialog', { name: textos.busca.titulo });
    await userEvent.type(within(busca).getByRole('combobox'), 'farol{Enter}');
    expect(roteador.state.location.pathname).toBe(`/historia/${ID}`);
    expect(await screen.findByText('Uma luz que não apaga.')).toBeInTheDocument();
  });

  it('esvaziar a lixeira pede confirmação', async () => {
    const { pedidos } = servidor([historia()]);
    renderizarApp('/configuracoes/dados');
    await userEvent.click(await screen.findByRole('button', { name: textos.dados.esvaziar }));
    const dialogo = screen.getByRole('dialog');
    expect(pedidos.some((p) => p.metodo === 'DELETE')).toBe(false);
    await userEvent.click(within(dialogo).getByRole('button', { name: textos.dados.esvaziar }));
    expect(pedidos.some((p) => p.metodo === 'DELETE')).toBe(true);
  });
});
