import { describe, expect, it } from 'vitest';
import { Config, configPadrao, MudancaDeConfig } from './config.ts';
import { CapituloInfo, PlanoDeCenas } from './capitulo.ts';
import { Historia } from './historia.ts';
import { RegrasRapidas } from './regras.ts';
import { LinhaDeUso, Trabalho } from './trabalho.ts';
import { Id, Tamanho } from './comuns.ts';
import { modeloPorId } from '../modelos.ts';
import { GRUPOS_DE_TAREFA } from './config.ts';
import { REGRAS_INICIAIS } from '../regrasIniciais.ts';

const agora = '2026-12-14T23:10:00-03:00';

describe('config', () => {
  it('a configuração padrão é válida e usa modelos que existem no catálogo', () => {
    const config = configPadrao();
    expect(Config.parse(config)).toEqual(config);
    for (const grupo of GRUPOS_DE_TAREFA) {
      expect(modeloPorId(config.ia.porGrupo[grupo])).toBeDefined();
    }
  });

  it('começa no tema escuro, com letra de 19 px e cópia diária', () => {
    const config = configPadrao();
    expect(config.aparencia.tema).toBe('escuro');
    expect(config.aparencia.tamanhoDaLetra).toBe(19);
    expect(config.dados).toEqual({ backupDiario: true, manterBackups: 10 });
  });

  it('recusa um tema que não existe e um formato desconhecido', () => {
    expect(Config.safeParse({ ...configPadrao(), formato: 2 }).success).toBe(false);
    const ruim = configPadrao();
    (ruim.aparencia as { tema: string }).tema = 'roxo';
    expect(Config.safeParse(ruim).success).toBe(false);
  });

  it('aceita uma mudança parcial', () => {
    expect(MudancaDeConfig.safeParse({ aparencia: { tema: 'claro' } }).success).toBe(true);
    expect(MudancaDeConfig.safeParse({ aparencia: { tema: 'roxo' } }).success).toBe(false);
  });
});

describe('ids e tamanhos', () => {
  it('o id tem 8 caracteres, só minúsculas e números', () => {
    expect(Id.safeParse('k7f3q2ma').success).toBe(true);
    expect(Id.safeParse('K7F3Q2MA').success).toBe(false);
    expect(Id.safeParse('curto').success).toBe(false);
  });

  it('aceita os tamanhos padrão e o personalizado', () => {
    expect(Tamanho.safeParse({ tipo: 'gigante' }).success).toBe(true);
    expect(Tamanho.safeParse({ tipo: 'personalizado', palavras: 4000 }).success).toBe(true);
    expect(Tamanho.safeParse({ tipo: 'enorme' }).success).toBe(false);
  });
});

describe('dados das histórias', () => {
  it('valida uma história mínima', () => {
    const historia = {
      formato: 1,
      id: 'k7f3q2ma',
      titulo: 'O lado esquerdo',
      tipo: 'conto',
      situacao: 'planejando',
      arquivada: false,
      criadaEm: agora,
      alteradaEm: agora,
      capa: { cor: 'vinho' },
      premissa: { valor: 'Dois colegas de faculdade...', origem: 'eu' },
      escolhas: { atmosfera: { valor: 'Melancólica', origem: 'eu' }, final: { origem: 'aberto' } },
      elenco: [],
      acontecimentos: [],
      tamanho: { tipo: 'normal' },
      biblia: { existe: false, aprovada: false },
      progresso: { capitulosEscritos: 0, palavras: 0 },
    };
    expect(Historia.parse(historia).titulo).toBe('O lado esquerdo');
    expect(Historia.safeParse({ ...historia, capa: { cor: 'rosa' } }).success).toBe(false);
  });

  it('valida um capítulo com versões e um plano de cenas', () => {
    const capitulo = {
      formato: 1,
      numero: 1,
      titulo: 'O que ela não disse',
      situacao: 'pronto',
      palavras: 8940,
      caracteres: 50120,
      cenas: 8,
      versaoAtual: 1,
      versoes: [{ numero: 1, criadaEm: agora, motivo: 'gerado', palavras: 8940 }],
    };
    expect(CapituloInfo.safeParse(capitulo).success).toBe(true);
    expect(CapituloInfo.safeParse({ ...capitulo, situacao: 'quase' }).success).toBe(false);

    const plano = {
      formato: 1,
      capitulo: 1,
      geradoEm: agora,
      aprovado: false,
      cenas: [
        {
          numero: 1,
          objetivo: 'Ela devolve o caderno',
          local: 'Biblioteca',
          momento: 'sábado de manhã, garoa',
          personagens: ['Isadora', 'Caio'],
          avancoEmocional: 'Ele percebe que ela está magoada',
          palavrasAlvo: 1100,
        },
      ],
      final: { tipo: 'gancho', descricao: 'Ele guarda o copo vazio' },
    };
    expect(PlanoDeCenas.safeParse(plano).success).toBe(true);
  });

  it('valida regras rápidas, trabalhos e linhas de uso', () => {
    expect(
      RegrasRapidas.safeParse({
        formato: 1,
        regras: [
          {
            id: 'a1b2c3d4',
            texto: 'Nunca descrever roupa em lista',
            tipo: 'evitar',
            ativa: true,
            origem: 'eu',
            criadaEm: agora,
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      Trabalho.safeParse({
        formato: 1,
        id: 'a1b2c3d4',
        receita: 'gerar_capitulo',
        faixa: 'longa',
        parametros: {},
        estado: 'na_fila',
        criadoEm: agora,
        passos: [],
      }).success,
    ).toBe(true);

    expect(
      LinhaDeUso.safeParse({
        em: agora,
        tarefa: 'escrever_cena',
        provedor: 'claude',
        modelo: 'claude-sonnet-5-5',
        segundos: 31.2,
        tokens: { entrada: 18210, saida: 1620, cacheLido: 15400 },
        resultado: 'ok',
        cota: { cincoHoras: 0.34, semana: 0.12 },
      }).success,
    ).toBe(true);
  });
});

describe('boas-vindas e regras iniciais', () => {
  it('a configuração padrão ainda não terminou as boas-vindas, e o campo aceita uma data', () => {
    expect(configPadrao().boasVindasConcluidaEm).toBeUndefined();
    const concluida = { ...configPadrao(), boasVindasConcluidaEm: agora };
    expect(Config.parse(concluida).boasVindasConcluidaEm).toBe(agora);
    expect(() => Config.parse({ ...configPadrao(), boasVindasConcluidaEm: 'ontem' })).toThrow();
  });

  it('a interface não pode marcar as boas-vindas como concluídas por PATCH /api/config', () => {
    const mudanca = MudancaDeConfig.parse({
      boasVindasConcluidaEm: agora,
      aparencia: { tema: 'claro' },
    });
    expect(mudanca).not.toHaveProperty('boasVindasConcluidaEm');
  });

  it('são as 10 sugestões da seção 12.1 de 04_ia.md, todas para evitar, sem repetição', () => {
    expect(REGRAS_INICIAIS).toHaveLength(10);
    expect(REGRAS_INICIAIS.every((regra) => regra.tipo === 'evitar')).toBe(true);
    expect(new Set(REGRAS_INICIAIS.map((regra) => regra.texto)).size).toBe(10);
  });
});
