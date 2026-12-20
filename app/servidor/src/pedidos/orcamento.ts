/**
 * Orçamento de tamanho do pedido (04_ia.md, seção 10): meta de cerca de 45 mil tokens por chamada,
 * qualquer que seja o tamanho da série. 1 token ≈ 4 caracteres em português.
 */

export const META_DE_TOKENS = 45_000;
export const AVISO_DO_GUIA_EM_TOKENS = 15_000;

export type NomeDaCamada =
  | 'papel'
  | 'guia'
  | 'regras'
  | 'historia'
  | 'biblia'
  | 'continuidade'
  | 'capitulo_anterior'
  | 'plano'
  | 'texto_ja_escrito'
  | 'tarefa';

/** Tetos aproximados por camada, em tokens. Papel, guia, plano e tarefa são fixos. */
export const TETOS: Record<NomeDaCamada, number> = {
  papel: 1_000,
  guia: 8_000,
  regras: 1_000,
  historia: 4_000,
  biblia: 8_000,
  continuidade: 7_000,
  capitulo_anterior: 2_000,
  plano: 1_000,
  texto_ja_escrito: 12_000,
  tarefa: 1_000,
};

/** Ordem dos cortes: de baixo para cima na tabela. */
const ORDEM_DOS_CORTES: NomeDaCamada[] = [
  'texto_ja_escrito',
  'capitulo_anterior',
  'continuidade',
  'biblia',
  'historia',
];

/** Das camadas cortadas, só o que está mais perto do fim importa: o resto guarda o começo. */
const GUARDAM_O_FIM = new Set<NomeDaCamada>(['texto_ja_escrito', 'capitulo_anterior']);

export interface Camada {
  nome: NomeDaCamada;
  texto: string;
}

export function estimarTokens(texto: string): number {
  return Math.ceil(texto.length / 4);
}

const MARCA_DE_CORTE = '[…]';
const SEPARADOR_DE_CENAS = /\n{2,}\*\s+\*\s+\*\n{2,}/;

function duasFrases(texto: string): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (limpo.length <= 280) return limpo;
  const frases = limpo.match(/[^.!?…]+[.!?…]+/g);
  if (frases && frases.length > 0) {
    const resumo = frases.slice(0, 2).join(' ').trim();
    if (resumo.length <= 360) return resumo;
  }
  return `${limpo.slice(0, 277).trimEnd()}…`;
}

/**
 * Em `texto_ja_escrito` (04_ia.md, seção 10): quando passa do teto e há mais de 2 cenas,
 * resume as cenas antigas em até 2 frases e mantém as 2 últimas cenas inteiras.
 */
export function resumirCenasAntigas(texto: string, maxTokens: number): string {
  if (estimarTokens(texto) <= maxTokens) return texto;
  const cenas = texto
    .split(SEPARADOR_DE_CENAS)
    .map((cena) => cena.trim())
    .filter((cena) => cena !== '');
  if (cenas.length <= 2) return cortarParaCaber(texto, maxTokens, 'fim');

  const antigas = cenas
    .slice(0, -2)
    .map((cena, i) => `[Resumo da cena ${i + 1}] ${duasFrases(cena)}`);
  const ultimas = cenas.slice(-2);
  const combinado = [...antigas, ...ultimas].join('\n\n* * *\n\n');
  if (estimarTokens(combinado) <= maxTokens) return combinado;
  return cortarParaCaber(combinado, maxTokens, 'fim');
}

/** Corta o texto para caber, sem partir um parágrafo ao meio quando dá. */
export function cortarParaCaber(
  texto: string,
  maxTokens: number,
  guardar: 'inicio' | 'fim',
): string {
  if (estimarTokens(texto) <= maxTokens) return texto;
  const maxCaracteres = Math.max(0, maxTokens * 4 - MARCA_DE_CORTE.length - 2);
  if (guardar === 'inicio') {
    const pedaco = texto.slice(0, maxCaracteres);
    const quebra = pedaco.lastIndexOf('\n\n');
    return `${(quebra > maxCaracteres * 0.5 ? pedaco.slice(0, quebra) : pedaco).trimEnd()}\n${MARCA_DE_CORTE}`;
  }
  const pedaco = texto.slice(texto.length - maxCaracteres);
  const quebra = pedaco.indexOf('\n\n');
  return `${MARCA_DE_CORTE}\n${(quebra >= 0 && quebra < maxCaracteres * 0.5 ? pedaco.slice(quebra + 2) : pedaco).trimStart()}`;
}

export interface ResultadoDoOrcamento {
  camadas: Camada[];
  /** Quanto cada camada ocupa depois dos cortes. */
  tokensPorCamada: Record<string, number>;
  total: number;
  avisos: string[];
}

/**
 * Confere o tamanho de cada camada e, se o total passar da meta, aplica os cortes na ordem da
 * tabela, de baixo para cima: cada camada que passa do seu teto volta a ele, até o total caber.
 */
export function aplicarOrcamento(
  camadas: Camada[],
  meta: number = META_DE_TOKENS,
): ResultadoDoOrcamento {
  const avisos: string[] = [];
  const resultado = camadas.map((camada) => ({ ...camada }));
  const total = () => resultado.reduce((soma, camada) => soma + estimarTokens(camada.texto), 0);

  const guia = resultado.find((camada) => camada.nome === 'guia');
  if (guia && estimarTokens(guia.texto) > AVISO_DO_GUIA_EM_TOKENS) {
    avisos.push('guia_grande');
  }

  if (total() > meta) {
    for (const nome of ORDEM_DOS_CORTES) {
      if (total() <= meta) break;
      const camada = resultado.find((item) => item.nome === nome);
      if (!camada || estimarTokens(camada.texto) <= TETOS[nome]) continue;
      camada.texto =
        nome === 'texto_ja_escrito'
          ? resumirCenasAntigas(camada.texto, TETOS[nome])
          : cortarParaCaber(camada.texto, TETOS[nome], GUARDAM_O_FIM.has(nome) ? 'fim' : 'inicio');
      avisos.push(`cortada:${nome}`);
    }
    // Último recurso: encolhe camadas variáveis guardando o essencial até caber na meta.
    if (total() > meta) {
      const escrito = resultado.find((camada) => camada.nome === 'texto_ja_escrito');
      if (escrito) {
        const alvo = Math.max(1_000, estimarTokens(escrito.texto) - (total() - meta));
        escrito.texto = cortarParaCaber(escrito.texto, alvo, 'fim');
      }
    }
    if (total() > meta) {
      for (const nome of ['capitulo_anterior', 'continuidade', 'biblia'] as const) {
        if (total() <= meta) break;
        const camada = resultado.find((item) => item.nome === nome);
        if (!camada) continue;
        const minimo = nome === 'capitulo_anterior' ? 400 : 1_000;
        const alvo = Math.max(minimo, estimarTokens(camada.texto) - (total() - meta));
        camada.texto = cortarParaCaber(
          camada.texto,
          alvo,
          GUARDAM_O_FIM.has(nome) ? 'fim' : 'inicio',
        );
      }
    }
  }

  const tokensPorCamada: Record<string, number> = {};
  for (const camada of resultado) tokensPorCamada[camada.nome] = estimarTokens(camada.texto);
  return { camadas: resultado, tokensPorCamada, total: total(), avisos };
}
