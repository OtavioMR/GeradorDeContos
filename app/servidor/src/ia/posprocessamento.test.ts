import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  contarPalavras,
  cortarSobreposicao,
  posprocessar,
  ultimaFraseCompleta,
} from './posprocessamento.ts';

describe('posprocessar', () => {
  it('tira a apresentação e o comentário da IA, e guarda o que tirou', () => {
    const { texto, removidos } = posprocessar(
      'Aqui está a cena 3:\n\nA chuva caía.\n\n— Entra — disse ela.\n\nEspero que tenha gostado! Posso ajustar o tom.',
    );
    expect(texto).toBe('A chuva caía.\n\n— Entra — disse ela.');
    expect(removidos).toHaveLength(2);
    expect(removidos[0]).toContain('Aqui está a cena 3');
  });

  it('tira rótulos soltos no começo ("**Cena 3**") e o separador que veio antes do comentário', () => {
    const { texto } = posprocessar(
      '**Cena 3**\n\nEle abriu a porta.\n\n---\n\nSe quiser, posso reescrever com mais tensão.',
    );
    expect(texto).toBe('Ele abriu a porta.');
  });

  it('não mexe numa frase de prosa que só começa parecido', () => {
    const original =
      'Segue o caminho de pedra até a casa, sem olhar para trás.\n\nSe quiser ficar, fique.';
    expect(posprocessar(original).texto).toBe(original);
  });

  it('troca hífen ou meia-risca no começo de fala por travessão', () => {
    const { texto } = posprocessar('- Oi.\n\n– Tchau.\n\n— Já foi.\n\nNão é - fala - isto.');
    expect(texto).toBe('— Oi.\n\n— Tchau.\n\n— Já foi.\n\nNão é - fala - isto.');
  });

  it.each(['***', '* * *', '---', '⁂', '___', '*****', '  ***  '])(
    'padroniza a mudança de cena "%s" para * * *',
    (marca) => {
      expect(posprocessar(`Antes.\n\n${marca}\n\nDepois.`).texto).toBe(
        'Antes.\n\n* * *\n\nDepois.',
      );
    },
  );

  it('mudança de cena colada ao texto, sem linhas em branco, ganha as linhas em branco', () => {
    expect(posprocessar('Antes.\n***\nDepois.').texto).toBe('Antes.\n\n* * *\n\nDepois.');
  });

  it('tira títulos Markdown de dentro da prosa e linhas em branco em excesso', () => {
    const { texto, removidos } = posprocessar(
      '# Capítulo 7\n\n\n\nPrimeiro.\n\n\n\n## Cena\n\nSegundo.   \n',
    );
    expect(texto).toBe('Primeiro.\n\nSegundo.');
    expect(removidos).toContain('# Capítulo 7');
  });

  it('corta a sobreposição quando a IA repete o fim do texto anterior', () => {
    const anterior =
      'Ele ficou parado na porta, olhando a rua molhada. A luz do poste tremia sobre o asfalto.';
    const novo = 'A luz do poste tremia sobre o asfalto. Depois, atravessou a rua sem pressa.';
    const { texto, removidos } = posprocessar(novo, { anterior });
    expect(texto).toBe('Depois, atravessou a rua sem pressa.');
    expect(removidos.join(' ')).toContain('repetição');
  });

  it('sem repetição, o texto novo fica como está', () => {
    expect(
      cortarSobreposicao('Um texto qualquer que acabou aqui.', 'Outro começo, bem diferente.'),
    ).toEqual({
      texto: 'Outro começo, bem diferente.',
      cortados: 0,
    });
  });

  it('é estável: aplicar duas vezes dá o mesmo resultado', () => {
    const primeiro = posprocessar(
      'Aqui está:\n\n- Fala.\n\n***\n\nOutra cena.\n\nEspero que goste.',
    ).texto;
    expect(posprocessar(primeiro).texto).toBe(primeiro);
  });
});

describe('ultimaFraseCompleta', () => {
  it('já termina numa frase: não muda', () => {
    expect(ultimaFraseCompleta('Ele saiu. Ela ficou.  ')).toBe('Ele saiu. Ela ficou.');
  });
  it('corta a frase pela metade', () => {
    expect(ultimaFraseCompleta('Ele saiu. Ela ficou parada olhando a')).toBe('Ele saiu.');
  });
  it('fala entre aspas e reticências contam como fim de frase', () => {
    expect(ultimaFraseCompleta('Ela disse: "Vá embora." Ele hesi')).toBe('Ela disse: "Vá embora."');
    expect(ultimaFraseCompleta('Ele hesitou… e depois')).toBe('Ele hesitou…');
  });
});

describe('contarPalavras', () => {
  it('conta palavras com acento, hífen e apóstrofo como uma só', () => {
    expect(contarPalavras('O guarda-chuva d’água — não é "nada"!')).toBe(6);
  });
  it('travessão, marca de cena e pontuação não contam', () => {
    expect(contarPalavras('— \n\n* * *\n\n...')).toBe(0);
  });
});

/** Textos reais das IAs (planejamento/amostras/textos): o pós-processamento não pode estragar prosa boa. */
const AMOSTRAS = join(import.meta.dirname, '../../../../planejamento/amostras/textos');
const lerAmostra = (nome: string) =>
  readFileSync(join(AMOSTRAS, nome), 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((linha) => !linha.startsWith('#') && !linha.startsWith('>'))
    .join('\n')
    .trim();

describe('posprocessar com textos reais', () => {
  it.each([
    'claude_sonnet_capitulo_gigante.md',
    'claude_sonnet_abertura.md',
    'gemini_carbon_abertura.md',
  ])('não muda nem uma palavra de %s (só ajusta espaços e marcas de cena)', (nome) => {
    const original = lerAmostra(nome);
    const { texto, removidos } = posprocessar(original);
    expect(removidos).toEqual([]);
    expect(contarPalavras(texto)).toBe(contarPalavras(original));
    // Depois de limpo, não há três quebras de linha seguidas nem espaço no fim das linhas
    expect(texto).not.toMatch(/\n{3,}/);
    expect(texto).not.toMatch(/[ \t]\n/);
  });

  it('com a fala da IA em volta e travessões trocados por hífen, volta ao texto original', () => {
    const original = lerAmostra('claude_sonnet_abertura.md');
    const estragado = `Claro! Aqui está a abertura que você pediu:\n\n---\n\n${original
      .replace(/^— /gm, '- ')
      .replace(
        /\n\n/g,
        '\n\n\n',
      )}\n\n---\n\nEspero que tenha gostado! Posso ajustar o tom se quiser.`;
    expect(posprocessar(estragado).texto).toBe(posprocessar(original).texto);
  });
});

describe('posprocessar: variações de mudança de cena em prosa real', () => {
  const cena1 = lerAmostra('claude_sonnet_abertura.md').split('\n\n').slice(0, 3).join('\n\n');
  const cena2 = lerAmostra('gemini_carbon_abertura.md').split('\n\n').slice(0, 3).join('\n\n');

  it.each(['***', '* * *', '* * * *', '---', '- - -', '⁂', '___', '  ***  ', '——'])(
    'a marca "%s" entre duas cenas vira * * *',
    (marca) => {
      const { texto } = posprocessar(`${cena1}\n\n${marca}\n\n${cena2}`);
      expect(texto).toBe(`${cena1}\n\n* * *\n\n${cena2}`);
    },
  );

  it('a marca colada no texto (sem linha em branco) também é acertada', () => {
    expect(posprocessar(`${cena1}\n***\n${cena2}`).texto).toBe(`${cena1}\n\n* * *\n\n${cena2}`);
  });

  it('uma cena que a IA começa com a marca de cena não fica com a marca solta no começo', () => {
    const { texto } = posprocessar(`* * *\n\n${cena2}`);
    expect(texto.startsWith('* * *')).toBe(false);
  });
});
