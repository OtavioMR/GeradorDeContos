import { configPadrao, type AvaliacaoDeCapitulo, type RegraRapida } from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  prepararPagina,
  renderizarApp,
  simularServidor,
  type PedidoFeito,
} from '../../testes/renderizar.tsx';
import { textos } from '../../textos/pt-BR.ts';

beforeEach(() => prepararPagina('escuro'));

const t = textos.gosto;
const GUIA =
  '# Guia\n\n## 1. O que eu gosto\nRomances lentos.\n\n## 2. Personagens\nContraditórios.\n';

/** Um servidor de mentira que lembra o guia gravado, como o de verdade, e confere a versão. */
function servidorDoGuia(inicial = GUIA) {
  let texto = inicial;
  let versao = 'v1';
  const gravacoes: { texto: string; versao: string }[] = [];
  const respostas = {
    'GET /api/gosto/guia': () => ({ texto, versao }),
    'PUT /api/gosto/guia': (pedido: PedidoFeito) => {
      const corpo = pedido.corpo as { texto: string; versao: string };
      gravacoes.push(corpo);
      texto = corpo.texto;
      versao = `v${gravacoes.length + 1}`;
      return { texto, versao };
    },
  };
  return { respostas, gravacoes, lido: () => texto };
}

describe('Meu gosto › Guia', () => {
  it('mostra o guia, o índice das seções e o tamanho', async () => {
    const guia = servidorDoGuia();
    simularServidor(configPadrao(), guia.respostas);
    renderizarApp('/gosto');
    const editor = await screen.findByRole('textbox', { name: t.editor });
    expect(editor).toHaveValue(GUIA);
    const indice = screen.getByRole('navigation', { name: t.secoes });
    expect(
      within(indice)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Guia', '1. O que eu gosto', '2. Personagens']);
    expect(
      screen.getByText(t.tamanhoEExplicacao(GUIA.length.toLocaleString('pt-BR'))),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(textos.salvamento.salvo);
  });

  it('editar salva sozinho, com a versão lida, e mostra "Salvo"', async () => {
    const guia = servidorDoGuia();
    simularServidor(configPadrao(), guia.respostas);
    renderizarApp('/gosto');
    const editor = await screen.findByRole('textbox', { name: t.editor });

    await userEvent.type(editor, ' Mais um pouco.');
    expect(screen.getByRole('status')).toHaveTextContent(textos.salvamento.pendente);
    await waitFor(() => expect(guia.gravacoes).toHaveLength(1), { timeout: 3000 });
    expect(guia.gravacoes[0]).toEqual({ texto: `${GUIA} Mais um pouco.`, versao: 'v1' });
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(textos.salvamento.salvo),
    );
  });

  it('digitar sem parar grava uma vez só, e a gravação seguinte usa a versão nova', async () => {
    const guia = servidorDoGuia('');
    simularServidor(configPadrao(), guia.respostas);
    renderizarApp('/gosto');
    const editor = await screen.findByRole('textbox', { name: t.editor });

    await userEvent.type(editor, 'abc');
    await waitFor(() => expect(guia.gravacoes).toHaveLength(1), { timeout: 3000 });
    expect(guia.gravacoes[0]?.texto).toBe('abc');

    await userEvent.type(editor, 'd');
    await waitFor(() => expect(guia.gravacoes).toHaveLength(2), { timeout: 3000 });
    expect(guia.gravacoes[1]).toEqual({ texto: 'abcd', versao: 'v2' });
  });

  it('sair do campo salva na hora, sem esperar', async () => {
    const guia = servidorDoGuia('');
    simularServidor(configPadrao(), guia.respostas);
    renderizarApp('/gosto');
    const editor = await screen.findByRole('textbox', { name: t.editor });
    await userEvent.type(editor, 'oi');
    await userEvent.tab();
    await waitFor(() => expect(guia.gravacoes).toHaveLength(1), { timeout: 500 });
  });

  it('sobrevive a fechar e abrir o app: o texto gravado volta na tela', async () => {
    const guia = servidorDoGuia('');
    simularServidor(configPadrao(), guia.respostas);
    const primeira = renderizarApp('/gosto');
    const editor = await screen.findByRole('textbox', { name: t.editor });
    await userEvent.type(editor, 'Meu gosto, com acentuação.');
    await waitFor(() => expect(guia.lido()).toBe('Meu gosto, com acentuação.'), { timeout: 3000 });
    primeira.unmount();

    simularServidor(configPadrao(), guia.respostas);
    renderizarApp('/gosto');
    expect(await screen.findByRole('textbox', { name: t.editor })).toHaveValue(
      'Meu gosto, com acentuação.',
    );
  });

  it('sair da tela com texto ainda não salvo grava o que faltava', async () => {
    const guia = servidorDoGuia('');
    simularServidor(configPadrao(), guia.respostas);
    const { roteador } = renderizarApp('/gosto');
    await userEvent.type(await screen.findByRole('textbox', { name: t.editor }), 'rápido');
    await roteador.navigate('/atividade');
    await waitFor(() => expect(guia.lido()).toBe('rápido'), { timeout: 1000 });
  });

  it('avisa quando o guia passa de 60 mil caracteres', async () => {
    const guia = servidorDoGuia('a'.repeat(60_001));
    simularServidor(configPadrao(), guia.respostas);
    renderizarApp('/gosto');
    expect(await screen.findByText(t.pesado('60.000'))).toBeInTheDocument();
  });

  it('conflito (outra janela mudou o guia): avisa, mantém o texto e Recarregar traz o do servidor', async () => {
    let conflito = true;
    let noServidor = { texto: 'da outra janela', versao: 'v9' };
    simularServidor(configPadrao(), {
      'GET /api/gosto/guia': () => ({
        texto: conflito ? 'inicial' : noServidor.texto,
        versao: conflito ? 'v1' : noServidor.versao,
      }),
      'PUT /api/gosto/guia': () => {
        throw new Error('não deve ser chamado como resposta normal');
      },
    });
    // O PUT recusado precisa ser um 409: troca o fetch por um que responde assim.
    const original = globalThis.fetch;
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      if (url === '/api/gosto/guia' && init?.method === 'PUT') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              erro: { codigo: 'CONFLITO', mensagem: 'O guia mudou em outra janela.' },
            }),
            { status: 409, headers: { 'content-type': 'application/json' } },
          ),
        );
      }
      return original(url, init);
    });

    renderizarApp('/gosto');
    const editor = await screen.findByRole('textbox', { name: t.editor });
    await userEvent.type(editor, '!');
    expect(await screen.findByText(t.conflito, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(editor).toHaveValue('inicial!');

    conflito = false;
    noServidor = { texto: 'da outra janela', versao: 'v9' };
    await userEvent.click(screen.getByRole('button', { name: t.recarregar }));
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: t.editor })).toHaveValue('da outra janela'),
    );
    expect(screen.queryByText(t.conflito)).not.toBeInTheDocument();
  });

  it('clicar numa seção do índice leva o cursor até o título dela', async () => {
    simularServidor(configPadrao(), servidorDoGuia().respostas);
    renderizarApp('/gosto');
    const editor = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: t.editor });
    await userEvent.click(screen.getByRole('button', { name: '2. Personagens' }));
    expect(editor.selectionStart).toBe(GUIA.indexOf('## 2. Personagens'));
    expect(screen.getByRole('button', { name: '2. Personagens' })).toHaveAttribute(
      'aria-current',
      'location',
    );
  });
});

const regra = (extras: Partial<RegraRapida> & { id: string; texto: string }): RegraRapida => ({
  tipo: 'evitar',
  ativa: true,
  origem: 'sugestao-inicial',
  criadaEm: '2026-12-15T10:00:00.000Z',
  ...extras,
});

function servidorDeRegras(inicial: RegraRapida[]) {
  let regras = inicial;
  const pedidos: PedidoFeito[] = [];
  const respostas = {
    'GET /api/gosto/regras': () => regras,
    'PATCH /api/gosto/regras/aaaaaaaa': (pedido: PedidoFeito) => {
      pedidos.push(pedido);
      regras = regras.map((r) => (r.id === 'aaaaaaaa' ? { ...r, ...(pedido.corpo as object) } : r));
      return regras.find((r) => r.id === 'aaaaaaaa');
    },
    'DELETE /api/gosto/regras/aaaaaaaa': (pedido: PedidoFeito) => {
      pedidos.push(pedido);
      regras = regras.filter((r) => r.id !== 'aaaaaaaa');
      return { ok: true };
    },
    'POST /api/gosto/regras/aaaaaaaa/restaurar': (pedido: PedidoFeito) => {
      pedidos.push(pedido);
      regras = [...regras, inicial[0]!];
      return inicial[0];
    },
    'POST /api/gosto/regras': (pedido: PedidoFeito) => {
      pedidos.push(pedido);
      const nova = regra({
        id: 'bbbbbbbb',
        origem: 'eu',
        ...(pedido.corpo as { texto: string; tipo: 'fazer' | 'evitar' }),
      });
      regras = [...regras, nova];
      return nova;
    },
  };
  return { respostas, pedidos };
}

describe('Meu gosto › Regras rápidas', () => {
  const abrir = (regras: RegraRapida[]) => {
    const servidor = servidorDeRegras(regras);
    simularServidor(configPadrao(), servidor.respostas);
    renderizarApp('/gosto?aba=regras');
    return servidor;
  };

  it('lista cada regra com o interruptor, o tipo e de onde veio', async () => {
    abrir([
      regra({ id: 'aaaaaaaa', texto: 'Descrever roupa em lista.' }),
      regra({
        id: 'cccccccc',
        texto: 'Usar mais sentidos.',
        tipo: 'fazer',
        origem: 'eu',
        ativa: false,
      }),
    ]);
    const lista = await screen.findByRole('list', { name: t.regras });
    const linhas = within(lista).getAllByRole('listitem');
    expect(linhas).toHaveLength(2);
    expect(within(linhas[0]!).getByRole('switch')).toBeChecked();
    expect(within(linhas[0]!).getByText(t.origens['sugestao-inicial'])).toBeInTheDocument();
    expect(within(linhas[1]!).getByRole('switch')).not.toBeChecked();
    expect(within(linhas[1]!).getByRole('combobox', { name: /^Tipo:/ })).toHaveValue('fazer');
  });

  it('desativar uma regra manda a mudança ao servidor', async () => {
    const { pedidos } = abrir([regra({ id: 'aaaaaaaa', texto: 'Descrever roupa em lista.' })]);
    await userEvent.click(
      await screen.findByRole('switch', { name: t.ativaDa('Descrever roupa em lista.') }),
    );
    await waitFor(() => expect(pedidos).toHaveLength(1));
    expect(pedidos[0]).toMatchObject({ metodo: 'PATCH', corpo: { ativa: false } });
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: /Descrever roupa/ })).not.toBeChecked(),
    );
  });

  it('muda o texto ao sair do campo, e texto vazio volta ao que era', async () => {
    const { pedidos } = abrir([regra({ id: 'aaaaaaaa', texto: 'Descrever roupa em lista.' })]);
    const campo = await screen.findByRole('textbox', { name: /^Texto:/ });
    await userEvent.clear(campo);
    await userEvent.tab();
    expect(campo).toHaveValue('Descrever roupa em lista.');
    expect(pedidos).toHaveLength(0);

    await userEvent.type(campo, '{End} Nunca.');
    await userEvent.tab();
    await waitFor(() => expect(pedidos).toHaveLength(1));
    expect(pedidos[0]?.corpo).toEqual({ texto: 'Descrever roupa em lista. Nunca.' });
  });

  it('nova regra: adiciona à lista e limpa o campo', async () => {
    const { pedidos } = abrir([regra({ id: 'aaaaaaaa', texto: 'Descrever roupa em lista.' })]);
    await userEvent.selectOptions(await screen.findByLabelText(t.tipo), 'fazer');
    await userEvent.type(screen.getByLabelText(t.textoDaRegra), 'Usar os cinco sentidos.');
    await userEvent.click(screen.getByRole('button', { name: t.adicionar }));
    await waitFor(() => expect(pedidos).toHaveLength(1));
    expect(pedidos[0]?.corpo).toEqual({ texto: 'Usar os cinco sentidos.', tipo: 'fazer' });
    expect(await screen.findByDisplayValue('Usar os cinco sentidos.')).toBeInTheDocument();
    expect(screen.getByLabelText(t.textoDaRegra)).toHaveValue('');
  });

  it('não adiciona regra em branco', async () => {
    const { pedidos } = abrir([]);
    await userEvent.type(await screen.findByLabelText(t.textoDaRegra), '   ');
    await userEvent.click(screen.getByRole('button', { name: t.adicionar }));
    expect(pedidos).toHaveLength(0);
  });

  it('mover para a lixeira avisa com Desfazer, e Desfazer traz a regra de volta', async () => {
    const { pedidos } = abrir([regra({ id: 'aaaaaaaa', texto: 'Descrever roupa em lista.' })]);
    await userEvent.click(await screen.findByRole('button', { name: t.moverParaALixeira }));
    expect(await screen.findByText(t.regraMovida)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByDisplayValue('Descrever roupa em lista.')).not.toBeInTheDocument(),
    );

    await userEvent.click(screen.getByRole('button', { name: t.desfazer }));
    await waitFor(() =>
      expect(pedidos.map((p) => `${p.metodo} ${p.url}`)).toContain(
        'POST /api/gosto/regras/aaaaaaaa/restaurar',
      ),
    );
    expect(await screen.findByDisplayValue('Descrever roupa em lista.')).toBeInTheDocument();
  });

  it('filtra por tipo', async () => {
    abrir([
      regra({ id: 'aaaaaaaa', texto: 'Evitar clichê.' }),
      regra({ id: 'cccccccc', texto: 'Mostrar o gesto.', tipo: 'fazer' }),
    ]);
    await userEvent.selectOptions(await screen.findByLabelText(t.filtro), 'fazer');
    expect(screen.queryByDisplayValue('Evitar clichê.')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Mostrar o gesto.')).toBeInTheDocument();
  });

  it('sem regras: mostra a explicação', async () => {
    abrir([]);
    expect(await screen.findByText(t.regrasVazio)).toBeInTheDocument();
  });

  it('as abas trocam com as setas do teclado', async () => {
    simularServidor(configPadrao(), {
      ...servidorDoGuia().respostas,
      ...servidorDeRegras([]).respostas,
    });
    renderizarApp('/gosto');
    const guia = await screen.findByRole('tab', { name: t.guia });
    expect(guia).toHaveAttribute('aria-selected', 'true');
    guia.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: t.regras })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText(t.regrasVazio)).toBeInTheDocument();
  });
});

describe('Meu gosto › Avaliações', () => {
  const avaliacao = (parte: Partial<AvaliacaoDeCapitulo> = {}): AvaliacaoDeCapitulo => ({
    historiaId: 'h0000001',
    historiaTitulo: 'O corredor',
    capitulo: 1,
    tituloDoCapitulo: 'A porta',
    nota: 'gostei',
    comentario: 'Adorei o silêncio',
    em: '2026-12-18T10:00:00.000Z',
    ...parte,
  });

  const lista = [
    avaliacao(),
    avaliacao({
      historiaId: 'h0000002',
      historiaTitulo: 'A varanda',
      capitulo: 3,
      tituloDoCapitulo: '',
      nota: 'nao_gostei',
      comentario: 'O narrador explicou a dor',
      em: '2026-12-19T10:00:00.000Z',
    }),
    avaliacao({ capitulo: 2, tituloDoCapitulo: 'A chuva', comentario: undefined }),
  ];

  it('lista as avaliações, com o resumo, o link para o capítulo e o aviso de "sem comentário"', async () => {
    simularServidor(configPadrao(), { 'GET /api/gosto/avaliacoes': lista });
    renderizarApp('/gosto?aba=avaliacoes');
    expect(await screen.findByText(t.avaliacoesResumo(3, 2, 1))).toBeInTheDocument();
    const itens = within(screen.getByRole('list', { name: t.avaliacoes })).getAllByRole('listitem');
    expect(itens).toHaveLength(3);
    expect(itens[1]).toHaveTextContent('A varanda · Capítulo 3');
    expect(itens[1]).toHaveTextContent(t.notas.nao_gostei);
    expect(itens[2]).toHaveTextContent(t.semComentario);
    expect(
      within(itens[0] as HTMLElement).getByRole('link', {
        name: t.abrirCapitulo('O corredor', 1),
      }),
    ).toHaveAttribute('href', '/historia/h0000001/capitulo/1');
  });

  it('filtra por nota', async () => {
    simularServidor(configPadrao(), { 'GET /api/gosto/avaliacoes': lista });
    renderizarApp('/gosto?aba=avaliacoes');
    await userEvent.selectOptions(await screen.findByLabelText(t.filtro), 'nao_gostei');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('O narrador explicou a dor')).toBeInTheDocument();
  });

  it('sem avaliações: explica como avaliar', async () => {
    simularServidor(configPadrao(), { 'GET /api/gosto/avaliacoes': [] });
    renderizarApp('/gosto?aba=avaliacoes');
    expect(await screen.findByText(t.avaliacoesVazio)).toBeInTheDocument();
  });

  it('o alternador liga "usar nos pedidos" nas configurações, e começa desligado', async () => {
    const { pedidos } = simularServidor(configPadrao(), { 'GET /api/gosto/avaliacoes': lista });
    renderizarApp('/gosto?aba=avaliacoes');
    const caixa = await screen.findByRole('checkbox', { name: t.usarNosPedidos });
    expect(caixa).not.toBeChecked();
    await userEvent.click(caixa);
    await waitFor(() =>
      expect(pedidos.find((p) => p.metodo === 'PATCH' && p.url === '/api/config')?.corpo).toEqual({
        escrita: { usarAvaliacoesNosPedidos: true },
      }),
    );
  });

  it('a aba abre pela aba do teclado e pelo endereço', async () => {
    simularServidor(configPadrao(), {
      ...servidorDoGuia().respostas,
      ...servidorDeRegras([]).respostas,
      'GET /api/gosto/avaliacoes': lista,
    });
    renderizarApp('/gosto');
    const regras = await screen.findByRole('tab', { name: t.regras });
    regras.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: t.avaliacoes })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByText(t.avaliacoesResumo(3, 2, 1))).toBeInTheDocument();
  });
});
