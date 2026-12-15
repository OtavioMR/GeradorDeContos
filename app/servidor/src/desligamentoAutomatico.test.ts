import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DesligamentoAutomatico } from './desligamentoAutomatico.ts';

const MINUTO = 60_000;

describe('desligamento automático', () => {
  let janelas: number;
  let trabalhando: boolean;
  let desligou: number;
  let desligamento: DesligamentoAutomatico;

  beforeEach(() => {
    vi.useFakeTimers();
    janelas = 0;
    trabalhando = false;
    desligou = 0;
    desligamento = new DesligamentoAutomatico({
      esperaMs: 5 * MINUTO,
      janelasAbertas: () => janelas,
      trabalhando: () => trabalhando,
      aoDesligar: () => desligou++,
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('sem janela e sem trabalho, desliga depois de 5 minutos', () => {
    desligamento.reavaliar();
    vi.advanceTimersByTime(5 * MINUTO - 1);
    expect(desligou).toBe(0);
    vi.advanceTimersByTime(2);
    expect(desligou).toBe(1);
  });

  it('uma janela aberta cancela a contagem, e fechar recomeça do zero', () => {
    desligamento.reavaliar();
    vi.advanceTimersByTime(4 * MINUTO);
    janelas = 1;
    desligamento.reavaliar();
    expect(desligamento.contando).toBe(false);
    vi.advanceTimersByTime(10 * MINUTO);
    expect(desligou).toBe(0);

    janelas = 0;
    desligamento.reavaliar();
    vi.advanceTimersByTime(4 * MINUTO);
    expect(desligou).toBe(0);
    vi.advanceTimersByTime(MINUTO + 1);
    expect(desligou).toBe(1);
  });

  it('com geração rodando espera terminar e só então conta os 5 minutos', () => {
    trabalhando = true;
    desligamento.reavaliar();
    vi.advanceTimersByTime(30 * MINUTO);
    expect(desligou).toBe(0);

    trabalhando = false;
    desligamento.reavaliar();
    vi.advanceTimersByTime(4 * MINUTO);
    expect(desligou).toBe(0);
    vi.advanceTimersByTime(MINUTO + 1);
    expect(desligou).toBe(1);
  });

  it('se alguém entrar sem avisar durante a contagem, não desliga', () => {
    desligamento.reavaliar();
    janelas = 1;
    vi.advanceTimersByTime(5 * MINUTO + 1);
    expect(desligou).toBe(0);
  });
});
