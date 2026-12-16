import { configPadrao, type Trabalho } from '@gc/compartilhado';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { prepararPagina, renderizarApp, simularServidor } from '../testes/renderizar.tsx';
import { textos } from '../textos/pt-BR.ts';
import { escritasDeFora } from './AvisoDeSegundoPlano.tsx';

beforeEach(() => prepararPagina('escuro'));

function trabalho(mudancas: Partial<Trabalho> = {}): Trabalho {
  return {
    formato: 1,
    id: 'trab0001',
    faixa: 'longa',
    receita: 'gerar_capitulo',
    estado: 'concluido',
    historiaId: 'hist0001',
    capitulo: 1,
    parametros: {},
    criadoEm: '2026-12-15T10:00:00.000Z',
    iniciadoEm: '2026-12-15T10:00:01.000Z',
    terminadoEm: '2026-12-15T10:05:00.000Z',
    passos: [
      { numero: 1, rotulo: 'Plano', tarefa: 'plano_de_cenas', estado: 'concluido' },
      {
        numero: 2,
        rotulo: 'Cena 1',
        tarefa: 'escrever_cena',
        estado: 'concluido',
        palavras: 1200,
      },
    ],
    ...mudancas,
  };
}

describe('escritasDeFora', () => {
  const vistoEm = '2026-12-15T10:02:00.000Z';

  it('detecta capítulo concluído depois de vistoEm e ignora os anteriores', () => {
    const lista = [
      trabalho({ id: 'depois01', terminadoEm: '2026-12-15T10:03:00.000Z' }),
      trabalho({ id: 'antes001', terminadoEm: '2026-12-15T10:01:00.000Z' }),
      trabalho({ id: 'igual001', terminadoEm: vistoEm }),
    ];
    expect(escritasDeFora(lista, vistoEm, [])).toEqual([{ trabalho: lista[0], tipo: 'pronto' }]);
  });

  it('ignora soPlano, dispensados e concluídos sem vistoEm', () => {
    const lista = [
      trabalho({ id: 'plano001', parametros: { soPlano: true } }),
      trabalho({ id: 'disp0001' }),
      trabalho({ id: 'normal01' }),
    ];
    expect(escritasDeFora(lista, vistoEm, ['disp0001'])).toEqual([
      { trabalho: lista[2], tipo: 'pronto' },
    ]);
    expect(escritasDeFora(lista, undefined, [])).toEqual([]);
  });

  it('mostra escrita interrompida mesmo sem vistoEm', () => {
    const lista = [trabalho({ id: 'interr01', estado: 'interrompido', terminadoEm: undefined })];
    expect(escritasDeFora(lista, undefined, [])).toEqual([{ trabalho: lista[0], tipo: 'parou' }]);
  });
});

describe('AvisoDeSegundoPlano', () => {
  it('mostra a faixa com "Ler agora" e dispensar grava em localStorage', async () => {
    localStorage.setItem('gc:visto-em', '2026-12-15T10:02:00.000Z');
    simularServidor(configPadrao(), {
      '/api/trabalhos': [trabalho({ id: 'fora0001', terminadoEm: '2026-12-15T10:04:00.000Z' })],
    });

    renderizarApp('/');
    const t = textos.capitulo.foraDaJanela;
    expect(await screen.findByText(t.pronto(1, 1200))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: t.lerAgora })).toHaveAttribute(
      'href',
      '/historia/hist0001/capitulo/1',
    );

    await userEvent.click(screen.getByRole('button', { name: t.dispensar }));
    await waitFor(() => expect(screen.queryByText(t.pronto(1, 1200))).not.toBeInTheDocument());
    expect(JSON.parse(localStorage.getItem('gc:dispensados') ?? '[]')).toContain('fora0001');
  });
});
