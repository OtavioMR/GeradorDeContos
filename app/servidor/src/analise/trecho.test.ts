import { describe, expect, it } from 'vitest';
import { localizarTrecho } from './trecho.ts';

const CORPO = [
  'Ela abriu a porta. *Não devia ter vindo*, pensou.',
  'Lá fora a chuva caía devagar.',
  '* * *',
  'Ele esperava no corredor.',
].join('\n\n');

describe('localizarTrecho', () => {
  it('acha um parágrafo mesmo com o itálico escondido na tela', () => {
    const achado = localizarTrecho(CORPO, 'Ela abriu a porta. Não devia ter vindo, pensou.');
    expect(achado).toMatchObject({ achou: true });
    if (!achado.achou) return;
    expect(achado.texto).toBe('Ela abriu a porta. *Não devia ter vindo*, pensou.');
    expect(CORPO.slice(achado.inicio, achado.fim)).toBe(achado.texto);
  });

  it('junta quebras de linha e espaços da seleção como a tela faz', () => {
    const achado = localizarTrecho(
      CORPO,
      'Ela abriu a porta. Não devia ter vindo, pensou.\n\nLá   fora a chuva caía devagar.',
    );
    expect(achado.achou).toBe(true);
    if (achado.achou) expect(achado.texto).toContain('\n\nLá fora');
  });

  it('seleção só dentro do itálico fica sem os asteriscos, que continuam ao redor', () => {
    const achado = localizarTrecho(CORPO, 'Não devia ter vindo');
    expect(achado).toMatchObject({ achou: true, texto: 'Não devia ter vindo' });
  });

  it('um itálico cortado ao meio vai inteiro, para os asteriscos fecharem', () => {
    const achado = localizarTrecho(CORPO, 'porta. Não devia');
    expect(achado).toMatchObject({ achou: true, texto: 'porta. *Não devia ter vindo*' });
    const deTras = localizarTrecho(CORPO, 'ter vindo, pensou.');
    expect(deTras).toMatchObject({ achou: true, texto: '*Não devia ter vindo*, pensou.' });
  });

  it('recusa o que não está no texto e o que aparece mais de uma vez', () => {
    expect(localizarTrecho(CORPO, 'Isso não existe')).toEqual({
      achou: false,
      motivo: 'nao_achou',
    });
    expect(localizarTrecho('A chuva. A chuva.', 'A chuva.')).toEqual({
      achou: false,
      motivo: 'varias_vezes',
    });
  });

  it('recusa um trecho que atravessa a mudança de cena', () => {
    expect(localizarTrecho(CORPO, 'caía devagar. Ele esperava no corredor.')).toEqual({
      achou: false,
      motivo: 'atravessa_cena',
    });
  });
});
