import type { PlanoDeCenas } from '@gc/compartilhado';

const NOME_DO_FINAL = {
  gancho: 'um gancho',
  decisao: 'uma decisão',
  calmo: 'um final calmo',
  revelacao: 'uma revelação',
} as const;

export const nomeDoFinal = (tipo: PlanoDeCenas['final']['tipo']): string => NOME_DO_FINAL[tipo];

/** A camada 8 do pedido (04_ia.md, seção 9.1): todas as cenas, com a atual marcada. */
export function formatarPlano(plano: PlanoDeCenas, cenaAtual?: number): string {
  const cenas = plano.cenas.map((cena) => {
    const marca = cena.numero === cenaAtual ? '  <-- ESCREVA ESTA AGORA' : '';
    return [
      `Cena ${cena.numero} de ${plano.cenas.length}${marca}`,
      `  Objetivo: ${cena.objetivo}`,
      `  Local e momento: ${cena.local}, ${cena.momento}`,
      `  Personagens: ${cena.personagens.join(', ') || 'a definir'}`,
      `  O que muda: ${cena.avancoEmocional}`,
    ].join('\n');
  });
  const titulo = plano.titulo ? `Capítulo ${plano.capitulo}: ${plano.titulo}\n\n` : '';
  return `${titulo}${cenas.join('\n\n')}\n\nFinal do capítulo: ${nomeDoFinal(plano.final.tipo)}. ${plano.final.descricao}`;
}

/** O alvo da próxima cena: o que falta da meta dividido pelas cenas que faltam, entre 700 e 1.800. */
export function alvoDaCena(meta: number, jaEscritas: number, restantes: number): number {
  const bruto = (meta - jaEscritas) / Math.max(1, restantes);
  return Math.round(Math.min(1800, Math.max(700, bruto)) / 10) * 10;
}
