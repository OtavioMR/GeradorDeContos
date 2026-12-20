import { configPadrao, type Acontecimento, type Historia } from '@gc/compartilhado';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { retratoDoTrabalho } from '../../testes/personagens.ts';
import {
  prepararPagina,
  renderizarApp,
  simularServidor,
  type PedidoFeito,
} from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

beforeEach(() => prepararPagina('escuro'));

const ID = 'h0000001';
const TRABALHO = 'abcd1234';
const t = textos.novoConto.acontecimentos;
const SEGREDO = 'A irmã escondeu a carta do pai desde o começo.';

function historia(mudancas: Partial<Historia> = {}): Historia {
  return {
    formato: 1,
    id: ID,
    titulo: 'A carta',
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
    rascunhoDoPassoAPasso: { passo: 'acontecimentos', ritmo: 'completo' },
    ...mudancas,
  };
}

const surpresa = (mudancas: Partial<Acontecimento> = {}): Acontecimento => ({
  id: 'su000001',
  descricao: SEGREDO,
  momento: { capitulo: 3 },
  origem: 'ia',
  oculto: true,
  ...mudancas,
});

const servidor = (h: Historia, extras: Record<string, unknown> = {}) =>
  simularServidor(configPadrao(), {
    [`GET /api/historias/${ID}`]: h,
    [`PATCH /api/historias/${ID}`]: h,
    [`GET /api/historias/${ID}/elenco`]: [],
    ...extras,
  });

const patches = (pedidos: PedidoFeito[]) =>
  pedidos.filter((p) => p.metodo === 'PATCH' && p.url === `/api/historias/${ID}`);

describe('Modo surpresa › planejamento', () => {
  it('planejar guarda as surpresas escondidas e mostra só onde caem', async () => {
    const { pedidos } = servidor(historia({ tipo: 'serie', serie: { capitulosPlanejados: 6 } }), {
      'POST /api/tarefas': { trabalhoId: TRABALHO },
      [`GET /api/trabalhos/${TRABALHO}`]: retratoDoTrabalho('concluido', {
        surpresas: [
          { descricao: SEGREDO, capitulo: 3, momento: 'meio' },
          { descricao: 'O sócio é o falso comprador.', capitulo: 40, momento: 'fim' },
        ],
      }),
    });
    renderizarApp(`/nova/serie/${ID}`);
    expect(await screen.findByText(t.surpresa.vazio)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.surpresa.planejar }));

    expect(await screen.findByText(t.surpresa.planejadaNoCapitulo(3))).toBeInTheDocument();
    // Um capítulo além do fim da série cai no último.
    expect(screen.getByText(t.surpresa.planejadaNoCapitulo(6))).toBeInTheDocument();
    expect(screen.queryByText(SEGREDO)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(patches(pedidos).at(-1)?.corpo).toMatchObject({
        acontecimentos: [
          { descricao: SEGREDO, momento: { capitulo: 3 }, origem: 'ia', oculto: true },
          { momento: { capitulo: 6 }, oculto: true },
        ],
      }),
    );
    const chamada = pedidos.find((p) => p.metodo === 'POST' && p.url === '/api/tarefas');
    expect(chamada?.corpo).toMatchObject({ tarefa: 'planejar_surpresas', historiaId: ID });
  });

  it('num conto a surpresa cai no começo, no meio ou no fim', async () => {
    servidor(historia({ acontecimentos: [surpresa({ momento: 'fim' })] }));
    renderizarApp(`/nova/conto/${ID}`);
    expect(
      await screen.findByText(t.surpresa.planejadaNoMomento(t.surpresa.momentos.fim)),
    ).toBeInTheDocument();
    expect(screen.queryByText(SEGREDO)).not.toBeInTheDocument();
  });

  it('as surpresas não aparecem na lista de acontecimentos e sobrevivem a mudá-la', async () => {
    const { pedidos } = servidor(historia({ acontecimentos: [surpresa()] }));
    renderizarApp(`/nova/conto/${ID}`);
    expect(await screen.findByText(t.vazio)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.adicionar }));
    await waitFor(() =>
      expect(patches(pedidos).at(-1)?.corpo).toMatchObject({
        acontecimentos: [{ origem: 'eu' }, { id: 'su000001', oculto: true }],
      }),
    );
  });

  it('Tirar apaga a surpresa e deixa os outros acontecimentos', async () => {
    const { pedidos } = servidor(
      historia({
        acontecimentos: [
          { id: 'ac000001', descricao: 'Uma briga', momento: 'meio', origem: 'eu' },
          surpresa(),
        ],
      }),
    );
    renderizarApp(`/nova/conto/${ID}`);
    await userEvent.click(await screen.findByRole('button', { name: t.surpresa.tirar(1) }));
    await waitFor(() =>
      expect(patches(pedidos).at(-1)?.corpo).toMatchObject({
        acontecimentos: [{ id: 'ac000001' }],
      }),
    );
    expect(
      (patches(pedidos).at(-1)?.corpo as { acontecimentos: unknown[] }).acontecimentos,
    ).toHaveLength(1);
  });

  it('o resumo conta as surpresas sem mostrar o que são', async () => {
    servidor(
      historia({
        acontecimentos: [surpresa()],
        rascunhoDoPassoAPasso: { passo: 'resumo', ritmo: 'completo' },
      }),
    );
    renderizarApp(`/nova/conto/${ID}`);
    expect(await screen.findByText(t.surpresa.noResumo(1))).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(SEGREDO))).not.toBeInTheDocument();
  });
});

describe('Modo surpresa › bíblia', () => {
  const comBiblia = (h: Historia) =>
    servidor(h, {
      [`GET /api/historias/${ID}/biblia`]: {
        biblia: null,
        versaoAprovada: null,
        mudouDesdeAprovacao: false,
        trabalhoId: null,
        versoes: [],
      },
    });

  it('antes do capítulo ser escrito mostra só "Uma surpresa planejada para o capítulo N"', async () => {
    comBiblia(
      historia({
        situacao: 'escrevendo',
        acontecimentos: [surpresa({ momento: { capitulo: 9 } })],
        tipo: 'serie',
        serie: { capitulosPlanejados: 12 },
        progresso: { capitulosEscritos: 2, palavras: 5000 },
      }),
    );
    renderizarApp(`/historia/${ID}/biblia`);
    expect(await screen.findByText(textos.biblia.surpresas.escondida(9))).toBeInTheDocument();
    expect(screen.queryByText(SEGREDO)).not.toBeInTheDocument();
  });

  it('depois do capítulo escrito mostra o que era', async () => {
    comBiblia(
      historia({
        situacao: 'escrevendo',
        acontecimentos: [surpresa({ momento: { capitulo: 2 } })],
        tipo: 'serie',
        serie: { capitulosPlanejados: 12 },
        progresso: { capitulosEscritos: 2, palavras: 5000 },
      }),
    );
    renderizarApp(`/historia/${ID}/biblia`);
    expect(await screen.findByText(SEGREDO)).toBeInTheDocument();
    expect(screen.getByText(textos.biblia.surpresas.revelada(2))).toBeInTheDocument();
  });
});
