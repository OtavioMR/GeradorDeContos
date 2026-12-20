import { describe, expect, it } from 'vitest';
import { compararParagrafos, type Pedaco } from './compararTextos.ts';

const mudados = (pedacos: Pedaco[] | undefined) =>
  (pedacos ?? []).filter((p) => p.mudou).map((p) => p.texto);
const tipos = (antes: string[], depois: string[]) =>
  compararParagrafos(antes, depois).map((linha) => linha.tipo);

describe('compararParagrafos', () => {
  it('textos iguais ficam iguais, sem nada marcado', () => {
    const texto = ['A luz apagou.', '* * *', 'Caio desceu a escada.'];
    const linhas = compararParagrafos(texto, texto);
    expect(linhas.map((l) => l.tipo)).toEqual(['igual', 'igual', 'igual']);
    expect(linhas.flatMap((l) => mudados(l.antes))).toEqual([]);
  });

  it('num parágrafo parecido, marca só as palavras que saíram e entraram', () => {
    const [linha] = compararParagrafos(
      ['Caio desceu a escada devagar, sem olhar para o mar.'],
      ['Caio desceu a escada correndo, sem olhar para o mar.'],
    );
    expect(linha?.tipo).toBe('mudou');
    expect(mudados(linha?.antes)).toEqual(['devagar,']);
    expect(mudados(linha?.depois)).toEqual(['correndo,']);
  });

  it('alinha o resto quando um parágrafo entra ou sai no meio', () => {
    const base = ['A luz apagou.', 'O vento batia na porta.'];
    const maior = ['A luz apagou.', 'Ninguém respondeu ao chamado.', 'O vento batia na porta.'];
    expect(tipos(base, maior)).toEqual(['igual', 'entrou', 'igual']);
    expect(tipos(maior, base)).toEqual(['igual', 'saiu', 'igual']);
  });

  it('parágrafos sem nada em comum saem e entram, sem formar par', () => {
    expect(tipos(['O faroleiro dormiu.'], ['Amanheceu enfim sobre as pedras.'])).toEqual([
      'saiu',
      'entrou',
    ]);
  });

  it('a mudança de cena só combina com outra mudança de cena', () => {
    expect(tipos(['* * *'], ['Fim.'])).toEqual(['saiu', 'entrou']);
  });

  it('o itálico é preservado e conta como mudança', () => {
    const [linha] = compararParagrafos(
      ['Ela disse não e saiu da sala.'],
      ['Ela disse *não* e saiu da sala.'],
    );
    expect(linha?.tipo).toBe('mudou');
    expect(linha?.depois?.find((p) => p.mudou)).toEqual({
      texto: 'não',
      italico: true,
      mudou: true,
    });
  });

  it('um lado vazio vira tudo entrou ou tudo saiu', () => {
    expect(tipos([], ['Um.', 'Dois.'])).toEqual(['entrou', 'entrou']);
    expect(tipos(['Um.'], [])).toEqual(['saiu']);
  });
});
