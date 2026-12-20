import {
  configPadrao,
  type CapituloInfo,
  type Historia,
  type RespostaDeCapitulo,
} from '@gc/compartilhado';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  prepararPagina,
  renderizarApp,
  simularServidor,
  type PedidoFeito,
} from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

beforeEach(() => {
  prepararPagina('escuro');
  // O jsdom não mede texto: dá uma caixa fixa à seleção.
  Range.prototype.getBoundingClientRect = () =>
    ({ top: 200, bottom: 224, left: 100, right: 300, width: 200, height: 24 }) as DOMRect;
});

const ID = 'h0000010';
const t = textos.ajustes.trecho;

const historia: Historia = {
  formato: 1,
  id: ID,
  titulo: 'O corredor',
  tipo: 'conto',
  situacao: 'concluida',
  arquivada: false,
  criadaEm: '2026-12-19T10:00:00.000Z',
  alteradaEm: '2026-12-19T10:00:00.000Z',
  capa: { cor: 'vinho' },
  premissa: { valor: 'Alguém espera num corredor.', origem: 'eu' },
  escolhas: {},
  personagensSimples: [],
  elenco: [],
  acontecimentos: [],
  tamanho: { tipo: 'curto' },
  biblia: { existe: false, aprovada: false },
  progresso: { capitulosEscritos: 1, palavras: 20 },
};

const info = (versaoAtual: number, motivo: 'gerado' | 'trecho_reescrito'): CapituloInfo => ({
  formato: 1,
  numero: 1,
  titulo: 'A porta',
  situacao: 'pronto',
  palavras: 20,
  caracteres: 100,
  cenas: 1,
  versaoAtual,
  versoes: Array.from({ length: versaoAtual }, (_, i) => ({
    numero: i + 1,
    criadaEm: '2026-12-19T10:05:00.000Z',
    motivo: i + 1 === versaoAtual ? motivo : ('gerado' as const),
    palavras: 20,
  })),
});

const capitulo = (versaoAtual = 1, motivo: 'gerado' | 'trecho_reescrito' = 'gerado') =>
  ({
    capitulo: info(versaoAtual, motivo),
    texto: 'Ela abriu a porta. *Não devia ter vindo*, pensou.\n\nLá fora a chuva caía devagar.',
    plano: null,
    trabalhoId: null,
  }) satisfies RespostaDeCapitulo;

const URL_DO_TRECHO = `/api/historias/${ID}/capitulos/1/trecho`;

function servidor(extra: Record<string, unknown> = {}) {
  return simularServidor(configPadrao(), {
    [`GET /api/historias/${ID}`]: historia,
    [`GET /api/historias/${ID}/capitulos`]: [info(1, 'gerado')],
    [`GET /api/historias/${ID}/capitulos/1`]: capitulo(),
    [`POST ${URL_DO_TRECHO}`]: { trabalhoId: 'tr000001' },
    ...extra,
  });
}

/** O jsdom não tem um jeito simples de selecionar com o mouse: seleciona o parágrafo por código. */
function selecionar(texto: string) {
  const paragrafo = [...document.querySelectorAll<HTMLElement>('[data-corpo-do-capitulo] p')].find(
    (p) => p.textContent?.includes(texto),
  );
  if (!paragrafo) throw new Error(`Não achei o parágrafo com "${texto}".`);
  act(() => {
    const faixa = document.createRange();
    faixa.selectNodeContents(paragrafo);
    const selecao = window.getSelection();
    selecao?.removeAllRanges();
    selecao?.addRange(faixa);
    document.dispatchEvent(new Event('selectionchange'));
  });
}

const pedidosDe = (pedidos: PedidoFeito[]) => pedidos.filter((p) => p.url === URL_DO_TRECHO);

describe('menu de seleção do capítulo', () => {
  it('só aparece com um trecho selecionado e traz as cinco ações', async () => {
    servidor();
    renderizarApp(`/historia/${ID}/capitulo/1`);
    await screen.findByText('Lá fora a chuva caía devagar.');
    expect(screen.queryByRole('toolbar', { name: t.menu })).not.toBeInTheDocument();

    selecionar('Lá fora');
    const menu = await screen.findByRole('toolbar', { name: t.menu });
    for (const nome of [t.reescrever, t.alongar, t.encurtar, t.mudarTom, t.mudarFala]) {
      expect(menu).toContainElement(screen.getByRole('button', { name: nome }));
    }
  });

  it('Alongar pede o ajuste com o texto como aparece na tela', async () => {
    const { pedidos } = servidor();
    renderizarApp(`/historia/${ID}/capitulo/1`);
    await screen.findByText('Lá fora a chuva caía devagar.');
    selecionar('Ela abriu a porta');
    await userEvent.click(await screen.findByRole('button', { name: t.alongar }));
    await waitFor(() => expect(pedidosDe(pedidos)).toHaveLength(1));
    expect(pedidosDe(pedidos)[0]?.corpo).toEqual({
      acao: 'alongar',
      trecho: 'Ela abriu a porta. Não devia ter vindo, pensou.',
    });
    // O menu some e a seleção também.
    await waitFor(() =>
      expect(screen.queryByRole('toolbar', { name: t.menu })).not.toBeInTheDocument(),
    );
  });

  it('Mudar o tom pergunta como deve ficar e aceita uma sugestão pronta', async () => {
    const { pedidos } = servidor();
    renderizarApp(`/historia/${ID}/capitulo/1`);
    await screen.findByText('Lá fora a chuva caía devagar.');
    selecionar('Lá fora');
    await userEvent.click(await screen.findByRole('button', { name: t.mudarTom }));
    expect(screen.getByLabelText(t.tomRotulo)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mais sombrio' }));
    await waitFor(() => expect(pedidosDe(pedidos)).toHaveLength(1));
    expect(pedidosDe(pedidos)[0]?.corpo).toEqual({
      acao: 'mudar_tom',
      trecho: 'Lá fora a chuva caía devagar.',
      instrucao: 'mais sombrio',
    });
  });

  it('Mudar esta fala exige o texto digitado antes de pedir', async () => {
    const { pedidos } = servidor();
    renderizarApp(`/historia/${ID}/capitulo/1`);
    await screen.findByText('Lá fora a chuva caía devagar.');
    selecionar('Lá fora');
    await userEvent.click(await screen.findByRole('button', { name: t.mudarFala }));
    const enviar = screen.getByRole('button', { name: t.aplicar });
    expect(enviar).toBeDisabled();
    await userEvent.type(screen.getByLabelText(t.falaRotulo), 'mais seca');
    await userEvent.click(enviar);
    await waitFor(() => expect(pedidosDe(pedidos)).toHaveLength(1));
    expect(pedidosDe(pedidos)[0]?.corpo).toMatchObject({
      acao: 'mudar_fala',
      instrucao: 'mais seca',
    });
  });

  it('depois do ajuste, a faixa de versão nova oferece Desfazer', async () => {
    const { pedidos } = servidor({
      [`GET /api/historias/${ID}/capitulos`]: [info(2, 'trecho_reescrito')],
      [`GET /api/historias/${ID}/capitulos/1`]: capitulo(2, 'trecho_reescrito'),
      [`POST /api/historias/${ID}/capitulos/1/versoes/1/usar`]: info(3, 'gerado'),
    });
    renderizarApp(`/historia/${ID}/capitulo/1`);
    expect(await screen.findByText(textos.ajustes.criada(2))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: textos.ajustes.desfazer }));
    await waitFor(() =>
      expect(
        pedidos.some(
          (p) => p.metodo === 'POST' && p.url === `/api/historias/${ID}/capitulos/1/versoes/1/usar`,
        ),
      ).toBe(true),
    );
  });
});
