import type { Biblia, Historia, Origem } from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import { lerBibliaAprovada } from '../dominio/biblia.ts';
import { TETOS, estimarTokens } from './orcamento.ts';

const ROTULO_DA_ORIGEM: Record<Origem, string> = {
  eu: 'definido pelo leitor: não alterar',
  ia: 'decidido pela IA: pode desenvolver',
  aberto: 'em aberto: resolver só se a cena pedir',
};

/**
 * Formata uma bíblia para ir na camada 5 (`<biblia>`) dos pedidos de IA.
 * Itens ocultos (modo surpresa) nunca entram aqui.
 */
export function formatarBibliaParaPedido(biblia: Biblia): string {
  const blocos: string[] = [];
  for (const secao of biblia.secoes) {
    const visiveis = secao.itens.filter((item) => item.oculto !== true && item.texto.trim() !== '');
    if (visiveis.length === 0) continue;
    const linhas = visiveis.map((item) => {
      const selo = item.travado
        ? `${ROTULO_DA_ORIGEM[item.origem]}; travado: nunca mudar`
        : ROTULO_DA_ORIGEM[item.origem];
      return `- ${item.texto.trim()}  [${selo}]`;
    });
    blocos.push(`## ${secao.titulo}\n${linhas.join('\n')}`);
  }
  return blocos.join('\n\n');
}

/**
 * A camada 5 do pedido (04_ia.md, seções 9.1 e 10): usa sempre a versão aprovada da bíblia.
 * Se ela passar do teto de 8 mil tokens e existir `resumoParaPedidos`, envia a versão condensada.
 */
export async function camadaDaBiblia(
  caminhos: Caminhos,
  historia: Historia,
): Promise<string | undefined> {
  const aprovada = await lerBibliaAprovada(caminhos, historia).catch(() => null);
  if (!aprovada) return undefined;
  const completa = formatarBibliaParaPedido(aprovada);
  if (completa.trim() === '') return undefined;
  if (estimarTokens(completa) > TETOS.biblia && aprovada.resumoParaPedidos?.trim()) {
    return aprovada.resumoParaPedidos.trim();
  }
  return completa;
}
