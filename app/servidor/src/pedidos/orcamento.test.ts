import { describe, expect, it } from 'vitest';
import {
  META_DE_TOKENS,
  TETOS,
  aplicarOrcamento,
  cortarParaCaber,
  estimarTokens,
  type Camada,
} from './orcamento.ts';

const blocos = (tokens: number, marca = 'a') => `${marca.repeat(Math.max(1, tokens * 4 - 40))}`;

describe('orçamento', () => {
  it('1 token ≈ 4 caracteres', () => {
    expect(estimarTokens('abcd')).toBe(1);
    expect(estimarTokens('abcde')).toBe(2);
  });

  it('abaixo da meta: nada é cortado', () => {
    const camadas: Camada[] = [
      { nome: 'guia', texto: blocos(8000) },
      { nome: 'texto_ja_escrito', texto: blocos(20_000, 'b') },
    ];
    const resultado = aplicarOrcamento(camadas);
    expect(resultado.camadas).toEqual(camadas);
    expect(resultado.avisos).toEqual([]);
  });

  it('acima da meta: corta de baixo para cima na tabela, cada camada de volta ao seu teto', () => {
    const camadas: Camada[] = [
      { nome: 'papel', texto: blocos(1000) },
      { nome: 'guia', texto: blocos(8000) },
      { nome: 'biblia', texto: blocos(14_000, 'c') },
      { nome: 'continuidade', texto: blocos(10_000, 'd') },
      { nome: 'capitulo_anterior', texto: blocos(5_000, 'e') },
      { nome: 'texto_ja_escrito', texto: blocos(30_000, 'f') },
    ];
    // total: 68.000 -> precisa cair para 45.000
    const resultado = aplicarOrcamento(camadas);
    expect(resultado.total).toBeLessThanOrEqual(META_DE_TOKENS);
    expect(resultado.avisos[0]).toBe('cortada:texto_ja_escrito');
    // Só a primeira da lista, se bastar; o guia e o papel nunca são cortados.
    expect(resultado.tokensPorCamada.guia).toBe(estimarTokens(blocos(8000)));
    expect(resultado.tokensPorCamada.papel).toBe(estimarTokens(blocos(1000)));
    expect(resultado.tokensPorCamada.texto_ja_escrito).toBeLessThanOrEqual(TETOS.texto_ja_escrito);
  });

  it('o texto já escrito guarda o fim (o que está mais perto da cena atual)', () => {
    const texto = `${'início '.repeat(5000)}\n\nFINAL IMPORTANTE`;
    const cortado = cortarParaCaber(texto, 500, 'fim');
    expect(cortado.endsWith('FINAL IMPORTANTE')).toBe(true);
    expect(cortado.startsWith('[…]')).toBe(true);
    expect(estimarTokens(cortado)).toBeLessThanOrEqual(500);
  });

  it('a bíblia guarda o começo', () => {
    const texto = `COMEÇO\n\n${'meio '.repeat(5000)}`;
    const cortado = cortarParaCaber(texto, 500, 'inicio');
    expect(cortado.startsWith('COMEÇO')).toBe(true);
    expect(cortado.endsWith('[…]')).toBe(true);
  });

  it('guia maior que 15 mil tokens: avisa (e não corta)', () => {
    const resultado = aplicarOrcamento([{ nome: 'guia', texto: blocos(16_000) }]);
    expect(resultado.avisos).toContain('guia_grande');
    expect(resultado.tokensPorCamada.guia).toBe(estimarTokens(blocos(16_000)));
  });
});
