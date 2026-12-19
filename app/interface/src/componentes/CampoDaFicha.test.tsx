import { campoDaFichaPorId, type CampoDaFicha as CampoDoCatalogo } from '@gc/compartilhado';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderizarComponente } from '../testes/renderizar.tsx';
import { CampoDaFicha } from './CampoDaFicha.tsx';

const campo = (id: string): CampoDoCatalogo => {
  const achado = campoDaFichaPorId(id);
  if (!achado) throw new Error(id);
  return achado;
};

const OPCOES = [
  { valor: 'Rival', motivo: 'Cria atrito.' },
  { valor: 'Amigo', motivo: 'Dá apoio.' },
  { valor: 'Família', motivo: 'Tem história em comum.' },
];

describe('CampoDaFicha', () => {
  it('campo vazio não tem marca; ao digitar vira "Eu defini" e avisa depois de um tempo', async () => {
    const aoMudar = vi.fn();
    renderizarComponente(
      <CampoDaFicha
        campo={campo('nome')}
        escolha={undefined}
        nomeDaIA="Claude Haiku"
        aoMudar={aoMudar}
      />,
    );
    expect(screen.queryByText('Eu defini')).not.toBeInTheDocument();
    expect(screen.queryByText('A IA decidiu')).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole('textbox', { name: 'Nome' }), 'I');
    expect(aoMudar).toHaveBeenLastCalledWith({ valor: 'I', origem: 'eu' }, false);
  });

  it('apagar o texto esvazia o campo', async () => {
    const aoMudar = vi.fn();
    renderizarComponente(
      <CampoDaFicha
        campo={campo('nome')}
        escolha={{ valor: 'I', origem: 'eu' }}
        nomeDaIA="Claude Haiku"
        aoMudar={aoMudar}
      />,
    );
    expect(screen.getByText('Eu defini')).toBeInTheDocument();
    await userEvent.clear(screen.getByRole('textbox', { name: 'Nome' }));
    expect(aoMudar).toHaveBeenLastCalledWith(null, false);
  });

  it('"A IA decidiu" mostra o motivo; clicar na marca marca como revisado e mantém o valor', async () => {
    const aoMudar = vi.fn();
    renderizarComponente(
      <CampoDaFicha
        campo={campo('medos')}
        escolha={{ valor: 'Ficar sozinha', origem: 'ia', justificativa: 'Combina com o apego.' }}
        nomeDaIA="Claude Haiku"
        aoMudar={aoMudar}
      />,
    );
    expect(screen.getByText('Motivo: Combina com o apego.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^A IA decidiu/ }));
    expect(aoMudar).toHaveBeenCalledWith({ valor: 'Ficar sozinha', origem: 'eu' }, true);
  });

  it('"Sugerir" abre o painel; "Usar esta" vira "Eu defini" e "Outras 3" evita as já vistas', async () => {
    const aoMudar = vi.fn();
    const sugerir = vi.fn().mockResolvedValue(OPCOES);
    renderizarComponente(
      <CampoDaFicha
        campo={campo('papel')}
        escolha={undefined}
        nomeDaIA="Claude Haiku"
        aoMudar={aoMudar}
        sugerir={sugerir}
        decidir={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Sugerir/ }));
    expect(sugerir).toHaveBeenCalledWith([]);
    const painel = await screen.findByRole('region', { name: 'Sugestões da IA' });
    expect(within(painel).getByText('Cria atrito.')).toBeInTheDocument();

    await userEvent.click(within(painel).getByRole('button', { name: /Outras 3/ }));
    expect(sugerir).toHaveBeenLastCalledWith(['Rival', 'Amigo', 'Família']);

    await userEvent.click(within(painel).getByRole('button', { name: /^Usar esta\s*: Amigo/ }));
    expect(aoMudar).toHaveBeenCalledWith({ valor: 'Amigo', origem: 'eu' }, true);
    expect(screen.queryByRole('region', { name: 'Sugestões da IA' })).not.toBeInTheDocument();
  });

  it('"Decide por mim" grava com origem da IA e a justificativa', async () => {
    const aoMudar = vi.fn();
    const decidir = vi.fn().mockResolvedValue({ valor: 'Rival', justificativa: 'Cria atrito.' });
    renderizarComponente(
      <CampoDaFicha
        campo={campo('papel')}
        escolha={undefined}
        nomeDaIA="Claude Haiku"
        aoMudar={aoMudar}
        sugerir={vi.fn()}
        decidir={decidir}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Decide por mim/ }));
    expect(aoMudar).toHaveBeenCalledWith(
      { valor: 'Rival', origem: 'ia', justificativa: 'Cria atrito.' },
      true,
    );
  });

  it('mostra "A IA está pensando…" e o erro no lugar', async () => {
    const decidir = vi.fn().mockRejectedValue(new Error('A IA não conseguiu responder agora.'));
    renderizarComponente(
      <CampoDaFicha
        campo={campo('papel')}
        escolha={undefined}
        nomeDaIA="Claude Haiku"
        aoMudar={vi.fn()}
        sugerir={vi.fn()}
        decidir={decidir}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Decide por mim/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A IA não conseguiu responder agora.',
    );
    expect(screen.queryByText('A IA está pensando…')).not.toBeInTheDocument();
  });

  it('sem as ações de IA (inspirado em mim), não há Sugerir nem Decide por mim', () => {
    renderizarComponente(
      <CampoDaFicha
        campo={campo('papel')}
        escolha={undefined}
        nomeDaIA="Claude Haiku"
        aoMudar={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /Sugerir/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Decide por mim/ })).not.toBeInTheDocument();
  });

  it('escolha múltipla junta os valores; escala guarda um dos 5 textos; o aviso do sotaque é fixo', async () => {
    const aoMudar = vi.fn();
    const { rerender } = renderizarComponente(
      <CampoDaFicha campo={campo('tracos')} escolha={undefined} nomeDaIA="x" aoMudar={aoMudar} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Leal' }));
    expect(aoMudar).toHaveBeenLastCalledWith({ valor: 'Leal', origem: 'eu' }, true);
    rerender(<span />);

    renderizarComponente(
      <CampoDaFicha
        campo={campo('escala_expansivo')}
        escolha={undefined}
        nomeDaIA="x"
        aoMudar={aoMudar}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Mais reservado' }));
    expect(aoMudar).toHaveBeenLastCalledWith({ valor: 'Mais reservado', origem: 'eu' }, true);

    renderizarComponente(
      <CampoDaFicha campo={campo('sotaque')} escolha={undefined} nomeDaIA="x" aoMudar={aoMudar} />,
    );
    expect(screen.getByText(/com respeito e moderação/)).toBeInTheDocument();
  });
});
