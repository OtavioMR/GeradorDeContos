import { configPadrao } from '@gc/compartilhado';
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { prepararPagina, renderizarComponente, simularServidor } from '../testes/renderizar.tsx';
import { textos } from '../textos/pt-BR.ts';
import { Leitor } from './Leitor.tsx';

beforeEach(() => prepararPagina('escuro'));

describe('Leitor', () => {
  it('desenha número, título, parágrafos, itálico e mudança de cena', () => {
    simularServidor(configPadrao());
    renderizarComponente(
      <Leitor
        numero={1}
        titulo="O farol"
        texto={'Primeiro *parágrafo*.\n\nSegundo parágrafo.\n\n* * *\n\nTerceiro parágrafo.'}
      />,
    );

    expect(screen.getByText(textos.leitor.capitulo(1))).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'O farol' })).toBeInTheDocument();
    expect(screen.getByText('parágrafo').tagName).toBe('EM');
    expect(screen.getByText('Segundo parágrafo.')).toBeInTheDocument();
    expect(
      screen.getByRole('separator', { name: textos.leitor.mudancaDeCena }),
    ).toBeInTheDocument();
    expect(screen.getByText('Terceiro parágrafo.')).toBeInTheDocument();
  });

  it('mostra o cursor (pena) quando escrevendo, inclusive com o texto vazio', () => {
    simularServidor(configPadrao());
    const primeiro = renderizarComponente(
      <Leitor numero={1} titulo="" texto={'Um.\n\nDois.'} escrevendo />,
    );
    const paragrafos = primeiro.container.querySelectorAll('article p');
    const ultimo = paragrafos[paragrafos.length - 1];
    expect(ultimo?.querySelector('[aria-hidden="true"]')).not.toBeNull();
    primeiro.unmount();

    const vazio = renderizarComponente(<Leitor numero={1} titulo="" texto="" escrevendo />);
    expect(vazio.container.querySelector('article [aria-hidden="true"]')).not.toBeNull();
  });

  it('aplica largura, fonte e tamanho de letra da configuração', async () => {
    const config = configPadrao();
    config.aparencia.larguraDaLeitura = 'larga';
    config.aparencia.fonteDeLeitura = 'sem-serifa';
    config.aparencia.tamanhoDaLetra = 22;
    simularServidor(config);

    const { container } = renderizarComponente(<Leitor numero={1} titulo="" texto="Texto." />);
    const artigo = container.querySelector('article');
    await waitFor(() => {
      expect(artigo).toHaveAttribute('data-largura', 'larga');
      expect(artigo).toHaveAttribute('data-fonte', 'sem-serifa');
    });
    expect(artigo?.getAttribute('style')).toContain('--leitura-tamanho: 1.375rem');
  });
});
