import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Teste de contraste dos tokens (05_interface.md, seção 10.1). Todas as combinações de texto
 * e fundo, nos dois temas, precisam passar de 4,5 (WCAG 2.2 AA). Se uma mudança de cor
 * quebrar isto, o `npm run verificar` falha.
 */

// Sem os comentários, para o seletor de cada bloco ficar limpo
const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

type Tokens = Record<string, string>;

function lerBloco(seletor: RegExp): Tokens {
  const tokens: Tokens = {};
  for (const bloco of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [, cabecalho = '', corpo = ''] = bloco;
    if (!seletor.test(cabecalho)) continue;
    for (const declaracao of corpo.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      tokens[declaracao[1] ?? ''] = (declaracao[2] ?? '').trim();
    }
  }
  return tokens;
}

const base = lerBloco(/^\s*:root\s*$/);
const temas: Record<'escuro' | 'claro', Tokens> = {
  escuro: { ...base, ...lerBloco(/data-tema='escuro'/) },
  claro: { ...base, ...lerBloco(/data-tema='claro'/) },
};

function luminancia(hex: string): number {
  const canais = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (canais[0] ?? 0) + 0.7152 * (canais[1] ?? 0) + 0.0722 * (canais[2] ?? 0);
}

function contraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return ((claro ?? 0) + 0.05) / ((escuro ?? 0) + 0.05);
}

function cor(tema: 'escuro' | 'claro', token: string): string {
  const valor = temas[tema][token];
  if (!valor?.startsWith('#'))
    throw new Error(`O token --${token} não é uma cor hex no tema ${tema}`);
  return valor;
}

const TEXTOS = [
  'tinta',
  'tinta-suave',
  'bordo-texto',
  'dourado-texto',
  'sucesso',
  'alerta',
  'erro',
];
const FUNDOS = ['fundo', 'superficie', 'superficie-2'];

describe.each(['escuro', 'claro'] as const)('contraste dos tokens, tema %s', (tema) => {
  for (const texto of TEXTOS) {
    for (const fundo of FUNDOS) {
      it(`--${texto} sobre --${fundo} passa de 4,5`, () => {
        expect(contraste(cor(tema, texto), cor(tema, fundo))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it('texto sobre o bordô passa de 4,5, também com o mouse em cima', () => {
    expect(contraste(cor(tema, 'sobre-bordo'), cor(tema, 'bordo'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(cor(tema, 'sobre-bordo'), cor(tema, 'bordo-hover'))).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it('o texto se lê sobre o que saiu e o que entrou na comparação', () => {
    for (const fundo of ['saiu-fundo', 'entrou-fundo']) {
      expect(contraste(cor(tema, 'tinta'), cor(tema, fundo))).toBeGreaterThanOrEqual(4.5);
      expect(contraste(cor(tema, 'tinta-suave'), cor(tema, fundo))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('o contorno de foco se distingue de todos os fundos (3:1)', () => {
    for (const fundo of FUNDOS) {
      expect(contraste(cor(tema, 'foco'), cor(tema, fundo))).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('capas das histórias', () => {
  const capas = ['vinho', 'marinho', 'musgo', 'couro', 'grafite', 'ameixa', 'ocre', 'petroleo'];

  it.each(capas)('o título sobre a capa %s passa de 7', (capa) => {
    expect(
      contraste(cor('escuro', 'capa-titulo'), cor('escuro', `capa-${capa}`)),
    ).toBeGreaterThanOrEqual(7);
  });

  it('o catálogo de capas do CSS bate com o dos esquemas', async () => {
    const { CORES_DE_CAPA } = await import('@gc/compartilhado');
    expect([...CORES_DE_CAPA].sort()).toEqual([...capas].sort());
  });
});

describe('os dois temas definem as mesmas cores', () => {
  it('nenhum token de cor existe só num tema', () => {
    const nomes = (tema: 'escuro' | 'claro') => {
      const proprios = { ...temas[tema] };
      for (const nome of Object.keys(base)) delete proprios[nome];
      return Object.keys(proprios).sort();
    };
    expect(nomes('claro')).toEqual(nomes('escuro'));
  });
});
