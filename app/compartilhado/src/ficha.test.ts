import { describe, expect, it } from 'vitest';
import { opcoesValidas, temOpcoesFechadas, valorValido } from './campos.ts';
import {
  CAMPOS_DA_FICHA,
  PARTES_DA_FICHA,
  camposDaParte,
  camposParaRevisar,
  campoDaFichaPorId,
  iniciaisDoPersonagem,
  nomeDoPersonagem,
  opcoesDaEscala,
} from './ficha.ts';
import { Personagem } from './esquemas/personagem.ts';
import {
  esquemaDaFicha,
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  escolhasDaFicha,
  quantasSugestoes,
} from './esquemas/saidasDasTarefas.ts';

const campo = (id: string) => {
  const achado = campoDaFichaPorId(id);
  if (!achado) throw new Error(`campo ${id} não existe`);
  return achado;
};

describe('catálogo da ficha', () => {
  it('tem ids únicos, sem acento, e toda parte tem campos', () => {
    const ids = CAMPOS_DA_FICHA.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z_]+$/);
    for (const parte of PARTES_DA_FICHA) expect(camposDaParte(parte).length).toBeGreaterThan(0);
  });

  it('as escalas têm 5 posições escritas e contam como lista fechada', () => {
    expect(opcoesDaEscala(['reservado', 'expansivo'])).toEqual([
      'Muito reservado',
      'Mais reservado',
      'No meio',
      'Mais expansivo',
      'Muito expansivo',
    ]);
    const escala = campo('escala_expansivo');
    expect(temOpcoesFechadas(escala)).toBe(true);
    expect(valorValido(escala, 'Mais reservado')).toBe(true);
    expect(valorValido(escala, 'Inventado')).toBe(false);
    expect(quantasSugestoes(escala)).toBe(3);
  });

  it('sugestões e decisões da ficha só aceitam opções do catálogo', () => {
    const papel = campo('papel');
    expect(
      esquemaDeSugestoes(papel).safeParse({
        opcoes: opcoesValidas(papel)
          .slice(0, 3)
          .map((valor) => ({ valor, motivo: 'Combina.' })),
      }).success,
    ).toBe(true);
    const decisoes = esquemaDeDecisoes([campo('tracos'), campo('escala_apegado')]);
    expect(
      decisoes.safeParse({
        decisoes: {
          tracos: { valor: ['Leal', 'Irônico'], justificativa: 'x' },
          escala_apegado: { valor: 'Muito apegado', justificativa: 'x' },
        },
      }).success,
    ).toBe(true);
    expect(
      decisoes.safeParse({
        decisoes: {
          tracos: { valor: ['Leal'], justificativa: 'x' },
          escala_apegado: { valor: 'Apegadíssimo', justificativa: 'x' },
        },
      }).success,
    ).toBe(false);
  });

  it('a ficha da IA vira escolhas marcadas "A IA decidiu"', () => {
    const ficha: Record<string, unknown> = {};
    for (const item of CAMPOS_DA_FICHA) {
      const opcoes = opcoesValidas(item);
      ficha[item.id] =
        item.tipo === 'multipla' ? [opcoes[0]] : opcoes.length > 0 ? opcoes[0] : `Texto ${item.id}`;
    }
    expect(esquemaDaFicha().safeParse({ ficha, resumo: 'Uma linha.' }).success).toBe(true);
    const escolhas = escolhasDaFicha(ficha);
    expect(Object.keys(escolhas)).toHaveLength(CAMPOS_DA_FICHA.length);
    expect(escolhas.nome).toEqual({ valor: 'Texto nome', origem: 'ia' });
    expect(escolhas.tracos).toEqual({ valor: 'Irônico', origem: 'ia' });
  });
});

describe('personagem', () => {
  const base: Personagem = {
    formato: 1,
    id: 'k7f3q2ma',
    campos: {},
    relacoes: [],
    inspiradoEmMim: false,
    jeitoDeCriar: 'eu_preencho',
    criadoEm: '2026-12-19T10:00:00-03:00',
    alteradoEm: '2026-12-19T10:00:00-03:00',
  };

  it('o esquema aceita uma ficha vazia e uma cópia com "Nesta história"', () => {
    expect(Personagem.parse(base)).toEqual(base);
    const copia = Personagem.parse({
      ...base,
      copia: { historiaId: 'abcd1234', copiadoEm: base.criadoEm },
      nestaHistoria: {},
    });
    expect(copia.nestaHistoria?.oQueSabe).toBe('');
  });

  it('nome, iniciais e campos para revisar', () => {
    expect(nomeDoPersonagem(base)).toBe('');
    expect(iniciaisDoPersonagem(base)).toBe('?');
    const isadora = {
      ...base,
      campos: {
        nome: { valor: 'Isadora Lins', origem: 'eu' as const },
        medos: { valor: 'Ser deixada', origem: 'ia' as const },
        hobbies: { origem: 'ia' as const },
      },
    };
    expect(iniciaisDoPersonagem(isadora)).toBe('IL');
    expect(iniciaisDoPersonagem({ campos: { nome: { valor: 'Caio', origem: 'eu' } } })).toBe('CA');
    expect(camposParaRevisar(isadora).map((item) => item.id)).toEqual(['medos']);
  });
});
