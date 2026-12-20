import { describe, expect, it } from 'vitest';
import { descreverNumeros, planoDaMudancaDeTotal } from './index.ts';

const capitulos = Array.from({ length: 10 }, (_, i) => ({
  numero: i + 1,
  travado: i + 1 === 6,
  situacao: i < 2 ? ('escrito' as const) : ('planejado' as const),
}));

describe('mudança do número de capítulos', () => {
  it('de 10 para 12 só replaneja o que não foi escrito nem travado', () => {
    const plano = planoDaMudancaDeTotal(capitulos, 12, [3]);
    expect(plano.mantidos).toEqual([1, 2, 3, 6]);
    expect(plano.replanejados).toEqual([4, 5, 7, 8, 9, 10]);
    expect(plano.novos).toEqual([11, 12]);
    expect(plano.removidos).toEqual([]);
  });

  it('não deixa cortar um capítulo protegido e lista os que saem', () => {
    const plano = planoDaMudancaDeTotal(capitulos, 7, []);
    expect(plano.minimo).toBe(6);
    expect(plano.removidos).toEqual([8, 9, 10]);
    expect(planoDaMudancaDeTotal([], 5, []).minimo).toBe(2);
  });

  it('descreve os números em faixas', () => {
    expect(descreverNumeros([7, 1, 2, 3, 5])).toBe('1 a 3, 5 e 7');
    expect(descreverNumeros([11, 12])).toBe('11 e 12');
    expect(descreverNumeros([4])).toBe('4');
    expect(descreverNumeros([])).toBe('');
  });
});
