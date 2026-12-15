import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { prepararPagina } from '../testes/renderizar.tsx';
import { ErroDeTarefa, executarTarefa } from './tarefas.ts';

const ID = 'abcd1234';
const Saida = z.object({ titulos: z.array(z.string()).length(2) });

interface Chamada {
  metodo: string;
  url: string;
}

/** Um servidor de mentira: a cada pergunta pelo trabalho, devolve o próximo retrato da lista. */
function servidor(retratos: object[]) {
  const chamadas: Chamada[] = [];
  let lidos = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      chamadas.push({ metodo: init?.method ?? 'GET', url });
      const json = (dados: unknown) =>
        Promise.resolve(new Response(JSON.stringify(dados), { status: 200 }));
      if (url === '/api/tarefas') return json({ trabalhoId: ID });
      if (url === `/api/trabalhos/${ID}/cancelar`) return json({});
      const retrato = retratos[Math.min(lidos++, retratos.length - 1)];
      return json(retrato);
    }),
  );
  return chamadas;
}

const trabalho = (estado: string, extra: object = {}) => ({
  formato: 1,
  id: ID,
  receita: 'tarefa_rapida',
  faixa: 'rapida',
  parametros: {},
  estado,
  criadoEm: '2026-12-15T10:00:00.000Z',
  passos: [],
  ...extra,
});

beforeEach(() => prepararPagina());
afterEach(() => vi.unstubAllGlobals());

describe('executarTarefa', () => {
  it('pede a tarefa, espera o trabalho terminar e devolve o JSON conferido', async () => {
    const chamadas = servidor([
      { trabalho: trabalho('rodando'), textos: {} },
      { trabalho: trabalho('concluido'), textos: { '1': '{"titulos":["A","B"]}' } },
    ]);
    const saida = await executarTarefa({ tarefa: 'sugerir_titulos', historiaId: 'h1' }, Saida);
    expect(saida.titulos).toEqual(['A', 'B']);
    expect(chamadas[0]).toEqual({ metodo: 'POST', url: '/api/tarefas' });
    expect(chamadas.filter((c) => c.url === `/api/trabalhos/${ID}`)).toHaveLength(2);
  });

  it('uma resposta fora do formato vira FORMATO_INVALIDO, com a mensagem pronta', async () => {
    servidor([{ trabalho: trabalho('concluido'), textos: { '1': '{"titulos":["só um"]}' } }]);
    await expect(executarTarefa({ tarefa: 'sugerir_titulos' }, Saida)).rejects.toMatchObject({
      codigo: 'FORMATO_INVALIDO',
      message: expect.stringContaining('formato') as string,
    });
    servidor([{ trabalho: trabalho('concluido'), textos: { '1': 'não é json' } }]);
    await expect(executarTarefa({ tarefa: 'sugerir_titulos' }, Saida)).rejects.toBeInstanceOf(
      ErroDeTarefa,
    );
  });

  it('um trabalho que falhou explica o que aconteceu e o que fazer', async () => {
    servidor([
      {
        trabalho: trabalho('falhou', { erro: { codigo: 'SEM_LOGIN', mensagem: 'técnico' } }),
        textos: {},
      },
    ]);
    const erro = await executarTarefa({ tarefa: 'sugerir_titulos' }, Saida).then(
      () => undefined,
      (e: unknown) => e as ErroDeTarefa,
    );
    if (!erro) throw new Error('Devia ter falhado');
    expect(erro).toMatchObject({ codigo: 'SEM_LOGIN' });
    expect(erro.message).toContain('sem login');
    expect(erro.message).not.toContain('técnico');
  });

  it('quando a cota acaba, cancela o trabalho para ele não ficar esperando uma decisão', async () => {
    const chamadas = servidor([{ trabalho: trabalho('aguardando_decisao'), textos: {} }]);
    await expect(executarTarefa({ tarefa: 'sugerir_titulos' }, Saida)).rejects.toMatchObject({
      codigo: 'COTA_ESGOTADA',
    });
    expect(chamadas).toContainEqual({ metodo: 'POST', url: `/api/trabalhos/${ID}/cancelar` });
  });

  it('cancelar o pedido cancela o trabalho', async () => {
    const chamadas = servidor([{ trabalho: trabalho('rodando'), textos: {} }]);
    const controle = new AbortController();
    const andamento = executarTarefa({ tarefa: 'sugerir_titulos' }, Saida, controle.signal);
    controle.abort();
    await expect(andamento).rejects.toMatchObject({ codigo: 'CANCELADO' });
    await vi.waitFor(() =>
      expect(chamadas).toContainEqual({ metodo: 'POST', url: `/api/trabalhos/${ID}/cancelar` }),
    );
  });
});
