import { describe, expect, it } from 'vitest';
import { Personagem, type Historia } from '@gc/compartilhado';
import { formatarHistoria } from './historia.ts';
import { montarPedido } from './montador.ts';
import { formatarFicha, formatarFichaResumida } from './personagem.ts';

const eu = (valor: string) => ({ valor, origem: 'eu' as const });

const historia: Historia = {
  formato: 1,
  id: 'abcd1234',
  titulo: 'Dueto',
  tipo: 'conto',
  situacao: 'planejando',
  arquivada: false,
  criadaEm: '2026-12-15T10:00:00.000Z',
  alteradaEm: '2026-12-15T10:00:00.000Z',
  capa: { cor: 'vinho' },
  premissa: eu('Duas violistas disputam uma vaga.'),
  escolhas: {},
  elenco: ['aaaaaaaa'],
  acontecimentos: [],
  tamanho: { tipo: 'normal' },
  biblia: { existe: false, aprovada: false },
  progresso: { capitulosEscritos: 0, palavras: 0 },
};

const isadora = Personagem.parse({
  formato: 1,
  id: 'aaaaaaaa',
  campos: {
    nome: eu('Isadora'),
    jeito_de_falar: eu('Seca, de frases curtas.'),
    musica: eu('Só toca Bach às escondidas'),
    medos: eu('Elevadores'),
  },
  relacoes: [{ id: 'rel00001', nome: 'Caio', tipo: 'Amizade', frase: 'Desde a escola.' }],
  inspiradoEmMim: false,
  jeitoDeCriar: 'eu_preencho',
  resumo: 'Violista que esconde o medo atrás da ironia.',
  exemplosDeFala: [
    { id: 'ex000001', situacao: 'Irritado', texto: '— Some daqui antes que eu me arrependa.' },
    { id: 'ex000002', situacao: 'Com carinho', texto: 'Fica mais um pouco.' },
  ],
  criadoEm: '2026-12-19T10:00:00-03:00',
  alteradoEm: '2026-12-19T10:00:00-03:00',
  copia: { historiaId: 'abcd1234', copiadoEm: '2026-12-19T10:00:00-03:00' },
  nestaHistoria: {
    estadoEmocional: 'Tensa',
    oQueSabe: '',
    oQueEsconde: 'A lesão no pulso',
    oQueMudou: '',
  },
});

describe('formatarFichaResumida', () => {
  it('traz nome, resumo, campos essenciais, relações, nesta história e exemplos', () => {
    const texto = formatarFichaResumida(isadora);
    console.log(`\n--- ficha resumida ---\n${texto}\n---`);
    expect(texto.startsWith('Isadora')).toBe(true);
    expect(texto).toContain('Resumo: Violista que esconde o medo atrás da ironia.');
    expect(texto).toContain('Seca, de frases curtas.');
    expect(texto).toContain('Elevadores');
    expect(texto).toContain('- Caio (Amizade): Desde a escola.');
    expect(texto).toContain('Estado emocional: Tensa');
    expect(texto).toContain('O que esconde: A lesão no pulso');
    expect(texto).not.toContain('O que sabe');
    expect(texto).toContain('- (Irritado) — Some daqui antes que eu me arrependa.');
    expect(texto).toContain('- (Com carinho) — Fica mais um pouco.');
  });

  it('deixa de fora campos que não são essenciais e a marca de origem', () => {
    const texto = formatarFichaResumida(isadora);
    expect(texto).not.toContain('Bach');
    expect(texto).not.toContain('definido pelo leitor');
  });

  it('corta valores muito longos e usa "Sem nome"', () => {
    const longo = Personagem.parse({ ...isadora, campos: { medos: eu('x'.repeat(500)) } });
    const texto = formatarFichaResumida(longo);
    expect(texto.startsWith('Sem nome')).toBe(true);
    expect(texto).toContain('…');
    expect(texto).not.toContain('x'.repeat(301));
  });

  it('inspirado em mim leva a linha de aviso, na resumida e na completa', () => {
    const eumesmo = Personagem.parse({ ...isadora, inspiradoEmMim: true });
    expect(formatarFichaResumida(eumesmo)).toContain('nunca invente detalhes da vida real dele');
    expect(formatarFicha(eumesmo)).toContain('nunca invente detalhes da vida real dele');
    expect(formatarFicha(isadora)).not.toContain('Inspirado no leitor');
  });
});

describe('a ficha completa com voz', () => {
  it('leva resumo, exemplos de fala e a parte "Nesta história"', () => {
    const texto = formatarFicha(isadora);
    expect(texto).toContain('Resumo: Violista que esconde');
    expect(texto).toContain('Exemplos de fala (mantenha esta voz):\n- (Irritado) — Some daqui');
    expect(texto).toContain('Nesta história:\nEstado emocional: Tensa');
    expect(texto).toContain('Bach');
  });
});

describe('o elenco no pedido da história', () => {
  it('escrever_cena leva os exemplos de fala do elenco dentro de <historia>', async () => {
    const pedido = await montarPedido({
      tarefa: 'escrever_cena',
      guia: '',
      regras: [],
      historia: formatarHistoria(historia, [isadora]),
      dados: { capitulo: 1, cena: 1, total: 3, palavras: 400 },
    });
    const { mensagem } = pedido;
    const abre = mensagem.indexOf('<historia>');
    const fecha = mensagem.indexOf('</historia>');
    const dentro = mensagem.slice(abre, fecha);
    expect(abre).toBeGreaterThanOrEqual(0);
    expect(dentro).toContain('Personagens da história:');
    expect(dentro).toContain('— Some daqui antes que eu me arrependa.');
    expect(dentro).toContain('Fica mais um pouco.');
    expect(dentro).not.toContain('Bach');
  });

  it('sem elenco, a história sai como antes', () => {
    expect(formatarHistoria(historia)).not.toContain('Personagens da história');
  });
});
