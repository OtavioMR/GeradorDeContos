import { describe, expect, it } from 'vitest';
import { secaoDoCursor, secoesDoGuia } from './secoes.ts';

const TEXTO =
  '# Guia\n\nIntro\n\n## 1. Gosto\nTexto\n### 1.1. Detalhe\n```\n# não é título\n```\n## 2. Fim';

describe('secoesDoGuia', () => {
  it('acha os títulos, com nível e posição, e ignora bloco de código', () => {
    const secoes = secoesDoGuia(TEXTO);
    expect(secoes.map((s) => [s.nivel, s.titulo])).toEqual([
      [1, 'Guia'],
      [2, '1. Gosto'],
      [3, '1.1. Detalhe'],
      [2, '2. Fim'],
    ]);
    for (const secao of secoes) {
      expect(TEXTO.slice(secao.posicao).startsWith('#')).toBe(true);
    }
  });

  it('texto sem títulos não tem seções', () => {
    expect(secoesDoGuia('só texto\nsem título')).toEqual([]);
    expect(secoesDoGuia('')).toEqual([]);
  });

  it('acha a seção do cursor', () => {
    const secoes = secoesDoGuia(TEXTO);
    expect(secaoDoCursor(secoes, 0)).toBe(0);
    expect(secaoDoCursor(secoes, TEXTO.indexOf('Texto'))).toBe(1);
    expect(secaoDoCursor(secoes, TEXTO.length)).toBe(3);
    expect(secaoDoCursor([], 5)).toBe(-1);
  });
});
