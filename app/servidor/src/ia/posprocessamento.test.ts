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
