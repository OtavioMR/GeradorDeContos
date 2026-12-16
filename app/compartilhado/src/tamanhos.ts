import type { Tamanho, TamanhoPadrao } from './esquemas/comuns.ts';

/** Tamanhos de capítulo (04_ia.md, seção 11.1). Tempos e cotas vêm das medições de 16/12/2026. */
export interface InfoDoTamanho {
  rotulo: string;
  minimo: number;
  maximo: number;
  /** Quantas palavras pedir. */
  alvo: number;
  cenas: number;
  /** Tempo estimado com o Claude Sonnet, em minutos. */
  minutos: number;
  /** Cota estimada da janela de 5 h do plano Pro, em %. */
  cotaPorCento: number;
}

export const TAMANHOS: Record<TamanhoPadrao, InfoDoTamanho> = {
  curto: {
    rotulo: 'Curto',
    minimo: 1500,
    maximo: 2000,
    alvo: 1750,
    cenas: 2,
    minutos: 1,
    cotaPorCento: 2,
  },
  normal: {
    rotulo: 'Normal',
    minimo: 2500,
    maximo: 4000,
    alvo: 3300,
    cenas: 3,
    minutos: 3,
    cotaPorCento: 4,
  },
  longo: {
    rotulo: 'Longo',
    minimo: 5000,
    maximo: 6000,
    alvo: 5500,
    cenas: 5,
    minutos: 5,
    cotaPorCento: 7,
  },
  gigante: {
    rotulo: 'Gigante',
    minimo: 8000,
    maximo: 10000,
    alvo: 9000,
    cenas: 8,
    minutos: 8,
    cotaPorCento: 12,
  },
};

/** No tamanho personalizado, uma cena a cada tantas palavras. */
export const PALAVRAS_POR_CENA = 1100;

export const TAMANHO_PADRAO: Tamanho = { tipo: 'normal' };

/** Quantas cenas (e chamadas de escrita) um tamanho pede. */
export function cenasDoTamanho(tamanho: Tamanho): number {
  if (tamanho.tipo !== 'personalizado') return TAMANHOS[tamanho.tipo].cenas;
  if (tamanho.cenas !== undefined) return tamanho.cenas;
  if (tamanho.palavras !== undefined)
    return Math.max(1, Math.round(tamanho.palavras / PALAVRAS_POR_CENA));
  return TAMANHOS.normal.cenas;
}

/** Quantas palavras um tamanho pede, no total. */
export function palavrasAlvoDoTamanho(tamanho: Tamanho): number {
  if (tamanho.tipo !== 'personalizado') return TAMANHOS[tamanho.tipo].alvo;
  if (tamanho.palavras !== undefined) return tamanho.palavras;
  if (tamanho.cenas !== undefined) return tamanho.cenas * PALAVRAS_POR_CENA;
  return TAMANHOS.normal.alvo;
}
