import { describe, expect, it } from 'vitest';
import {
  ConfigDaSerie,
  NumeroDeCapitulosSugerido,
  passosDoPlanejamento,
  tamanhoDoCapitulo,
} from './index.ts';

describe('séries (compartilhado)', () => {
  it('devolve os passos certos para conto e série nos dois ritmos', () => {
    expect(passosDoPlanejamento('conto', 'rapido')).toEqual([
      'premissa',
      'tamanho',
      'resumo',
      'biblia',
    ]);
    expect(passosDoPlanejamento('serie', 'rapido')).toEqual([
      'premissa',
      'formato',
      'resumo',
      'biblia',
    ]);
    expect(passosDoPlanejamento('serie', 'completo')).toEqual([
      'premissa',
      'formato',
      'conceito',
      'elenco',
      'dinamica',
      'tom',
      'acontecimentos',
      'final',
      'resumo',
      'biblia',
    ]);
  });

  it('valida ConfigDaSerie e rejeita chaves inválidas ou capítulos fora do limite', () => {
    expect(
      ConfigDaSerie.safeParse({
        capitulosPlanejados: 10,
        tamanhoPorCapitulo: { '5': { tipo: 'gigante' } },
      }).success,
    ).toBe(true);
    expect(ConfigDaSerie.safeParse({ capitulosPlanejados: 1 }).success).toBe(false);
    expect(ConfigDaSerie.safeParse({ capitulosPlanejados: 101 }).success).toBe(false);
    expect(
      ConfigDaSerie.safeParse({
        capitulosPlanejados: 10,
        tamanhoPorCapitulo: { '0': { tipo: 'curto' } },
      }).success,
    ).toBe(false);
    expect(
      ConfigDaSerie.safeParse({
        capitulosPlanejados: 10,
        tamanhoPorCapitulo: { abc: { tipo: 'curto' } },
      }).success,
    ).toBe(false);
  });

  it('resolve o tamanho por capítulo com fallback para o tamanho padrão', () => {
    const historia = {
      tamanho: { tipo: 'normal' as const },
      serie: {
        capitulosPlanejados: 10,
        tamanhoPorCapitulo: { '5': { tipo: 'gigante' as const } },
      },
    };
    expect(tamanhoDoCapitulo(historia, 1)).toEqual({ tipo: 'normal' });
    expect(tamanhoDoCapitulo(historia, 5)).toEqual({ tipo: 'gigante' });
  });

  it('valida NumeroDeCapitulosSugerido', () => {
    expect(
      NumeroDeCapitulosSugerido.safeParse({
        capitulos: 12,
        motivo: 'Combina com uma trama de slow burn e dois núcleos familiares.',
      }).success,
    ).toBe(true);
    expect(
      NumeroDeCapitulosSugerido.safeParse({ capitulos: 1, motivo: 'Curto demais.' }).success,
    ).toBe(false);
  });
});
