import { describe, expect, it } from 'vitest';
import type { Historia } from '@gc/compartilhado';
import { formatarAcontecimentos, formatarHistoria } from './historia.ts';

const base: Historia = {
  formato: 1,
  id: 'abcd1234',
  titulo: '',
  tipo: 'conto',
  situacao: 'planejando',
  arquivada: false,
  criadaEm: '2026-12-15T10:00:00.000Z',
  alteradaEm: '2026-12-15T10:00:00.000Z',
  capa: { cor: 'vinho' },
  premissa: { valor: 'Dois colegas e um trabalho em dupla.', origem: 'eu' },
  escolhas: {},
  elenco: [],
  acontecimentos: [],
  tamanho: { tipo: 'normal' },
  biblia: { existe: false, aprovada: false },
  progresso: { capitulosEscritos: 0, palavras: 0 },
};

describe('formatarHistoria', () => {
  it('mostra a premissa e as escolhas com a origem por extenso', () => {
    const texto = formatarHistoria({
      ...base,
      escolhas: {
        atmosfera: { valor: 'Melancólica', origem: 'eu' },
        ritmo_romance: { valor: 'Slow burn', origem: 'ia', justificativa: 'combina' },
        ciume: { livre: true, origem: 'ia' },
      },
    });
    expect(texto).toContain('Premissa (definida pelo leitor: não alterar): Dois colegas');
    expect(texto).toContain('Atmosfera: Melancólica  [definido pelo leitor: não alterar]');
    expect(texto).toContain('Ritmo do romance: Slow burn  [decidido pela IA: pode desenvolver]');
    expect(texto).toContain('Ciúme: livre  [a IA decide caso a caso]');
    // O que ninguém decidiu ainda aparece como em aberto, e o final começa em aberto.
    expect(texto).toContain('Tempo verbal: em aberto');
    expect(texto).toContain('Final: em aberto');
  });

  it('lista os personagens, ignora os sem nome e avisa quando a IA cria os que faltarem', () => {
    const texto = formatarHistoria({
      ...base,
      titulo: 'Chuva',
      personagensSimples: [
        { nome: 'Isadora', descricao: '22, gótica, irônica' },
        { nome: '  ', descricao: 'sem nome' },
        { nome: 'Caio', descricao: '' },
      ],
      rascunhoDoPassoAPasso: { passo: 'conceito', iaCriaPersonagens: true },
    });
    expect(texto).toContain('Título: Chuva');
    expect(texto).toContain('- Isadora: 22, gótica, irônica');
    expect(texto).toContain('- Caio\n');
    expect(texto).not.toContain('sem nome');
    expect(texto).toContain('Personagens que faltarem: a IA cria');
  });

  it('lista as escolhas de todas as rodadas (dinâmica e tom)', () => {
    const texto = formatarHistoria({
      ...base,
      escolhas: {
        como_se_conhecem: { valor: 'Colegas de turma', origem: 'eu' },
        tom_humor: { valor: 'Muito', origem: 'eu' },
      },
    });
    expect(texto).toContain('Dinâmica do casal:');
    expect(texto).toContain('Tom (cada escala vai de "Quase nada" a "Muito"):');
    expect(texto).toContain(': Colegas de turma  [definido pelo leitor: não alterar]');
    expect(texto).toContain(': Muito  [definido pelo leitor: não alterar]');
  });

  it('inclui os grandes acontecimentos, sem os ocultos', () => {
    const texto = formatarHistoria({
      ...base,
      acontecimentos: [
        { id: 'ac000001', descricao: 'Um adeus no cais.', momento: 'fim', origem: 'eu' },
        { id: 'ac000002', descricao: 'Uma briga feia.', momento: 'meio', origem: 'ia' },
        {
          id: 'ac000003',
          descricao: 'Segredo do modo surpresa.',
          momento: 'meio',
          origem: 'eu',
          oculto: true,
        },
        { id: 'ac000004', descricao: 'Um telefonema.', momento: { capitulo: 3 }, origem: 'eu' },
        { id: 'ac000005', descricao: 'O primeiro olhar.', momento: 'comeco', origem: 'eu' },
      ],
    });
    expect(texto).toContain(
      'Grandes acontecimentos (definidos pelo leitor: precisam acontecer, perto do momento indicado):\n' +
        '- No começo: O primeiro olhar.\n' +
        '- No meio: Uma briga feia. (sugerido pela IA)\n' +
        '- No fim: Um adeus no cais.\n' +
        '- No capítulo 3: Um telefonema.',
    );
    expect(texto).not.toContain('surpresa');
  });

  it('sem acontecimentos, não há o bloco', () => {
    expect(formatarAcontecimentos([])).toBe('');
    expect(formatarHistoria(base)).not.toContain('Grandes acontecimentos');
  });

  it('inclui o formato e os tamanhos diferentes por capítulo numa série', () => {
    const texto = formatarHistoria({
      ...base,
      tipo: 'serie',
      serie: {
        capitulosPlanejados: 10,
        tamanhoPorCapitulo: {
          '5': { tipo: 'gigante' },
          '2': { tipo: 'curto' },
        },
      },
    });
    expect(texto).toContain('Formato: Série de 10 capítulos (tamanho padrão: Normal).');
    expect(texto).toContain(
      'Tamanhos diferentes por capítulo: capítulo 2 (Curto), capítulo 5 (Gigante).',
    );
  });
});
