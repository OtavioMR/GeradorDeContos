import { describe, expect, it } from 'vitest';
import {
  MapaDeCapitulos,
  TAREFAS,
  esquemaDoMapa,
  PedidoParaDividirCapitulo,
  PedidoParaReordenarMapa,
} from './index.ts';

describe('esquemas do mapa de capítulos', () => {
  it('valida tarefas e receitas do mapa', () => {
    expect(TAREFAS.mapa_de_capitulos).toEqual({
      grupo: 'planejamento',
      faixa: 'longa',
      estruturada: true,
    });
    expect(TAREFAS.replanejar_capitulo).toEqual({
      grupo: 'planejamento',
      faixa: 'rapida',
      estruturada: true,
    });
  });

  it('exige o número exato de capítulos no esquema da IA', () => {
    const esquema = esquemaDoMapa(2);
    const base = {
      tituloProvisorio: 'A chegada',
      objetivo: 'Apresentar o hotel.',
      cenasPrincipais: ['Chegada sob chuva', 'Descoberta da chave'],
      avancoEmocional: 'Tensão inicial entre os irmãos.',
      conflito: 'Decidir se vendem a casa.',
      final: { tipo: 'gancho' as const, descricao: 'Uma carta desliza por baixo da porta.' },
      acontecimentos: [],
    };
    expect(
      esquema.safeParse({ capitulos: [base, { ...base, tituloProvisorio: 'O cofre' }] }).success,
    ).toBe(true);
    expect(esquema.safeParse({ capitulos: [base] }).success).toBe(false);
  });

  it('valida mapa.json e pedidos de reordenar e dividir', () => {
    const mapa = MapaDeCapitulos.parse({
      formato: 1,
      versao: 1,
      capitulos: [
        {
          numero: 1,
          tituloProvisorio: 'Chuva fina',
          objetivo: 'Abrir o conflito.',
          cenasPrincipais: ['Chegada', 'Discussão'],
          avancoEmocional: 'Distância',
          conflito: 'Herança',
          final: { tipo: 'calmo', descricao: 'Silêncio no corredor.' },
          acontecimentos: ['ac123456'],
          situacao: 'planejado',
          travado: false,
        },
      ],
    });
    expect(mapa.capitulos[0]?.acontecimentos).toEqual(['ac123456']);
    expect(PedidoParaReordenarMapa.safeParse({ ordem: [2, 1] }).success).toBe(true);
    expect(PedidoParaReordenarMapa.safeParse({ ordem: [1] }).success).toBe(false);
    expect(
      PedidoParaDividirCapitulo.safeParse({
        numero: 1,
        corteCenas: 1,
        acontecimentosParte2: ['ac123456'],
      }).success,
    ).toBe(true);
  });
});
