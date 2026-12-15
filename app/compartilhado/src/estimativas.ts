import { modeloPorId } from './modelos.ts';
import type { IdDoModelo, Tamanho } from './esquemas/comuns.ts';
import type { NomeDaJanelaDeCota } from './esquemas/ia.ts';
import { TAMANHOS, palavrasAlvoDoTamanho } from './tamanhos.ts';

export interface EstimativaDeEscrita {
  /** Tempo aproximado de escrita, em minutos (com o Claude Sonnet como referência). */
  minutos: number;
  /** Quanto da janela de cota de 5 horas a escrita deve gastar, em %. */
  cotaPorCento: number;
}

const PALAVRAS_POR_MINUTO = TAMANHOS.gigante.alvo / TAMANHOS.gigante.minutos;
const COTA_POR_PALAVRA = TAMANHOS.gigante.cotaPorCento / TAMANHOS.gigante.alvo;

/**
 * Estimativa inicial de tempo e cota (04_ia.md, seção 11.1). Os tamanhos padrão usam a tabela;
 * o personalizado é proporcional ao número de palavras. A recalculada com o histórico de uso
 * (`registros/uso-*.jsonl`) chega com o marco 1.5, quando houver cenas escritas para medir (D36).
 */
export function estimarEscrita(tamanho: Tamanho): EstimativaDeEscrita {
  if (tamanho.tipo !== 'personalizado') {
    const info = TAMANHOS[tamanho.tipo];
    return { minutos: info.minutos, cotaPorCento: info.cotaPorCento };
  }
  const palavras = palavrasAlvoDoTamanho(tamanho);
  return {
    minutos: Math.max(1, Math.round(palavras / PALAVRAS_POR_MINUTO)),
    cotaPorCento: Math.max(1, Math.round(palavras * COTA_POR_PALAVRA)),
  };
}

/** A janela de cota de 5 horas que a escrita com esta IA gasta. */
export function janelaDeCincoHoras(id: IdDoModelo): NomeDaJanelaDeCota | undefined {
  const modelo = modeloPorId(id);
  if (!modelo) return undefined;
  if (modelo.provedor === 'agy') {
    return id.startsWith('agy-claude') ? 'claude_agy_cinco_horas' : 'gemini_cinco_horas';
  }
  return 'cinco_horas';
}

/** "1.500 a 2.000 palavras" ou "cerca de 3.300 palavras". */
export function descreverPalavras(tamanho: Tamanho): string {
  const formatar = (n: number) => n.toLocaleString('pt-BR');
  if (tamanho.tipo === 'personalizado')
    return `cerca de ${formatar(palavrasAlvoDoTamanho(tamanho))} palavras`;
  const info = TAMANHOS[tamanho.tipo];
  return `${formatar(info.minimo)} a ${formatar(info.maximo)} palavras`;
}
