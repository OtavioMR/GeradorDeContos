import type { Acontecimento, CapituloPlanejado, PlanoDeCenas } from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import { lerTextoDoCapitulo } from '../dominio/capitulos.ts';
import { contarPalavras } from '../ia/posprocessamento.ts';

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

/**
 * Extrai as últimas `maxPalavras` palavras do capítulo anterior (04_ia.md, seção 9.1, camada 7),
 * tentando preservar fronteiras de parágrafo.
 */
export function extrairFinalDoCapituloAnterior(corpo: string, maxPalavras = 1500): string {
  const limpo = corpo.trim();
  if (limpo === '') return '';
  if (contarPalavras(limpo) <= maxPalavras) return limpo;

  const paragrafos = limpo.split(/\n{2,}/).filter((p) => p.trim() !== '');
  const escolhidos: string[] = [];
  let acumulado = 0;

  for (let i = paragrafos.length - 1; i >= 0; i--) {
    const p = paragrafos[i] ?? '';
    const qtd = contarPalavras(p);
    if (escolhidos.length === 0 && qtd > maxPalavras) {
      const palavras = p.split(/\s+/);
      escolhidos.push(palavras.slice(palavras.length - maxPalavras).join(' '));
      break;
    }
    if (acumulado + qtd > maxPalavras) break;
    escolhidos.unshift(p);
    acumulado += qtd;
  }

  return `[…]\n\n${escolhidos.join('\n\n')}`;
}

/** Formata a camada 7 (`<capitulo_anterior>`). */
export function formatarCapituloAnterior(
  numero: number,
  titulo: string,
  corpo: string,
  maxPalavras = 1500,
): string {
  const trecho = extrairFinalDoCapituloAnterior(corpo, maxPalavras);
  if (trecho === '') return '';
  const cabecalho = `Final do capítulo ${numero}${titulo.trim() ? ` (${titulo.trim()})` : ''}:`;
  return `${cabecalho}\n\n${trecho}`;
}

/** Lê e formata a camada 7 para o capítulo `numeroAtual`. */
export async function camadaDoCapituloAnterior(
  caminhos: Caminhos,
  historiaId: string,
  numeroAtual: number,
): Promise<string | undefined> {
  if (numeroAtual <= 1 || !historiaId) return undefined;
  const anterior = await lerTextoDoCapitulo(caminhos, historiaId, numeroAtual - 1).catch(
    () => undefined,
  );
  if (!anterior || anterior.corpo.trim() === '') return undefined;
  return formatarCapituloAnterior(numeroAtual - 1, anterior.titulo, anterior.corpo);
}

/** Formata as informações de um capítulo planejado no mapa da série para o pedido de `plano_de_cenas`. */
export function formatarCapituloDoMapa(
  capitulo: CapituloPlanejado,
  acontecimentos: readonly Acontecimento[],
): string {
  const linhas: string[] = [];
  if (capitulo.tituloProvisorio.trim()) {
    linhas.push(`Título provisório: ${capitulo.tituloProvisorio.trim()}`);
  }
  linhas.push(`Objetivo: ${capitulo.objetivo}`);
  if (capitulo.cenasPrincipais.length > 0) {
    linhas.push(`Cenas principais:\n${capitulo.cenasPrincipais.map((c) => `- ${c}`).join('\n')}`);
  }
  linhas.push(`Avanço emocional: ${capitulo.avancoEmocional}`);
  linhas.push(`Conflito: ${capitulo.conflito}`);
  linhas.push(`Final previsto: ${nomeDoFinal(capitulo.final.tipo)}: ${capitulo.final.descricao}`);

  const porId = new Map(acontecimentos.map((ac) => [ac.id, ac]));
  const vinculados = capitulo.acontecimentos
    .map((id) => porId.get(id))
    .filter((ac): ac is Acontecimento => ac !== undefined && ac.oculto !== true);
  if (vinculados.length > 0) {
    linhas.push(
      `Grandes acontecimentos deste capítulo (precisam acontecer aqui):\n${vinculados
        .map((ac) => `- ${ac.descricao}`)
        .join('\n')}`,
    );
  }
  return linhas.join('\n');
}
