import { describe, expect, it } from 'vitest';
import type { FatoFixoManual, RegistroDeContinuidade } from '@gc/compartilhado';
import { calcularEstadoDaHistoria } from './continuidade.ts';

function registroBase(
  parcial: Partial<RegistroDeContinuidade> & { capitulo: number },
): RegistroDeContinuidade {
  return {
    formato: 1,
    geradoEm: '2026-12-19T22:00:00-03:00',
    corrigidoPorMim: false,
    periodo: `dia ${parcial.capitulo}`,
    resumoFactual: `Fato do capítulo ${parcial.capitulo}`,
    resumoCurto: `Resumo curto ${parcial.capitulo}.`,
    personagens: [],
    relacoes: [],
    revelado: [],
    escondido: [],
    pendencias: [],
    fatosFixos: [],
    proximoPasso: `Próximo após ${parcial.capitulo}`,
    ...parcial,
  };
}

describe('calcularEstadoDaHistoria', () => {
  it('consolida personagens, relações com histórico, revelações, pendências e fatos manuais', () => {
    const cap1 = registroBase({
      capitulo: 1,
      personagens: [
        {
          nome: 'Isadora',
          estadoEmocional: 'curiosa',
          sabeAgora: ['Caio mora perto da estação'],
          esconde: ['Leu o diário'],
        },
        {
          nome: 'Caio',
          estadoEmocional: 'reservado',
          sabeAgora: [],
          esconde: ['Guardou a carta'],
        },
      ],
      relacoes: [
        {
          entre: ['Isadora', 'Caio'],
          proximidade: 2,
          confianca: 2,
          tensao: 4,
          nota: 'Desconfiança inicial.',
        },
      ],
      escondido: [
        {
          fato: 'A carta está no casaco de Caio',
          quemSabe: ['Caio'],
          quemSuspeita: ['Isadora'],
          quemAcreditaErrado: [{ quem: 'Isadora', acredita: 'A carta foi queimada' }],
        },
      ],
      pendencias: [
        { id: 'pend0001', descricao: 'Devolver a chave', estado: 'aberta', desde: 1 },
        { id: 'pend0002', descricao: 'Conversar sobre a viagem', estado: 'aberta', desde: 1 },
      ],
      fatosFixos: [{ id: 'fato0001', fato: 'Chave de latão está com Caio', tipo: 'objeto' }],
    });

    const cap2 = registroBase({
      capitulo: 2,
      personagens: [
        {
          nome: 'isadora',
          estadoEmocional: 'magoada',
          sabeAgora: ['A chuva derrubou a ponte'],
          esconde: [],
          mudou: 'Perdeu a confiança em Caio',
        },
      ],
      relacoes: [
        {
          entre: ['Caio', 'Isadora'],
          proximidade: 3,
          confianca: 1,
          tensao: 5,
          nota: 'Discussão na varanda.',
        },
      ],
      revelado: [{ fato: 'A carta está no casaco de Caio', para: ['Isadora'] }],
      pendencias: [
        { id: 'pend0001', descricao: 'Devolver a chave', estado: 'resolvida', desde: 1 },
      ],
      fatosFixos: [{ id: 'fato0002', fato: 'Isadora machucou a mão esquerda', tipo: 'ferimento' }],
    });

    const manuais: FatoFixoManual[] = [
      {
        id: 'manu0001',
        fato: 'O apartamento fica no quinto andar.',
        tipo: 'lugar',
        criadoEm: '2026-12-19T22:10:00-03:00',
      },
    ];

    const estado = calcularEstadoDaHistoria([cap2, cap1], manuais);

    expect(estado.ateCapitulo).toBe(2);
    expect(estado.linhaDoTempo.map((i) => i.capitulo)).toEqual([1, 2]);

    const isadora = estado.personagens.find((p) => p.nome.toLowerCase() === 'isadora');
    expect(isadora?.estadoEmocional).toBe('magoada');
    expect(isadora?.ultimaMudanca).toBe('Perdeu a confiança em Caio');
    expect(isadora?.sabeAgora).toContain('Caio mora perto da estação');
    expect(isadora?.sabeAgora).toContain('A chuva derrubou a ponte');
    expect(isadora?.sabeAgora).toContain('A carta está no casaco de Caio');

    expect(estado.relacoes).toHaveLength(1);
    expect(estado.relacoes[0]?.confianca).toBe(1);
    expect(estado.relacoes[0]?.historico).toHaveLength(2);

    const segredo = estado.escondido[0];
    expect(segredo?.quemSabe).toContain('Isadora');
    expect(segredo?.quemSuspeita).toEqual([]);
    expect(segredo?.quemAcreditaErrado).toEqual([]);

    expect(estado.pendenciasAbertas.map((p) => p.id)).toEqual(['pend0002']);
    expect(estado.pendenciasResolvidas.map((p) => p.id)).toEqual(['pend0001']);

    expect(estado.fatosFixos).toHaveLength(3);
    expect(estado.fatosFixos.filter((f) => f.manual)).toHaveLength(1);
  });
});
