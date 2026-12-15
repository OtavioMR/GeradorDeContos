import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Sun } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { renderizarComponente } from '../testes/renderizar.tsx';
import { Botao } from './Botao.tsx';
import { BotaoIcone } from './BotaoIcone.tsx';
import { Faixa } from './Faixa.tsx';
import { Vazio } from './Vazio.tsx';

describe('Botao', () => {
  it('desenha as quatro variantes e a versão grande', () => {
    renderizarComponente(
      <>
        <Botao variante="principal">Escrever capítulo</Botao>
        <Botao>Normal</Botao>
        <Botao variante="discreto">Discreto</Botao>
        <Botao variante="perigo">Esvaziar a lixeira</Botao>
        <Botao grande>Continuar lendo</Botao>
      </>,
    );
    expect(screen.getAllByRole('button')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Escrever capítulo' })).toHaveClass('principal');
    expect(screen.getByRole('button', { name: 'Esvaziar a lixeira' })).toHaveClass('perigo');
    expect(screen.getByRole('button', { name: 'Continuar lendo' })).toHaveClass('grande');
  });

  it('chama a ação ao clicar', async () => {
    const aoClicar = vi.fn();
    renderizarComponente(<Botao onClick={aoClicar}>Salvar</Botao>);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(aoClicar).toHaveBeenCalledOnce();
  });

  it('ocupado: fica desabilitado, avisa o leitor de tela e não clica', async () => {
    const aoClicar = vi.fn();
    renderizarComponente(
      <Botao ocupado onClick={aoClicar}>
        Escrevendo…
      </Botao>,
    );
    const botao = screen.getByRole('button', { name: 'Escrevendo…' });
    expect(botao).toBeDisabled();
    expect(botao).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(botao);
    expect(aoClicar).not.toHaveBeenCalled();
  });

  it('funciona só com o teclado', async () => {
    const aoClicar = vi.fn();
    renderizarComponente(<Botao onClick={aoClicar}>Abrir</Botao>);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(aoClicar).toHaveBeenCalledOnce();
  });
});

describe('BotaoIcone', () => {
  it('tem nome para leitor de tela e mostra a dica ao receber o foco', async () => {
    renderizarComponente(<BotaoIcone rotulo="Trocar tema" icone={<Sun aria-hidden="true" />} />);
    const botao = screen.getByRole('button', { name: 'Trocar tema' });
    await userEvent.tab();
    expect(botao).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Trocar tema');
  });
});

describe('Vazio', () => {
  it('mostra a frase que explica e, quando há, a ação', () => {
    renderizarComponente(
      <Vazio acao={<Botao variante="principal">Novo conto</Botao>}>A estante está vazia.</Vazio>,
    );
    expect(screen.getByText('A estante está vazia.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Novo conto' })).toBeInTheDocument();
  });

  it('sem ação, só o texto', () => {
    renderizarComponente(<Vazio>Nada sendo escrito agora.</Vazio>);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('Faixa', () => {
  it('é uma região de estado, lida sem interromper', () => {
    renderizarComponente(
      <Faixa titulo="Este capítulo está incompleto">O texto até aqui está salvo.</Faixa>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Este capítulo está incompleto');
    expect(screen.getByRole('status')).toHaveTextContent('O texto até aqui está salvo.');
  });
});
