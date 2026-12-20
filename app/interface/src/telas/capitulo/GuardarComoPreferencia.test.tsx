import { configPadrao } from '@gc/compartilhado';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  prepararPagina,
  renderizarComponente,
  simularServidor,
  type PedidoFeito,
} from '../../testes/renderizar.tsx';
import { ID_DO_TRABALHO, retratoDoTrabalho } from '../../testes/personagens.ts';
import { textos } from '../../textos/pt-BR.ts';
import { GuardarComoPreferencia, chaveDaPreferencia } from './GuardarComoPreferencia.tsx';

const t = textos.preferencia;
const PEDIDO = 'Ela devia estar mais magoada na cena do corredor.';
const REGRA = { texto: 'Mostrar a mágoa pelos gestos, sem explicar', tipo: 'fazer' };

beforeEach(() => {
  prepararPagina('escuro');
  localStorage.clear();
});

function desenhar(trabalhoId = 'trab0001') {
  return renderizarComponente(
    <MemoryRouter>
      <GuardarComoPreferencia trabalhoId={trabalhoId} historiaId="h0000001" pedido={PEDIDO} />
    </MemoryRouter>,
  );
}

const feitos = (pedidos: PedidoFeito[], metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url.startsWith(url));

describe('Guardar como preferência?', () => {
  it('pede a regra à IA, deixa editar e guarda em Meu gosto como aprendida', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: retratoDoTrabalho('concluido', REGRA),
      'POST /api/gosto/regras': {
        id: 'r0000001',
        ...REGRA,
        ativa: true,
        origem: 'aprendida',
        criadaEm: '2026-12-20T10:00:00.000Z',
      },
    });
    desenhar();

    expect(screen.getByRole('heading', { name: t.titulo })).toBeInTheDocument();
    expect(screen.getByText(t.voceDisse(PEDIDO))).toBeInTheDocument();
    expect(screen.getByText(t.pensando)).toBeInTheDocument();

    const campo = await screen.findByRole('textbox', { name: t.regraProposta }, { timeout: 3000 });
    expect(campo).toHaveValue(REGRA.texto);
    expect(feitos(pedidos, 'POST', '/api/tarefas')[0]?.corpo).toEqual({
      tarefa: 'generalizar_preferencia',
      parametros: { pedido: PEDIDO },
    });

    await userEvent.clear(campo);
    await userEvent.type(campo, 'Mostrar a mágoa pelos gestos');
    await userEvent.selectOptions(screen.getByLabelText(t.tipo), 'evitar');
    await userEvent.click(screen.getByRole('button', { name: t.guardar }));

    await waitFor(() => expect(feitos(pedidos, 'POST', '/api/gosto/regras')).toHaveLength(1));
    expect(feitos(pedidos, 'POST', '/api/gosto/regras')[0]?.corpo).toEqual({
      texto: 'Mostrar a mágoa pelos gestos',
      tipo: 'evitar',
      historiaDeOrigem: 'h0000001',
    });
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: t.titulo })).not.toBeInTheDocument(),
    );
    expect(localStorage.getItem(chaveDaPreferencia('trab0001'))).toBe('1');
    expect(await screen.findByText(t.guardada)).toBeInTheDocument();
  });

  it('"Agora não" some com a pergunta e não guarda nada, nem depois de recarregar', async () => {
    const { pedidos } = simularServidor(configPadrao(), {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: retratoDoTrabalho('concluido', REGRA),
    });
    const primeira = desenhar();
    await screen.findByRole('textbox', { name: t.regraProposta }, { timeout: 3000 });
    await userEvent.click(screen.getByRole('button', { name: t.agoraNao }));
    expect(screen.queryByRole('heading', { name: t.titulo })).not.toBeInTheDocument();
    expect(feitos(pedidos, 'POST', '/api/gosto/regras')).toHaveLength(0);
    primeira.unmount();

    desenhar();
    expect(screen.queryByRole('heading', { name: t.titulo })).not.toBeInTheDocument();
    expect(feitos(pedidos, 'POST', '/api/tarefas')).toHaveLength(1);
  });

  it('com a regra vazia o botão Guardar fica desligado', async () => {
    simularServidor(configPadrao(), {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: retratoDoTrabalho('concluido', REGRA),
    });
    desenhar();
    const campo = await screen.findByRole('textbox', { name: t.regraProposta }, { timeout: 3000 });
    await userEvent.clear(campo);
    expect(screen.getByRole('button', { name: t.guardar })).toBeDisabled();
  });

  it('se a IA falha, avisa e deixa tentar de novo ou dizer "agora não"', async () => {
    let tentativas = 0;
    simularServidor(configPadrao(), {
      'POST /api/tarefas': { trabalhoId: ID_DO_TRABALHO },
      [`GET /api/trabalhos/${ID_DO_TRABALHO}`]: () => {
        tentativas += 1;
        return tentativas === 1
          ? {
              ...retratoDoTrabalho('concluido'),
              trabalho: {
                ...retratoDoTrabalho('concluido').trabalho,
                estado: 'falhou',
                erro: { codigo: 'FORMATO_INVALIDO', mensagem: 'x' },
              },
            }
          : retratoDoTrabalho('concluido', REGRA);
      },
    });
    desenhar();
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.agoraNao })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t.tentarDeNovo }));
    expect(
      await screen.findByRole('textbox', { name: t.regraProposta }, { timeout: 3000 }),
    ).toHaveValue(REGRA.texto);
  });
});
