import { describe, expect, it } from 'vitest';
import {
  CAMPOS,
  ESCALA_DO_TOM,
  RODADAS_DO_CONTO,
  camposDaRodada,
  camposDoConto,
  camposDoContoBasico,
} from './campos.ts';
import { camposQueAIaDecide } from './escolhas.ts';
import { novoId, Id } from './esquemas/comuns.ts';
import {
  Historia,
  PASSOS_DO_NOVO_CONTO,
  PASSOS_DO_RITMO,
  PassoDoNovoConto,
  RITMO_PADRAO,
} from './esquemas/historia.ts';
import { MudancaDeHistoria } from './api.ts';
import { AcontecimentosSugeridos } from './esquemas/saidasDasTarefas.ts';

describe('rodadas do conto', () => {
  it('camposDoConto reúne as rodadas do conto e inclui o conto básico', () => {
    const ids = camposDoConto().map((campo) => campo.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const campo of camposDoContoBasico()) expect(ids).toContain(campo.id);
    for (const campo of camposDoConto()) {
      expect(RODADAS_DO_CONTO as readonly string[]).toContain(campo.rodada);
    }
  });

  it('camposDaRodada devolve só os campos da rodada, na ordem do catálogo', () => {
    for (const rodada of RODADAS_DO_CONTO) {
      const campos = camposDaRodada(rodada);
      expect(campos.length).toBeGreaterThan(0);
      expect(campos.every((campo) => campo.rodada === rodada)).toBe(true);
      expect(campos.map((c) => c.id)).toEqual(
        CAMPOS.filter((c) => c.rodada === rodada).map((c) => c.id),
      );
    }
  });

  it('a rodada Dinâmica tem as perguntas do casal', () => {
    const ids = camposDaRodada('dinamica').map((campo) => campo.id);
    for (const id of ['como_se_conhecem', 'interesse_primeiro', 'brigas', 'reconciliacoes']) {
      expect(ids).toContain(id);
    }
  });

  it('toda escala da rodada Tom tem 5 opções e extremos', () => {
    const escalas = camposDaRodada('tom');
    expect(escalas).toHaveLength(7);
    for (const campo of escalas) {
      expect(campo.tipo).toBe('escala');
      expect(campo.opcoes).toEqual(ESCALA_DO_TOM);
      expect(campo.opcoes).toHaveLength(5);
      expect(campo.extremos).toHaveLength(2);
      expect(campo.extremos?.[0]).not.toBe('');
      expect(campo.extremos?.[1]).not.toBe('');
    }
  });

  it('"A IA decide" vale para todas as rodadas do conto', () => {
    // O final começa "em aberto"; o resto começa "A IA decide".
    expect(camposQueAIaDecide({}).map((c) => c.id)).toEqual(
      camposDoConto()
        .map((c) => c.id)
        .filter((id) => id !== 'final'),
    );
  });
});

describe('passos e ritmo do planejamento', () => {
  it('o ritmo Rápido tem 4 passos e o Completo, todos', () => {
    expect(PASSOS_DO_RITMO.rapido).toEqual(['premissa', 'tamanho', 'resumo', 'biblia']);
    expect(PASSOS_DO_RITMO.completo).toEqual(PASSOS_DO_NOVO_CONTO);
    expect(PASSOS_DO_NOVO_CONTO).toHaveLength(10);
    expect(RITMO_PADRAO).toBe('completo');
  });

  it('passos antigos são lidos pelos nomes novos', () => {
    expect(PassoDoNovoConto.parse('escolhas')).toBe('conceito');
    expect(PassoDoNovoConto.parse('personagens')).toBe('elenco');
    expect(PassoDoNovoConto.parse('tom')).toBe('tom');
    expect(PassoDoNovoConto.safeParse('inventado').success).toBe(false);
  });

  it('a mudança da história aceita acontecimentos e ritmo', () => {
    const mudanca = MudancaDeHistoria.parse({
      acontecimentos: [
        { id: 'ac000001', descricao: 'Uma briga.', momento: 'meio', origem: 'eu' },
        { id: 'ac000002', descricao: 'Um adeus.', momento: { capitulo: 4 }, origem: 'ia' },
      ],
      rascunhoDoPassoAPasso: { passo: 'escolhas', ritmo: 'rapido' },
    });
    expect(mudanca.rascunhoDoPassoAPasso?.passo).toBe('conceito');
    expect(mudanca.rascunhoDoPassoAPasso?.ritmo).toBe('rapido');
    expect(Historia.shape.rascunhoDoPassoAPasso.safeParse({ passo: 'elenco' }).success).toBe(true);
  });
});

describe('novoId', () => {
  it('gera ids no formato de Id, quase sempre diferentes', () => {
    const ids = Array.from({ length: 200 }, () => novoId());
    for (const id of ids) expect(Id.safeParse(id).success).toBe(true);
    expect(new Set(ids).size).toBe(200);
  });
});

describe('AcontecimentosSugeridos', () => {
  it('exige exatamente três, com momento válido', () => {
    const item = { descricao: 'Uma crise.', momento: 'meio', motivo: 'Nasce do medo dela.' };
    expect(AcontecimentosSugeridos.safeParse({ acontecimentos: [item, item, item] }).success).toBe(
      true,
    );
    expect(AcontecimentosSugeridos.safeParse({ acontecimentos: [item] }).success).toBe(false);
    expect(
      AcontecimentosSugeridos.safeParse({
        acontecimentos: [item, item, { ...item, momento: 'depois' }],
      }).success,
    ).toBe(false);
  });
});
