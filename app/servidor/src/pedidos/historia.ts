import {
  TAMANHOS,
  camposDaRodada,
  escolhaDoCampo,
  palavrasAlvoDoTamanho,
  type Acontecimento,
  type Campo,
  type Historia,
  type Personagem,
  type Tamanho,
} from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import { listarElenco } from '../dominio/personagens.ts';
import { formatarEscolhas } from './montador.ts';
import { formatarFichaResumida } from './personagem.ts';

const MOMENTOS_POR_EXTENSO = { comeco: 'No começo', meio: 'No meio', fim: 'No fim' } as const;
const ORDEM_DOS_MOMENTOS = { comeco: 0, meio: 1, fim: 2 } as const;

const posicaoDoMomento = (momento: Acontecimento['momento']): number =>
  typeof momento === 'string' ? ORDEM_DOS_MOMENTOS[momento] : 3 + momento.capitulo;

/** Os grandes acontecimentos da Rodada 5, sem os ocultos (modo surpresa), por ordem de momento. */
export function formatarAcontecimentos(acontecimentos: readonly Acontecimento[]): string {
  const visiveis = acontecimentos
    .filter((item) => item.oculto !== true && item.descricao.trim() !== '')
    .sort((a, b) => posicaoDoMomento(a.momento) - posicaoDoMomento(b.momento));
  if (visiveis.length === 0) return '';
  const linhas = visiveis.map((item) => {
    const quando =
      typeof item.momento === 'string'
        ? MOMENTOS_POR_EXTENSO[item.momento]
        : `No capítulo ${item.momento.capitulo}`;
    const origem = item.origem === 'ia' ? ' (sugerido pela IA)' : '';
    return `- ${quando}: ${item.descricao.trim()}${origem}`;
  });
  return `Grandes acontecimentos (definidos pelo leitor: precisam acontecer, perto do momento indicado):\n${linhas.join('\n')}`;
}

function rotuloDoTamanho(tamanho: Tamanho): string {
  if (tamanho.tipo === 'personalizado') {
    return `Personalizado (${palavrasAlvoDoTamanho(tamanho).toLocaleString('pt-BR')} palavras)`;
  }
  return TAMANHOS[tamanho.tipo].rotulo;
}

/**
 * A camada 4 do pedido (04_ia.md, seção 9.1): a premissa, os personagens e as escolhas do
 * planejamento, cada escolha com a origem por extenso.
 */
export function formatarHistoria(historia: Historia, elenco: readonly Personagem[] = []): string {
  const partes: string[] = [];
  if (historia.titulo.trim() !== '') partes.push(`Título: ${historia.titulo.trim()}`);
  if (historia.tipo === 'serie' && historia.serie) {
    const linhas = [
      `Formato: Série de ${historia.serie.capitulosPlanejados} capítulos (tamanho padrão: ${rotuloDoTamanho(historia.tamanho)}).`,
    ];
    const excecoes = Object.entries(historia.serie.tamanhoPorCapitulo ?? {}).sort(
      ([a], [b]) => Number(a) - Number(b),
    );
    if (excecoes.length > 0) {
      linhas.push(
        `Tamanhos diferentes por capítulo: ${excecoes
          .map(([numero, tamanho]) => `capítulo ${numero} (${rotuloDoTamanho(tamanho)})`)
          .join(', ')}.`,
      );
    }
    partes.push(linhas.join('\n'));
  }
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

  const blocos: readonly [string, readonly Campo[]][] = [
    ['Escolhas', [...camposDaRodada('conceito'), ...camposDaRodada('final')]],
    ['Dinâmica do casal', camposDaRodada('dinamica')],
    ['Tom (cada escala vai de "Quase nada" a "Muito")', camposDaRodada('tom')],
  ];
  for (const [titulo, campos] of blocos) {
    const linhas = formatarEscolhas(
      campos.map((campo) => ({
        rotulo: campo.rotulo,
        escolha: escolhaDoCampo(historia.escolhas, campo),
      })),
    );
    if (linhas !== '') partes.push(`${titulo}:\n${linhas}`);
  }

  const acontecimentos = formatarAcontecimentos(historia.acontecimentos);
  if (acontecimentos !== '') partes.push(acontecimentos);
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
