import { describe, expect, it } from 'vitest';
import { campoPorId, valorValido, valoresDe, type Campo } from './campos.ts';
import { camposQueAIaDecide, escolhaDoCampo, escolhaInicial, marcaDaEscolha } from './escolhas.ts';
import { estimarEscrita, janelaDeCincoHoras, descreverPalavras } from './estimativas.ts';
import {
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  quantasSugestoes,
  valorDaDecisao,
} from './esquemas/saidasDasTarefas.ts';

const campo = (id: string): Campo => {
  const achado = campoPorId(id);
  if (!achado) throw new Error(`Campo ${id} não existe`);
  return achado;
};

describe('marcas de origem (03_dados.md, seção 3)', () => {
  it('cada combinação de origem, valor e livre dá a marca certa', () => {
    expect(marcaDaEscolha({ valor: 'Tensa', origem: 'eu' })).toBe('eu');
    expect(marcaDaEscolha({ origem: 'ia' })).toBe('ia_decide');
    expect(marcaDaEscolha({ valor: '', origem: 'ia' })).toBe('ia_decide');
    expect(marcaDaEscolha({ valor: 'Leve', origem: 'ia', justificativa: 'combina' })).toBe(
      'ia_decidiu',
    );
    expect(marcaDaEscolha({ livre: true, origem: 'ia' })).toBe('tanto_faz');
    expect(marcaDaEscolha({ origem: 'aberto' })).toBe('aberto');
  });

  it('o final começa em aberto e os outros campos começam com "A IA decide" (D35)', () => {
    expect(escolhaInicial(campo('final'))).toEqual({ origem: 'aberto' });
    expect(escolhaInicial(campo('atmosfera'))).toEqual({ origem: 'ia' });
    expect(escolhaDoCampo({}, campo('final'))).toEqual({ origem: 'aberto' });
    expect(escolhaDoCampo({ final: { valor: 'Feliz', origem: 'eu' } }, campo('final')).valor).toBe(
      'Feliz',
    );
  });

  it('só os campos que esperam a IA entram no "Decide por mim" de todos', () => {
    const pendentes = camposQueAIaDecide({
      atmosfera: { valor: 'Tensa', origem: 'eu' },
      ciume: { valor: 'Nenhum', origem: 'ia', justificativa: 'x' },
      ponto_de_vista: { livre: true, origem: 'ia' },
    }).map((c) => c.id);
    expect(pendentes).not.toContain('atmosfera');
    expect(pendentes).not.toContain('ciume');
    expect(pendentes).not.toContain('ponto_de_vista');
    // O final está em aberto, então a IA não decide
    expect(pendentes).not.toContain('final');
    expect(pendentes).toEqual(
      expect.arrayContaining(['genero', 'onde_e_quando', 'tempo_verbal', 'ritmo_romance']),
    );
  });
});

describe('valores do catálogo', () => {
  it('valorValido confere as opções, a escolha múltipla e o texto livre', () => {
    expect(valorValido(campo('atmosfera'), 'Tensa')).toBe(true);
    expect(valorValido(campo('atmosfera'), 'Misto')).toBe(true);
    expect(valorValido(campo('atmosfera'), 'Inventada')).toBe(false);
    // "Misto" só vale onde o campo permite
    expect(valorValido(campo('tempo_verbal'), 'Misto')).toBe(false);
    expect(valorValido(campo('genero'), 'Romance, Suspense')).toBe(true);
    expect(valorValido(campo('genero'), 'Romance, Inventado')).toBe(false);
    expect(valorValido(campo('onde_e_quando'), 'Recife, 1998')).toBe(true);
    expect(valorValido(campo('onde_e_quando'), '   ')).toBe(false);
  });

  it('valoresDe separa por vírgula e ignora o vazio', () => {
    expect(valoresDe('Romance, Suspense')).toEqual(['Romance', 'Suspense']);
    expect(valoresDe(undefined)).toEqual([]);
    expect(valoresDe(' , ')).toEqual([]);
  });
});

describe('formato das respostas da IA', () => {
  it('sugestões: três, ou duas num campo que só tem duas opções', () => {
    expect(quantasSugestoes(campo('atmosfera'))).toBe(3);
    expect(quantasSugestoes(campo('tempo_verbal'))).toBe(2);
    expect(quantasSugestoes(campo('onde_e_quando'))).toBe(3);
    const um = { valor: 'Tensa', motivo: 'combina' };
    expect(
      esquemaDeSugestoes(campo('atmosfera')).safeParse({
        opcoes: [um, { ...um, valor: 'Leve' }, { ...um, valor: 'Sombria' }],
      }).success,
    ).toBe(true);
    // Fora das opções, ou na quantidade errada, não passa
    expect(
      esquemaDeSugestoes(campo('atmosfera')).safeParse({
        opcoes: [um, um, { ...um, valor: 'Inventada' }],
      }).success,
    ).toBe(false);
    expect(esquemaDeSugestoes(campo('atmosfera')).safeParse({ opcoes: [um] }).success).toBe(false);
  });

  it('decisões: uma por campo pedido, com valor do catálogo e motivo', () => {
    const esquema = esquemaDeDecisoes([
      campo('atmosfera'),
      campo('genero'),
      campo('onde_e_quando'),
    ]);
    const boa = {
      decisoes: {
        atmosfera: { valor: 'Tensa', justificativa: 'a trama pede' },
        genero: { valor: ['Romance', 'Suspense'], justificativa: 'mistura' },
        onde_e_quando: { valor: 'São Paulo, 2019', justificativa: 'cidade grande' },
      },
    };
    expect(esquema.safeParse(boa).success).toBe(true);
    expect(
      esquema.safeParse({
        decisoes: { ...boa.decisoes, atmosfera: { valor: 'Inventada', justificativa: 'x' } },
      }).success,
    ).toBe(false);
    const semMotivo = { decisoes: { ...boa.decisoes, atmosfera: { valor: 'Tensa' } } };
    expect(esquema.safeParse(semMotivo).success).toBe(false);
    expect(valorDaDecisao(['Romance', 'Suspense'])).toBe('Romance, Suspense');
    expect(valorDaDecisao('Tensa')).toBe('Tensa');
  });
});

describe('estimativas de escrita (04_ia.md, seção 11.1)', () => {
  it('os tamanhos padrão seguem a tabela', () => {
    expect(estimarEscrita({ tipo: 'gigante' })).toEqual({ minutos: 8, cotaPorCento: 12 });
    expect(estimarEscrita({ tipo: 'curto' })).toEqual({ minutos: 1, cotaPorCento: 2 });
  });

  it('o personalizado é proporcional às palavras', () => {
    const grande = estimarEscrita({ tipo: 'personalizado', palavras: 18000 });
    expect(grande.minutos).toBe(16);
    expect(grande.cotaPorCento).toBe(24);
    expect(estimarEscrita({ tipo: 'personalizado', palavras: 100 })).toEqual({
      minutos: 1,
      cotaPorCento: 1,
    });
  });

  it('cada IA gasta a janela de 5 horas do seu programa', () => {
    expect(janelaDeCincoHoras('claude-sonnet')).toBe('cinco_horas');
    expect(janelaDeCincoHoras('agy-claude-sonnet')).toBe('claude_agy_cinco_horas');
    expect(janelaDeCincoHoras('agy-gemini-neon')).toBe('gemini_cinco_horas');
    expect(janelaDeCincoHoras('nao-existe')).toBeUndefined();
  });

  it('descreve as palavras do tamanho', () => {
    expect(descreverPalavras({ tipo: 'curto' })).toBe('1.500 a 2.000 palavras');
    expect(descreverPalavras({ tipo: 'personalizado', palavras: 4000 })).toBe(
      'cerca de 4.000 palavras',
    );
  });
});
