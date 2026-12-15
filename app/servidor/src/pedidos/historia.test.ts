import { describe, expect, it } from 'vitest';
import type { Historia } from '@gc/compartilhado';
import { formatarHistoria } from './historia.ts';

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
      rascunhoDoPassoAPasso: { passo: 'escolhas', iaCriaPersonagens: true },
    });
    expect(texto).toContain('Título: Chuva');
    expect(texto).toContain('- Isadora: 22, gótica, irônica');
    expect(texto).toContain('- Caio\n');
    expect(texto).not.toContain('sem nome');
    expect(texto).toContain('Personagens que faltarem: a IA cria');
  });
});
