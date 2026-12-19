import { opcoesDaEscala } from '@gc/compartilhado';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderizarComponente } from '../testes/renderizar.tsx';
import { Escala } from './Escala.tsx';

const OPCOES = opcoesDaEscala(['reservado', 'expansivo']);

function Teste({ inicial }: { inicial?: string }) {
  const [valor, setValor] = useState<string | undefined>(inicial);
  return (
    <>
      <Escala
        rotulo="Reservado ou expansivo"
        opcoes={OPCOES}
        extremos={['reservado', 'expansivo']}
        valor={valor}
        aoMudar={setValor}
      />
      <output aria-label="valor">{valor ?? ''}</output>
    </>
  );
}

describe('Escala', () => {
  it('é um grupo de rádio de 5 pontos, com os extremos escritos nas pontas', () => {
    renderizarComponente(<Teste />);
    const grupo = screen.getByRole('radiogroup', { name: 'Reservado ou expansivo' });
    expect(grupo).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByText('Reservado')).toBeInTheDocument();
    expect(screen.getByText('Expansivo')).toBeInTheDocument();
    for (const ponto of screen.getAllByRole('radio')) {
      expect(ponto).toHaveAttribute('aria-checked', 'false');
    }
  });

  it('clicar escolhe um dos 5 textos', async () => {
    renderizarComponente(<Teste />);
    await userEvent.click(screen.getByRole('radio', { name: 'Mais expansivo' }));
    expect(screen.getByLabelText('valor')).toHaveTextContent('Mais expansivo');
    expect(screen.getByRole('radio', { name: 'Mais expansivo' })).toBeChecked();
  });

  it('as setas andam entre os pontos e escolhem; Home e End vão às pontas', async () => {
    renderizarComponente(<Teste inicial="No meio" />);
    // O Tab entra pelo ponto escolhido
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'No meio' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByLabelText('valor')).toHaveTextContent('Mais expansivo');
    expect(screen.getByRole('radio', { name: 'Mais expansivo' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(screen.getByLabelText('valor')).toHaveTextContent('Mais reservado');
    await userEvent.keyboard('{End}');
    expect(screen.getByLabelText('valor')).toHaveTextContent('Muito expansivo');
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByLabelText('valor')).toHaveTextContent('Muito expansivo');
    await userEvent.keyboard('{Home}');
    expect(screen.getByLabelText('valor')).toHaveTextContent('Muito reservado');
  });
});
