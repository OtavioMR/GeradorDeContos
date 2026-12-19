import {
  camposDoContoBasico,
  escolhaDoCampo,
  type Historia,
  type Personagem,
} from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import { listarElenco } from '../dominio/personagens.ts';
import { formatarEscolhas } from './montador.ts';
import { formatarFichaResumida } from './personagem.ts';

/**
 * A camada 4 do pedido (04_ia.md, seção 9.1): a premissa, os personagens e as escolhas do
 * planejamento, cada escolha com a origem por extenso.
 */
export function formatarHistoria(historia: Historia, elenco: readonly Personagem[] = []): string {
  const partes: string[] = [];
  if (historia.titulo.trim() !== '') partes.push(`Título: ${historia.titulo.trim()}`);
  const premissa = historia.premissa.valor?.trim();
  if (premissa) partes.push(`Premissa (definida pelo leitor: não alterar): ${premissa}`);

  if (elenco.length > 0) {
    partes.push(
      `Personagens da história:\n\n${elenco.map((personagem) => formatarFichaResumida(personagem)).join('\n\n')}`,
    );
  }

  const personagens = (historia.personagensSimples ?? []).filter(
    (personagem) => personagem.nome.trim() !== '',
  );
  if (personagens.length > 0) {
    const linhas = personagens.map(
      (personagem) =>
        `- ${personagem.nome.trim()}${personagem.descricao.trim() ? `: ${personagem.descricao.trim()}` : ''}`,
    );
    partes.push(`Personagens:\n${linhas.join('\n')}`);
  }
  if (historia.rascunhoDoPassoAPasso?.iaCriaPersonagens) {
    partes.push('Personagens que faltarem: a IA cria, no que a história pedir.');
  }

  partes.push(
    `Escolhas:\n${formatarEscolhas(
      camposDoContoBasico().map((campo) => ({
        rotulo: campo.rotulo,
        escolha: escolhaDoCampo(historia.escolhas, campo),
      })),
    )}`,
  );
  return partes.join('\n\n');
}

/**
 * A camada "historia" do pedido já com o elenco (fichas resumidas). `semOPersonagem`: o id de um
 * personagem que fica de fora, porque a ficha inteira dele vai logo depois. Um elenco que não dá
 * para ler não derruba o pedido: segue sem ele.
 */
export async function camadaDaHistoria(
  caminhos: Caminhos,
  historia: Historia,
  { semOPersonagem }: { semOPersonagem?: string | undefined } = {},
): Promise<string> {
  const elenco = await listarElenco(caminhos, historia.id).catch((): Personagem[] => []);
  return formatarHistoria(
    historia,
    semOPersonagem ? elenco.filter((personagem) => personagem.id !== semOPersonagem) : elenco,
  );
}
