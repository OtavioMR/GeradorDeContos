import { campoPorId, type Campo, type Escolha } from '@gc/compartilhado';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderizarComponente } from '../testes/renderizar.tsx';
import { CampoDaHistoria } from './CampoDaHistoria.tsx';
import { MarcaDeOrigem } from './MarcaDeOrigem.tsx';
import { Opcoes } from './Opcoes.tsx';
import { PassoAPasso } from './PassoAPasso.tsx';

const campo = (id: string): Campo => {
  const achado = campoPorId(id);
  if (!achado) throw new Error(id);
  return achado;
};

describe('MarcaDeOrigem', () => {
  it('escreve a marca por extenso, nunca só com cor', () => {
    renderizarComponente(
      <>
        <MarcaDeOrigem marca="eu" />
        <MarcaDeOrigem marca="ia_decide" />
        <MarcaDeOrigem marca="ia_decidiu" />
        <MarcaDeOrigem marca="tanto_faz" />
        <MarcaDeOrigem marca="aberto" />
      </>,
    );
    for (const texto of ['Eu defini', 'A IA decide', 'A IA decidiu', 'Tanto faz', 'Em aberto']) {
      expect(screen.getByText(texto)).toBeInTheDocument();
    }
  });

  it('com ação vira um botão que volta a escolha para a IA', async () => {
    const aoClicar = vi.fn();
    renderizarComponente(<MarcaDeOrigem marca="eu" aoClicar={aoClicar} />);
    await userEvent.click(screen.getByRole('button', { name: /^Eu defini/ }));
    expect(aoClicar).toHaveBeenCalledOnce();
  });
});

describe('Opcoes', () => {
  function Teste({ multipla = false }: { multipla?: boolean }) {
    const [valores, setValores] = useState<string[]>([]);
    return (
      <>
        <Opcoes
          rotulo="Clima"
          opcoes={['Leve', 'Tensa']}
          valores={valores}
          multipla={multipla}
          aoMudar={setValores}
        />
        <output aria-label="escolhidos">{valores.join('|')}</output>
      </>
    );
  }
  const escolhidos = () => screen.getByLabelText('escolhidos').textContent;

  it('escolha única troca a opção marcada', async () => {
    renderizarComponente(<Teste />);
    await userEvent.click(screen.getByRole('button', { name: 'Leve' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tensa' }));
    expect(escolhidos()).toBe('Tensa');
    expect(screen.getByRole('button', { name: 'Tensa' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Leve' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('escolha múltipla liga e desliga cada opção', async () => {
    renderizarComponente(<Teste multipla />);
    await userEvent.click(screen.getByRole('button', { name: 'Leve' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tensa' }));
    expect(escolhidos()).toBe('Leve|Tensa');
    await userEvent.click(screen.getByRole('button', { name: 'Leve' }));
    expect(escolhidos()).toBe('Tensa');
  });

  it('"Outra…" abre um campo para escrever do meu jeito', async () => {
    renderizarComponente(<Teste />);
    await userEvent.click(screen.getByRole('button', { name: 'Outra…' }));
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Clima: outra resposta' }),
      'Estranha',
    );
    expect(escolhidos()).toBe('Estranha');
  });
});

describe('PassoAPasso', () => {
  const passos = [
    { id: 'a', rotulo: 'Primeiro' },
    { id: 'b', rotulo: 'Segundo' },
    { id: 'c', rotulo: 'Terceiro' },
  ] as const;

  it('só os passos já feitos são clicáveis, e o atual é marcado', async () => {
    const aoIr = vi.fn();
    renderizarComponente(<PassoAPasso rotulo="Passos" passos={passos} atual="c" aoIr={aoIr} />);
    const nav = screen.getByRole('navigation', { name: 'Passos' });
    expect(within(nav).getAllByRole('button')).toHaveLength(2);
    expect(nav.querySelector('[aria-current="step"]')).toHaveTextContent('Terceiro');
    await userEvent.click(within(nav).getByRole('button', { name: /^Primeiro/ }));
    expect(aoIr).toHaveBeenCalledWith('a');
  });
});

const DECIDE_A_IA: Escolha = { origem: 'ia' };

describe('CampoDaHistoria', () => {
  function Teste({
    id = 'atmosfera',
    inicial = DECIDE_A_IA,
    sugerir = vi.fn().mockResolvedValue([
      { valor: 'Tensa', motivo: 'A trama pede.' },
      { valor: 'Leve', motivo: 'Alivia.' },
      { valor: 'Sombria', motivo: 'Combina.' },
    ]),
    decidir = vi.fn().mockResolvedValue({ valor: 'Sombria', justificativa: 'Pelo gênero.' }),
  } = {}) {
    const [escolha, setEscolha] = useState<Escolha>(inicial);
    return (
      <CampoDaHistoria
        campo={campo(id)}
        escolha={escolha}
        nomeDaIA="Claude Haiku"
        aoMudar={setEscolha}
        sugerir={sugerir}
        decidir={decidir}
      />
    );
  }

  it('escolher uma opção vira "Eu defini" e clicar na marca devolve para "A IA decide"', async () => {
    renderizarComponente(<Teste />);
    expect(screen.getByText('A IA decide')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tensa' }));
    expect(screen.getByText('Eu defini')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Eu defini/ }));
    expect(screen.getByText('A IA decide')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tensa' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('Sugerir mostra as opções com o motivo, e "Usar esta" escolhe uma', async () => {
    const sugerir = vi.fn().mockResolvedValue([
      { valor: 'Tensa', motivo: 'A trama pede.' },
      { valor: 'Leve', motivo: 'Alivia.' },
    ]);
    renderizarComponente(<Teste sugerir={sugerir} />);
    await userEvent.click(screen.getByRole('button', { name: /^Sugerir/ }));
    const painel = await screen.findByRole('region', { name: 'Sugestões da IA' });
    expect(within(painel).getByText('A trama pede.')).toBeInTheDocument();
    await userEvent.click(within(painel).getByRole('button', { name: /^Usar esta\s*: Leve/ }));
    expect(screen.queryByRole('region', { name: 'Sugestões da IA' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Leve' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Eu defini')).toBeInTheDocument();
    expect(sugerir).toHaveBeenCalledWith([]);
  });

  it('"Outras 3" pede mais, sem repetir as que já vieram', async () => {
    const sugerir = vi
      .fn()
      .mockResolvedValueOnce([{ valor: 'Tensa', motivo: 'a' }])
      .mockResolvedValueOnce([{ valor: 'Leve', motivo: 'b' }]);
    renderizarComponente(<Teste sugerir={sugerir} />);
    await userEvent.click(screen.getByRole('button', { name: /^Sugerir/ }));
    await screen.findByRole('region', { name: 'Sugestões da IA' });
    await userEvent.click(screen.getByRole('button', { name: 'Outras 3' }));
    await waitFor(() => expect(sugerir).toHaveBeenLastCalledWith(['Tensa']));
    const painel = screen.getByRole('region', { name: 'Sugestões da IA' });
    expect(await within(painel).findByText('b')).toBeInTheDocument();
  });

  it('Decide por mim vira "A IA decidiu", com o motivo à vista', async () => {
    renderizarComponente(<Teste />);
    await userEvent.click(screen.getByRole('button', { name: /^Decide por mim/ }));
    expect(await screen.findByText('A IA decidiu')).toBeInTheDocument();
    expect(screen.getByText('Motivo: Pelo gênero.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sombria' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('Tanto faz deixa a escolha livre, sem opção marcada', async () => {
    renderizarComponente(<Teste inicial={{ valor: 'Tensa', origem: 'eu' }} />);
    await userEvent.click(screen.getByRole('button', { name: /^Tanto faz/ }));
    expect(screen.getAllByText('Tanto faz').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Tensa' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('o final pode ficar em aberto, e os outros campos não têm essa ação', async () => {
    renderizarComponente(<Teste id="final" inicial={{ origem: 'ia' }} />);
    await userEvent.click(screen.getByRole('button', { name: /^Deixar em aberto/ }));
    expect(screen.getByText('Em aberto')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Deixar em aberto/ })).not.toBeInTheDocument();
  });

  it('um erro da IA aparece escrito, sem mudar a escolha', async () => {
    const decidir = vi.fn().mockRejectedValue(new Error('A cota da IA acabou.'));
    renderizarComponente(<Teste decidir={decidir} />);
    await userEvent.click(screen.getByRole('button', { name: /^Decide por mim/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('A cota da IA acabou.');
    expect(screen.getByText('A IA decide')).toBeInTheDocument();
  });

  it('campo de texto livre grava o que escrevo como "Eu defini"', async () => {
    renderizarComponente(<Teste id="onde_e_quando" />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Onde e quando' }), 'Recife');
    expect(screen.getByText('Eu defini')).toBeInTheDocument();
  });
});
