import { describe, expect, it } from 'vitest';
import { fraseEm } from './frase.ts';

describe('fraseEm', () => {
  const texto = 'Primeira frase.\n\n* * *\n\n*Segunda* frase! Última frase?';

  it('acha a frase na altura da posição, sem as marcas do texto', () => {
    expect(fraseEm(texto, 0)).toBe('Primeira frase.');
    expect(fraseEm(texto, 0.5)).toBe('Segunda frase!');
    expect(fraseEm(texto, 1)).toBe('Última frase?');
  });
});
