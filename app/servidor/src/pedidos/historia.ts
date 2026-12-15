import { camposDoContoBasico, escolhaDoCampo, type Historia } from '@gc/compartilhado';
import { formatarEscolhas } from './montador.ts';

/**
 * A camada 4 do pedido (04_ia.md, seção 9.1): a premissa, os personagens e as escolhas do
 * planejamento, cada escolha com a origem por extenso.
 */
export function formatarHistoria(historia: Historia): string {
  const partes: string[] = [];
  if (historia.titulo.trim() !== '') partes.push(`Título: ${historia.titulo.trim()}`);
  const premissa = historia.premissa.valor?.trim();
  if (premissa) partes.push(`Premissa (definida pelo leitor: não alterar): ${premissa}`);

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
