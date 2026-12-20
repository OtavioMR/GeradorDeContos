import { describe, expect, it } from 'vitest';
import {
  ArquivoDeFatosManuais,
  EstadoDaHistoria,
  RegistroDeContinuidade,
  RegistroDeContinuidadeDaIA,
} from './index.ts';

describe('esquemas de continuidade', () => {
  it('valida um registro de continuidade completo', () => {
    const registro = RegistroDeContinuidade.parse({
      formato: 1,
      capitulo: 3,
      geradoEm: '2026-12-19T22:00:00-03:00',
      corrigidoPorMim: false,
      periodo: 'sábado, 14 de março, manhã',
      resumoFactual: 'Isadora deixou o copo sobre a mesa.',
      resumoCurto: 'Isadora deixou o copo na mesa e saiu sem olhar para trás.',
      personagens: [
        {
          nome: 'Isadora',
          estadoEmocional: 'magoada',
          sabeAgora: ['Caio guardou a carta'],
          esconde: ['Leu o bilhete ontem'],
          mudou: 'Passou a desconfiar de Caio',
        },
      ],
      relacoes: [
        {
          entre: ['Isadora', 'Caio'],
          proximidade: 3,
          confianca: 2,
          tensao: 5,
          nota: 'Ela evitou tocar no assunto da carta.',
        },
      ],
      revelado: [{ fato: 'A carta ainda existe', para: ['leitor'] }],
      escondido: [
        {
          fato: 'Quem escreveu o bilhete',
          quemSabe: ['Caio'],
          quemSuspeita: ['Isadora'],
          quemAcreditaErrado: [{ quem: 'Isadora', acredita: 'Foi o irmão dele' }],
        },
      ],
      pendencias: [
        {
          id: 'ab12cd34',
          descricao: 'Explicar o que diz o bilhete',
          estado: 'aberta',
          desde: 2,
        },
      ],
      fatosFixos: [
        {
          id: 'ef56gh78',
          fato: 'Caio ficou com o copo vazio de Isadora',
          tipo: 'objeto',
        },
      ],
      proximoPasso: 'Caio vai procurar Isadora à noite.',
    });

    expect(registro.capitulo).toBe(3);
    expect(registro.fatosFixos[0]?.tipo).toBe('objeto');
  });

  it('valida saída da IA sem z.tuple em relacoes.entre', () => {
    const saida = RegistroDeContinuidadeDaIA.parse({
      periodo: 'domingo à noite',
      resumoFactual: 'Eles conversaram na chuva.',
      resumoCurto: 'Conversa tensa na chuva.',
      personagens: [],
      relacoes: [
        {
          entre: ['Isadora', 'Caio'],
          proximidade: 2,
          confianca: 3,
          tensao: 4,
          nota: 'Tensão alta.',
        },
      ],
      revelado: [],
      escondido: [],
      pendencias: [{ descricao: 'Carta sumiu', estado: 'aberta', desde: 1 }],
      fatosFixos: [{ fato: 'Chave reserva no vaso', tipo: 'objeto' }],
      proximoPasso: 'Encontrar a carta.',
    });
    expect(saida.relacoes[0]?.entre).toEqual(['Isadora', 'Caio']);
  });

  it('valida fatos manuais e estado calculado', () => {
    const arquivo = ArquivoDeFatosManuais.parse({
      formato: 1,
      fatos: [
        {
          id: 'fm123456',
          fato: 'O anel de prata pertence à avó de Isadora.',
          tipo: 'objeto',
          capitulo: 1,
          criadoEm: '2026-12-19T22:05:00-03:00',
        },
      ],
    });
    expect(arquivo.fatos).toHaveLength(1);

    const estado = EstadoDaHistoria.parse({
      ateCapitulo: 1,
      periodoAtual: 'domingo',
      proximoPasso: 'Seguir viagem',
      personagens: [],
      relacoes: [],
      escondido: [],
      pendenciasAbertas: [],
      pendenciasResolvidas: [],
      fatosFixos: [
        {
          id: 'fm123456',
          fato: 'O anel de prata pertence à avó de Isadora.',
          tipo: 'objeto',
          capitulo: 1,
          manual: true,
        },
      ],
      linhaDoTempo: [{ capitulo: 1, periodo: 'domingo', resumoCurto: 'Chegada.' }],
    });
    expect(estado.fatosFixos[0]?.manual).toBe(true);
  });
});
