import { configPadrao, type Config } from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { definirMidia } from './testes/preparar.ts';
import { CHAVE, prepararPagina, renderizarApp, simularServidor } from './testes/renderizar.tsx';
import { textos } from './textos/pt-BR.ts';

const temaAtual = () => document.documentElement.getAttribute('data-tema');

function configComTema(tema: Config['aparencia']['tema']): Config {
  const config = configPadrao();
  return { ...config, aparencia: { ...config.aparencia, tema } };
}

beforeEach(() => {
  prepararPagina('escuro');
});

describe('Biblioteca vazia', () => {
  it('mostra o título, a explicação da estante vazia e o menu lateral', async () => {
    simularServidor(configPadrao());
    renderizarApp('/');

    expect(screen.getByRole('heading', { level: 1, name: 'Biblioteca' })).toBeInTheDocument();
    expect(await screen.findByText(textos.biblioteca.vazio)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: textos.biblioteca.novoConto })).toBeInTheDocument();

    const menu = screen.getByRole('navigation', { name: 'Menu principal' });
    const biblioteca = within(menu).getByRole('link', { name: 'Biblioteca' });
    expect(biblioteca).toHaveAttribute('aria-current', 'page');
  });

  it('só mostra no menu o que já funciona (nada de etapas futuras, nem desabilitado)', () => {
    simularServidor(configPadrao());
    renderizarApp('/');
    const menu = screen.getByRole('navigation', { name: 'Menu principal' });
    expect(
      within(menu)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Biblioteca', 'Meu gosto', 'Atividade', 'Configurações']);
    for (const futuro of ['Personagens', 'Série']) {
      expect(within(menu).queryByText(futuro)).not.toBeInTheDocument();
    }
  });

  it('tem um único h1, as regiões nav e main e o link para pular ao conteúdo', () => {
    simularServidor(configPadrao());
    renderizarApp('/');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: textos.menu.pularParaOConteudo })).toHaveAttribute(
      'href',
      '#conteudo',
    );
  });

  it('um endereço que não existe mostra uma tela clara, com volta para a Biblioteca', async () => {
    simularServidor(configPadrao());
    renderizarApp('/personagens');
    expect(
      screen.getByRole('heading', { level: 1, name: textos.naoEncontrada.titulo }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: textos.naoEncontrada.voltar }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Biblioteca' }),
    ).toBeInTheDocument();
  });

  it('ao trocar de tela, o foco vai para o título', async () => {
    simularServidor(configPadrao());
    renderizarApp('/personagens');
    await userEvent.click(screen.getByRole('link', { name: textos.naoEncontrada.voltar }));
    const titulo = await screen.findByRole('heading', { level: 1, name: 'Biblioteca' });
    await waitFor(() => expect(titulo).toHaveFocus());
  });
});

describe('tema', () => {
  it('começa no tema que o servidor escreveu na página', () => {
    prepararPagina('claro');
    simularServidor(configComTema('claro'));
    renderizarApp('/');
    expect(temaAtual()).toBe('claro');
    expect(screen.getByRole('button', { name: textos.tema.trocarParaOEscuro })).toBeInTheDocument();
  });

  it('o botão do menu troca o tema na hora e grava na configuração, com a chave', async () => {
    const servidor = simularServidor(configPadrao());
    renderizarApp('/');

    await userEvent.click(screen.getByRole('button', { name: textos.tema.trocarParaOClaro }));
    expect(temaAtual()).toBe('claro');
    expect(screen.getByRole('button', { name: textos.tema.trocarParaOEscuro })).toBeInTheDocument();

    await waitFor(() => expect(servidor.pedidos.some((p) => p.metodo === 'PATCH')).toBe(true));
    const gravacao = servidor.pedidos.find((p) => p.metodo === 'PATCH');
    expect(gravacao?.url).toBe('/api/config');
    expect(gravacao?.corpo).toEqual({ aparencia: { tema: 'claro' } });
    expect(gravacao?.cabecalhos['x-chave']).toBe(CHAVE);

    await userEvent.click(screen.getByRole('button', { name: textos.tema.trocarParaOEscuro }));
    expect(temaAtual()).toBe('escuro');
  });

  it('Ctrl+Shift+L troca entre escuro e claro', async () => {
    simularServidor(configPadrao());
    renderizarApp('/');
    await userEvent.keyboard('{Control>}{Shift>}l{/Shift}{/Control}');
    expect(temaAtual()).toBe('claro');
    await userEvent.keyboard('{Control>}{Shift>}l{/Shift}{/Control}');
    expect(temaAtual()).toBe('escuro');
  });

  it('"Seguir o Windows" acompanha o sistema', async () => {
    prepararPagina('sistema');
    definirMidia('(prefers-color-scheme: dark)', false);
    simularServidor(configComTema('sistema'));
    renderizarApp('/');
    await waitFor(() => expect(temaAtual()).toBe('claro'));
    definirMidia('(prefers-color-scheme: dark)', true);
    await waitFor(() => expect(temaAtual()).toBe('escuro'));
    definirMidia('(prefers-color-scheme: dark)', false);
  });

  it('se outra janela mudou o tema, esta acompanha', async () => {
    const servidor = simularServidor(configPadrao());
    const { cliente } = renderizarApp('/');
    await screen.findByRole('button', { name: textos.tema.trocarParaOClaro });

    servidor.fetch.mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify(configComTema('claro')), { status: 200 })),
    );
    await cliente.invalidateQueries({ queryKey: ['config'] });
    await waitFor(() => expect(temaAtual()).toBe('claro'));
  });
});

describe('menu em janela estreita', () => {
  it('menos de 640 px: o menu vira um botão que abre e fecha, com o estado para o leitor de tela', async () => {
    simularServidor(configPadrao());
    renderizarApp('/');
    const botao = screen.getByRole('button', { name: textos.menu.abrir });
    expect(botao).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(botao);
    const aberto = screen.getByRole('button', { name: textos.menu.fechar });
    expect(aberto).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: 'Menu principal' })).toHaveAttribute(
      'data-aberto',
      'true',
    );
  });

  it('640 a 899 px: só ícones, e cada item continua com nome e ganha uma dica', async () => {
    definirMidia('(min-width: 640px) and (max-width: 899px)', true);
    simularServidor(configPadrao());
    renderizarApp('/');
    const link = screen.getByRole('link', { name: 'Biblioteca' });
    await userEvent.hover(link);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Biblioteca');
    definirMidia('(min-width: 640px) and (max-width: 899px)', false);
  });
});

describe('conexão com o servidor', () => {
  it('se a conexão de eventos cai, avisa com uma faixa; ao voltar, a faixa some', async () => {
    simularServidor(configPadrao());
    const fontes: FalsaFonte[] = [];
    class FalsaFonte {
      ouvintes = new Map<string, ((evento: Event) => void)[]>();
      constructor(public url: string) {
        fontes.push(this);
      }
      addEventListener(tipo: string, ouvinte: (evento: Event) => void) {
        this.ouvintes.set(tipo, [...(this.ouvintes.get(tipo) ?? []), ouvinte]);
      }
      emitir(tipo: string, dados?: unknown) {
        const evento =
          dados === undefined
            ? new Event(tipo)
            : new MessageEvent(tipo, { data: JSON.stringify(dados) });
        this.ouvintes.get(tipo)?.forEach((ouvinte) => ouvinte(evento));
      }
      close() {}
    }
    vi.stubGlobal('EventSource', FalsaFonte);

    renderizarApp('/');
    await waitFor(() => expect(fontes).toHaveLength(1));
    expect(fontes[0]?.url).toBe(`/api/eventos?chave=${CHAVE}`);
    expect(screen.queryByText(textos.conexao.perdida)).not.toBeInTheDocument();

    fontes[0]?.emitir('error');
    expect(await screen.findByText(textos.conexao.perdida)).toBeInTheDocument();

    fontes[0]?.emitir('open');
    await waitFor(() => expect(screen.queryByText(textos.conexao.perdida)).not.toBeInTheDocument());
  });
});
