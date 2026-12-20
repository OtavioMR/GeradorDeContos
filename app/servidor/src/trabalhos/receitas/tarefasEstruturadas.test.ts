import { describe, expect, it } from 'vitest';
import {
  AcontecimentosSugeridos,
  NumeroDeCapitulosSugerido,
  type Historia,
} from '@gc/compartilhado';
import { ErroDePedidoDeTarefa, prepararTarefaEstruturada } from './tarefasEstruturadas.ts';

const historia = (extra: Partial<Historia> = {}): Historia => ({
  formato: 1,
  id: 'abcd1234',
  titulo: '',
  tipo: 'conto',
  situacao: 'planejando',
  arquivada: false,
  criadaEm: '2026-12-15T10:00:00.000Z',
  alteradaEm: '2026-12-15T10:00:00.000Z',
  capa: { cor: 'vinho' },
  premissa: { valor: 'Dois colegas.', origem: 'eu' },
  escolhas: {},
  elenco: [],
  acontecimentos: [],
  tamanho: { tipo: 'normal' },
  biblia: { existe: false, aprovada: false },
  progresso: { capitulosEscritos: 0, palavras: 0 },
  ...extra,
});

describe('sugerir_acontecimentos', () => {
  it('exige a história', () => {
    expect(() => prepararTarefaEstruturada('sugerir_acontecimentos', {}, undefined)).toThrow(
      ErroDePedidoDeTarefa,
    );
  });

  it('usa o esquema dos acontecimentos e passa o que evitar e o que já foi escolhido', () => {
    const preparo = prepararTarefaEstruturada(
      'sugerir_acontecimentos',
      { evitar: ['Um velório.', 3] },
      historia({
        acontecimentos: [
          { id: 'ac000001', descricao: ' Uma briga. ', momento: 'meio', origem: 'eu' },
          { id: 'ac000002', descricao: 'Um adeus.', momento: { capitulo: 2 }, origem: 'eu' },
          { id: 'ac000003', descricao: 'Segredo.', momento: 'fim', origem: 'eu', oculto: true },
        ],
      }),
    );
    expect(preparo?.esquema).toBe(AcontecimentosSugeridos);
    expect(preparo?.dados).toEqual({
      evitar: ['Um velório.'],
      jaEscolhidos: [
        { descricao: 'Uma briga.', momento: 'no meio' },
        { descricao: 'Um adeus.', momento: 'no capítulo 2' },
      ],
    });
  });
});

describe('sugerir_numero_de_capitulos', () => {
  it('exige história com premissa preenchida', () => {
    expect(() => prepararTarefaEstruturada('sugerir_numero_de_capitulos', {}, undefined)).toThrow(
      ErroDePedidoDeTarefa,
    );
    expect(() =>
      prepararTarefaEstruturada(
        'sugerir_numero_de_capitulos',
        {},
        historia({ premissa: { valor: '   ', origem: 'eu' } }),
      ),
    ).toThrow(ErroDePedidoDeTarefa);
  });

  it('usa o esquema de número de capítulos e informa o tamanho padrão', () => {
    const preparo = prepararTarefaEstruturada(
      'sugerir_numero_de_capitulos',
      {},
      historia({ tipo: 'serie', tamanho: { tipo: 'longo' } }),
    );
    expect(preparo?.esquema).toBe(NumeroDeCapitulosSugerido);
    expect(preparo?.dados).toEqual({ tamanhoPadrao: 'longo' });
  });
});
