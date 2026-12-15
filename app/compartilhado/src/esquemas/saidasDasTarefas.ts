import { z } from 'zod';
import { opcoesValidas, type Campo } from '../campos.ts';

/**
 * O formato JSON de cada tarefa estruturada (04_ia.md, seção 8). O mesmo esquema vira o
 * `--json-schema` do pedido e confere a resposta (todo dado que vem da IA passa pelo zod).
 * Atenção: nada de `minLength` grande, porque a IA de teste preenche textos com o mínimo.
 */

const Texto = z.string().trim().min(1);

export const Ideia = z.object({
  titulo: Texto.describe('Título curto, de 2 a 6 palavras'),
  premissa: Texto.describe('A ideia em duas frases'),
  gancho: Texto.describe('O que prende o leitor, em uma frase'),
  genero: Texto.describe('O gênero principal'),
});
export type Ideia = z.infer<typeof Ideia>;

export const IdeiasDePremissa = z.object({ ideias: z.array(Ideia).length(3) });
export type IdeiasDePremissa = z.infer<typeof IdeiasDePremissa>;

export const OpcaoSugerida = z.object({
  valor: Texto,
  motivo: Texto.describe('Uma frase explicando por que combina com a história'),
});
export type OpcaoSugerida = z.infer<typeof OpcaoSugerida>;

export const TitulosSugeridos = z.object({ titulos: z.array(Texto).length(5) });
export type TitulosSugeridos = z.infer<typeof TitulosSugeridos>;

export interface DecisaoDaIA {
  valor: string;
  justificativa: string;
}
export type DecisoesDaIA = Record<string, DecisaoDaIA>;

/** Quantas sugestões cabem num campo: três, ou menos se o campo só tem duas opções. */
export function quantasSugestoes(campo: Campo): number {
  const fechado = campo.tipo !== 'texto' && opcoesValidas(campo).length > 0;
  return fechado ? Math.min(3, opcoesValidas(campo).length) : 3;
}

/**
 * O esquema das sugestões de um campo. Nos campos de lista fechada o valor só pode ser uma das
 * opções (inclusive "Misto", quando o campo permite).
 */
export function esquemaDeSugestoes(campo: Campo) {
  const opcoes = opcoesValidas(campo);
  const valor = campo.tipo !== 'texto' && opcoes.length > 0 ? z.enum(opcoes as [string]) : Texto;
  return z.object({
    opcoes: z
      .array(z.object({ valor, motivo: OpcaoSugerida.shape.motivo }))
      .length(quantasSugestoes(campo)),
  });
}

/**
 * O esquema de "Decide por mim": uma decisão para cada campo pedido, com o valor e uma frase de
 * motivo. Na escolha múltipla o valor é uma lista de opções (junta-se com vírgula depois).
 */
export function esquemaDeDecisoes(campos: readonly Campo[]) {
  const forma: Record<string, z.ZodType> = {};
  for (const campo of campos) {
    const opcoes = opcoesValidas(campo);
    let valor: z.ZodType;
    if (campo.tipo === 'multipla' && opcoes.length > 0) {
      valor = z.array(z.enum(opcoes as [string])).min(1);
    } else if (campo.tipo === 'opcoes' && opcoes.length > 0) {
      valor = z.enum(opcoes as [string]);
    } else {
      valor = Texto;
    }
    forma[campo.id] = z.object({
      valor,
      justificativa: Texto.describe('Uma frase explicando a escolha'),
    });
  }
  return z.object({ decisoes: z.object(forma) });
}

/** Junta o valor devolvido pela IA ("Romance" ou ["Romance","Suspense"]) no texto que se grava. */
export function valorDaDecisao(bruto: unknown): string {
  return Array.isArray(bruto) ? bruto.join(', ') : String(bruto);
}
