import { describe, expect, it } from 'vitest';
import { FilaDeEscrita } from './filaDeEscrita.ts';

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('fila de escrita por arquivo', () => {
  it('no mesmo arquivo, uma tarefa por vez e na ordem do pedido', async () => {
    const fila = new FilaDeEscrita();
    const ordem: string[] = [];
    let ativas = 0;
    let maximoAtivas = 0;

    const tarefa = (nome: string, ms: number) => async () => {
      ativas++;
      maximoAtivas = Math.max(maximoAtivas, ativas);
      await esperar(ms);
      ordem.push(nome);
      ativas--;
    };

    await Promise.all([
      fila.executar('a.json', tarefa('primeira', 30)),
      fila.executar('a.json', tarefa('segunda', 5)),
      fila.executar('a.json', tarefa('terceira', 1)),
    ]);
    expect(ordem).toEqual(['primeira', 'segunda', 'terceira']);
    expect(maximoAtivas).toBe(1);
  });

  it('arquivos diferentes andam ao mesmo tempo', async () => {
    const fila = new FilaDeEscrita();
    let ativas = 0;
    let maximoAtivas = 0;
    const tarefa = async () => {
      ativas++;
      maximoAtivas = Math.max(maximoAtivas, ativas);
      await esperar(20);
      ativas--;
    };
    await Promise.all([fila.executar('a.json', tarefa), fila.executar('b.json', tarefa)]);
    expect(maximoAtivas).toBe(2);
  });

  it('um erro não trava as tarefas seguintes e chega a quem pediu', async () => {
    const fila = new FilaDeEscrita();
    const falha = fila.executar('a.json', () => Promise.reject(new Error('deu ruim')));
    const seguinte = fila.executar('a.json', () => Promise.resolve('ok'));
    await expect(falha).rejects.toThrow('deu ruim');
    await expect(seguinte).resolves.toBe('ok');
  });

  it('limpa a memória quando a fila esvazia', async () => {
    const fila = new FilaDeEscrita();
    await fila.executar('a.json', () => Promise.resolve());
    await esperar(5);
    expect(fila.tamanho).toBe(0);
  });
});
