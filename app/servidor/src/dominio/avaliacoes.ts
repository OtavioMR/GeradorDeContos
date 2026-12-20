import type { AvaliacaoDeCapitulo } from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import { listarCapitulos } from './capitulos.ts';
import { lerConfig } from './config.ts';
import { listarHistorias } from './historias.ts';

/** Avaliações dos capítulos (03_dados.md, seção 5.3): ficam em cada `NN.json`; aqui são reunidas. */

/** Todos os capítulos que eu avaliei, em todas as histórias, do mais recente para o mais antigo. */
export async function listarAvaliacoes(caminhos: Caminhos): Promise<AvaliacaoDeCapitulo[]> {
  const historias = await listarHistorias(caminhos);
  const lotes = await Promise.all(
    historias.map(async (historia) => {
      const capitulos = await listarCapitulos(caminhos, historia.id).catch(() => []);
      return capitulos.flatMap((capitulo): AvaliacaoDeCapitulo[] =>
        capitulo.avaliacao
          ? [
              {
                historiaId: historia.id,
                historiaTitulo: historia.titulo,
                capitulo: capitulo.numero,
                tituloDoCapitulo: capitulo.titulo,
                nota: capitulo.avaliacao.nota,
                ...(capitulo.avaliacao.comentario
                  ? { comentario: capitulo.avaliacao.comentario }
                  : {}),
                em: capitulo.avaliacao.em,
              },
            ]
          : [],
      );
    }),
  );
  return lotes.flat().sort((a, b) => b.em.localeCompare(a.em));
}

const MAXIMO_NO_PEDIDO = 8;
const MAXIMO_DE_CARACTERES = 240;

const resumir = (texto: string) =>
  texto.length > MAXIMO_DE_CARACTERES ? `${texto.slice(0, MAXIMO_DE_CARACTERES)}…` : texto;

/**
 * O que vai no pedido quando "usar as avaliações nos pedidos" está ligado (01_produto.md, seção 12):
 * só os comentários (uma nota sem comentário não diz nada), os mais recentes primeiro, poucos e curtos
 * para não pesar. Vazio se a opção está desligada ou não há comentários.
 */
export function formatarAvaliacoesParaPedido(avaliacoes: readonly AvaliacaoDeCapitulo[]): string {
  const comComentario = avaliacoes.filter((item) => (item.comentario ?? '').trim() !== '');
  const recentes = comComentario.slice(0, MAXIMO_NO_PEDIDO);
  const linhas = (nota: AvaliacaoDeCapitulo['nota']) =>
    recentes
      .filter((item) => item.nota === nota)
      .map((item) => `- ${resumir((item.comentario ?? '').trim())}`);
  const gostei = linhas('gostei');
  const naoGostei = linhas('nao_gostei');
  const partes: string[] = [];
  if (gostei.length > 0) partes.push(`Funcionou, segundo o leitor:\n${gostei.join('\n')}`);
  if (naoGostei.length > 0)
    partes.push(`Não funcionou, segundo o leitor:\n${naoGostei.join('\n')}`);
  if (partes.length === 0) return '';
  return `Comentários do leitor sobre capítulos anteriores (use como pista do gosto dele, sem copiar):\n\n${partes.join('\n\n')}`;
}

/** O texto das avaliações para o pedido, ou `undefined` se a opção está desligada ou não há o que dizer. */
export async function avaliacoesParaOPedido(caminhos: Caminhos): Promise<string | undefined> {
  const config = await lerConfig(caminhos);
  if (!config.escrita.usarAvaliacoesNosPedidos) return undefined;
  const texto = formatarAvaliacoesParaPedido(await listarAvaliacoes(caminhos));
  return texto === '' ? undefined : texto;
}
