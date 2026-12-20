import { describe, expect, it } from 'vitest';
import type { FatoFixoManual, RegistroDeContinuidade } from '@gc/compartilhado';
import { formatarContinuidadeParaPedido } from './continuidade.ts';
import { montarPedido } from './montador.ts';
import { META_DE_TOKENS, TETOS, estimarTokens } from './orcamento.ts';

function criarRegistro(
  numero: number,
  extra?: Partial<RegistroDeContinuidade>,
): RegistroDeContinuidade {
  return {
    formato: 1,
    capitulo: numero,
    geradoEm: '2026-12-19T22:00:00-03:00',
    corrigidoPorMim: false,
    periodo: `Dia ${numero}, noite`,
    resumoFactual: `No capítulo ${numero}, os personagens enfrentam mais uma consequência da investigação e trocam pistas importantes sobre o passado.`,
    resumoCurto: `Capítulo ${numero}: nova pista sobre a carta perdida e tensão crescente na casa.`,
    personagens: [
      {
        nome: 'Isadora',
        estadoEmocional: `alerta e cansada no cap. ${numero}`,
        sabeAgora: [`Pista ${numero} encontrada na biblioteca`],
        esconde: ['Ainda guarda o bilhete antigo'],
      },
      {
        nome: 'Caio',
        estadoEmocional: `protetor e tenso no cap. ${numero}`,
        sabeAgora: [`Confirmou o horário da ligação no cap. ${numero}`],
        esconde: ['Faltou ao encontro anterior de propósito'],
      },
    ],
    relacoes: [
      {
        entre: ['Isadora', 'Caio'],
        proximidade: 3,
        confianca: 3,
        tensao: 4,
        nota: `Nota do capítulo ${numero} sobre a relação.`,
      },
    ],
    revelado: [{ fato: `Detalhe revelado no capítulo ${numero}`, para: ['Isadora'] }],
    escondido: [
      {
        fato: `Segredo do capítulo ${numero}`,
        quemSabe: ['Caio'],
        quemSuspeita: ['Isadora'],
        quemAcreditaErrado: [{ quem: 'Isadora', acredita: 'Acredita que foi acidente' }],
      },
    ],
    pendencias: [
      {
        id: `pend${String(numero).padStart(4, '0')}`,
        descricao: `Resolver a pista do capítulo ${numero}`,
        estado: 'aberta',
        desde: numero,
      },
    ],
    fatosFixos: [
      {
        id: `fato${String(numero).padStart(4, '0')}`,
        fato: `No capítulo ${numero}, a chave prateada ficou na gaveta ${numero}.`,
        tipo: 'objeto',
      },
    ],
    proximoPasso: `Investigar a pista ${numero + 1}.`,
    ...extra,
  };
}

describe('continuidade no pedido e orçamento de 30 capítulos', () => {
  it('corrigir um registro altera o estado e o texto de <continuidade> do pedido seguinte', () => {
    const original = criarRegistro(1, {
      personagens: [
        {
          nome: 'Isadora',
          estadoEmocional: 'tranquila',
          sabeAgora: ['Nada ainda'],
          esconde: [],
        },
      ],
      fatosFixos: [{ id: 'f0000001', fato: 'Copo azul ficou na pia', tipo: 'objeto' }],
    });
    const corrigido: RegistroDeContinuidade = {
      ...original,
      corrigidoPorMim: true,
      personagens: [
        {
          nome: 'Isadora',
          estadoEmocional: 'furiosa',
          sabeAgora: ['Caio mentiu sobre a ligação'],
          esconde: [],
        },
      ],
      fatosFixos: [{ id: 'f0000001', fato: 'Copo verde quebrou no chão', tipo: 'objeto' }],
    };

    const antes = formatarContinuidadeParaPedido([original], []);
    const depois = formatarContinuidadeParaPedido([corrigido], []);

    expect(antes).toContain('tranquila');
    expect(antes).toContain('Copo azul ficou na pia');
    expect(depois).toContain('furiosa');
    expect(depois).toContain('Caio mentiu sobre a ligação');
    expect(depois).toContain('Copo verde quebrou no chão');
    expect(depois).not.toContain('tranquila');
  });

  it('mantém uma série de teste com 30 capítulos abaixo de ~45 mil tokens no pedido', async () => {
    const registros = Array.from({ length: 30 }, (_, i) => criarRegistro(i + 1));
    const fatosManuais: FatoFixoManual[] = [
      {
        id: 'fm000001',
        fato: 'O relógio do corredor está parado em 23:15 desde o capítulo 1.',
        tipo: 'horario',
        criadoEm: '2026-12-19T22:00:00-03:00',
      },
    ];

    const continuidade = formatarContinuidadeParaPedido(registros, fatosManuais);
    expect(continuidade).toBeDefined();
    expect(estimarTokens(continuidade!)).toBeLessThanOrEqual(TETOS.continuidade);
    expect(continuidade).toContain('O relógio do corredor está parado em 23:15');
    expect(continuidade).toContain('Cap. 30');

    const cenaGrande = Array.from({ length: 6 }, (_, i) => {
      const paragrafo = `Esta é a cena ${i + 1}, cheia de diálogo e tensão silenciosa enquanto a chuva bate contra a janela da casa antiga.`;
      return [
        `${paragrafo} ${'Eles esperaram em silêncio no corredor escuro. '.repeat(260)}`,
        `— Você trouxe o que eu pedi? — perguntou Isadora na cena ${i + 1}.`,
      ].join('\n\n');
    }).join('\n\n* * *\n\n');

    const pedido = await montarPedido({
      tarefa: 'escrever_cena',
      guia: 'Preferências detalhadas de escrita. '.repeat(900),
      regras: [
        {
          id: 'r1',
          tipo: 'evitar',
          texto: 'Evitar clichês.',
          ativa: true,
          origem: 'eu',
          criadaEm: '2026-12-19T00:00:00Z',
        },
      ],
      historia: 'Premissa e elenco resumido. '.repeat(500),
      biblia: 'Bíblia aprovada da série. '.repeat(1200),
      continuidade,
      capituloAnterior: 'Final do capítulo 30. '.repeat(700),
      plano: 'Plano do capítulo 31 com 6 cenas.',
      textoJaEscrito: cenaGrande,
      dados: {
        capitulo: 31,
        cena: 7,
        total: 8,
        proxima: 8,
        ultima: false,
        objetivo: 'Confronto final na biblioteca',
        local: 'biblioteca',
        momento: 'meia-noite',
        personagens: 'Isadora, Caio',
        avancoEmocional: 'A verdade finalmente aparece',
        palavras: 1100,
        minimo: 900,
        maximo: 1300,
        temTextoAnterior: true,
        temCapituloAnterior: true,
        temContinuidade: true,
      },
    });

    const total = estimarTokens(pedido.sistema) + estimarTokens(pedido.mensagem);
    expect(total).toBeLessThanOrEqual(META_DE_TOKENS + 50);
    expect(pedido.mensagem).toContain('<continuidade>');
    expect(pedido.mensagem).toContain('[Resumo da cena 1]');
  });
});
