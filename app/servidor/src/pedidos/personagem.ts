import {
  CAMPOS_DA_FICHA,
  PARTES_DA_FICHA,
  ROTULOS_DAS_PARTES,
  type Personagem,
} from '@gc/compartilhado';

const MARCA = {
  eu: 'definido pelo leitor: não alterar',
  ia: 'preenchido pela IA: pode desenvolver',
} as const;

/**
 * A ficha do personagem para a camada 4 do pedido (04_ia.md, seção 9.1): campo a campo, por parte,
 * com a origem por extenso, mais as relações. Campo vazio não aparece.
 */
export function formatarFicha(personagem: Personagem): string {
  const partes: string[] = [];
  for (const parte of PARTES_DA_FICHA) {
    const linhas: string[] = [];
    for (const campo of CAMPOS_DA_FICHA.filter((c) => c.parte === parte)) {
      const escolha = personagem.campos[campo.id];
      const valor = escolha?.valor?.trim() ?? '';
      if (!escolha || valor === '') continue;
      const marca = escolha.origem === 'ia' ? MARCA.ia : MARCA.eu;
      linhas.push(`${campo.rotulo}: ${valor}  [${marca}]`);
    }
    if (linhas.length > 0) partes.push(`${ROTULOS_DAS_PARTES[parte]}:\n${linhas.join('\n')}`);
  }

  const relacoes = personagem.relacoes.filter((relacao) => relacao.nome.trim() !== '');
  if (relacoes.length > 0) {
    const linhas = relacoes.map(
      (relacao) =>
        `- ${relacao.nome.trim()} (${relacao.tipo.trim() || 'relação'})${relacao.frase.trim() ? `: ${relacao.frase.trim()}` : ''}`,
    );
    partes.push(`Relações:\n${linhas.join('\n')}`);
  }

  if (partes.length === 0) return 'Ficha do personagem: ainda vazia.';
  return `Ficha do personagem:\n\n${partes.join('\n\n')}`;
}
