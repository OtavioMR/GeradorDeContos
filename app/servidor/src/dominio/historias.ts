import { randomInt } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import {
  CAPITULOS_PADRAO_DA_SERIE,
  CORES_DE_CAPA,
  Historia,
  TAMANHO_PADRAO,
  type Escolha,
  type MudancaDeEscolhas,
  type MudancaDeHistoria,
  type Tamanho,
} from '@gc/compartilhado';
import { atualizarJson, gravarJson, lerJson, type OpcoesDoArmazem } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';

/** Histórias (03_dados.md, seção 5): uma pasta por história, com o `historia.json` dentro. */

const MIGRACOES = { formatoAtual: 1, migracoes: {} };
const ALFABETO = 'abcdefghijklmnopqrstuvwxyz0123456789';
const ID_DE_HISTORIA = /^[a-z0-9]{8}$/;

export class ErroHistoriaNaoEncontrada extends Error {
  constructor(public readonly id: string) {
    super('Não achei essa história.');
    this.name = 'ErroHistoriaNaoEncontrada';
  }
}

export function novoIdDeHistoria(): string {
  return Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
}

/** "O Lado Esquerdo!" vira "o-lado-esquerdo": sem acento, só letras, números e hífens. */
export function simplificarTitulo(titulo: string, tipo: 'conto' | 'serie' = 'conto'): string {
  const simples = titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return simples === '' ? (tipo === 'serie' ? 'serie-nova' : 'conto-novo') : simples;
}

const arquivoDaHistoria = (pasta: string) => join(pasta, 'historia.json');

/** A pasta da história com este id (o nome é "título--id"), ou `undefined` se não existe. */
export async function pastaDaHistoria(caminhos: Caminhos, id: string): Promise<string | undefined> {
  if (!ID_DE_HISTORIA.test(id)) return undefined;
  const entradas = await fs.readdir(caminhos.historias, { withFileTypes: true }).catch(() => []);
  const achada = entradas.find(
    (entrada) => entrada.isDirectory() && entrada.name.endsWith(`--${id}`),
  );
  return achada ? join(caminhos.historias, achada.name) : undefined;
}

const opcoesDeLeitura = (): OpcoesDoArmazem => ({ migracoes: MIGRACOES });

export async function lerHistoria(caminhos: Caminhos, id: string): Promise<Historia> {
  const pasta = await pastaDaHistoria(caminhos, id);
  const historia = pasta
    ? await lerJson(arquivoDaHistoria(pasta), Historia, opcoesDeLeitura())
    : undefined;
  if (!historia) throw new ErroHistoriaNaoEncontrada(id);
  return historia;
}

/** Todas as histórias, da mais recente para a mais antiga. Uma pasta ilegível não derruba a lista. */
export async function listarHistorias(
  caminhos: Caminhos,
  aviso?: (mensagem: string, dados: object) => void,
): Promise<Historia[]> {
  const entradas = await fs.readdir(caminhos.historias, { withFileTypes: true }).catch(() => []);
  const historias: Historia[] = [];
  for (const entrada of entradas) {
    if (!entrada.isDirectory() || !entrada.name.includes('--')) continue;
    try {
      const historia = await lerJson(
        arquivoDaHistoria(join(caminhos.historias, entrada.name)),
        Historia,
        opcoesDeLeitura(),
      );
      if (historia) historias.push(historia);
    } catch (erro) {
      aviso?.('história ilegível', { pasta: entrada.name, erro: String(erro) });
    }
  }
  return historias.sort((a, b) => b.alteradaEm.localeCompare(a.alteradaEm));
}

/** Começa um conto ou série em planejamento: tudo "A IA decide", tamanho normal, na premissa. */
export async function criarHistoria(
  caminhos: Caminhos,
  entrada: {
    tipo?: 'conto' | 'serie';
    titulo?: string;
    tamanho?: Tamanho;
    capitulosPlanejados?: number;
  } = {},
): Promise<Historia> {
  const id = novoIdDeHistoria();
  const agora = new Date().toISOString();
  const titulo = entrada.titulo?.trim() ?? '';
  const tipo = entrada.tipo ?? 'conto';
  const historia: Historia = {
    formato: 1,
    id,
    titulo,
    tipo,
    situacao: 'planejando',
    arquivada: false,
    criadaEm: agora,
    alteradaEm: agora,
    capa: { cor: CORES_DE_CAPA[randomInt(CORES_DE_CAPA.length)] ?? 'vinho' },
    premissa: { origem: 'eu' },
    escolhas: {},
    personagensSimples: [],
    elenco: [],
    acontecimentos: [],
    tamanho: entrada.tamanho ?? TAMANHO_PADRAO,
    ...(tipo === 'serie'
      ? { serie: { capitulosPlanejados: entrada.capitulosPlanejados ?? CAPITULOS_PADRAO_DA_SERIE } }
      : {}),
    biblia: { existe: false, aprovada: false },
    progresso: { capitulosEscritos: 0, palavras: 0 },
    rascunhoDoPassoAPasso: { passo: 'premissa' },
  };
  const pasta = join(caminhos.historias, `${simplificarTitulo(titulo, tipo)}--${id}`);
  await fs.mkdir(pasta, { recursive: true });
  return gravarJson(arquivoDaHistoria(pasta), Historia, historia);
}

async function mudar(
  caminhos: Caminhos,
  id: string,
  transformar: (atual: Historia) => Historia,
): Promise<Historia> {
  const pasta = await pastaDaHistoria(caminhos, id);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(id);
  return atualizarJson(
    arquivoDaHistoria(pasta),
    Historia,
    () => {
      throw new ErroHistoriaNaoEncontrada(id);
    },
    (atual) => ({ ...transformar(atual), alteradaEm: new Date().toISOString() }),
    opcoesDeLeitura(),
  );
}

/** Mudança feita pelo servidor (a escrita atualiza situação e progresso). */
export function atualizarHistoria(
  caminhos: Caminhos,
  id: string,
  transformar: (atual: Historia) => Historia,
): Promise<Historia> {
  return mudar(caminhos, id, transformar);
}

/** Aplica só o que veio. `rascunhoDoPassoAPasso: null` encerra o planejamento. */
export function mudarHistoria(
  caminhos: Caminhos,
  id: string,
  mudanca: MudancaDeHistoria,
): Promise<Historia> {
  return mudar(caminhos, id, (atual) => {
    const { rascunhoDoPassoAPasso, ultimaLeitura, serie, ...resto } = mudanca;
    const nova: Historia = { ...atual, ...resto };
    if (ultimaLeitura) nova.ultimaLeitura = { ...ultimaLeitura, em: new Date().toISOString() };
    if (serie) {
      const excecoes = Object.entries(serie.tamanhoPorCapitulo ?? {}).filter(
        ([numero]) => Number(numero) <= serie.capitulosPlanejados,
      );
      nova.serie = {
        capitulosPlanejados: serie.capitulosPlanejados,
        ...(excecoes.length > 0 ? { tamanhoPorCapitulo: Object.fromEntries(excecoes) } : {}),
      };
    }
    if (rascunhoDoPassoAPasso === null) delete nova.rascunhoDoPassoAPasso;
    else if (rascunhoDoPassoAPasso !== undefined)
      nova.rascunhoDoPassoAPasso = rascunhoDoPassoAPasso;
    return nova;
  });
}

/** Mescla as escolhas por campo. `null` apaga a escolha: o campo volta a "A IA decide". */
export function mudarEscolhas(
  caminhos: Caminhos,
  id: string,
  mudanca: MudancaDeEscolhas,
): Promise<Historia> {
  return mudar(caminhos, id, (atual) => {
    const escolhas: Record<string, Escolha> = { ...atual.escolhas };
    for (const [campo, escolha] of Object.entries(mudanca)) {
      if (escolha === null) delete escolhas[campo];
      else escolhas[campo] = escolha;
    }
    return { ...atual, escolhas };
  });
}

const nomeDaPasta = (titulo: string, id: string, tipo: 'conto' | 'serie' = 'conto') =>
  `${simplificarTitulo(titulo, tipo)}--${id}`;

/**
 * Muda o título e o nome da pasta. Com uma geração em andamento (`moverPasta: false`), ou se o
 * Windows estiver segurando a pasta, fica o nome antigo: o app acha a história pelo id.
 */
export async function renomearHistoria(
  caminhos: Caminhos,
  id: string,
  titulo: string,
  moverPasta: boolean,
): Promise<Historia> {
  const historia = await mudar(caminhos, id, (atual) => ({ ...atual, titulo }));
  const pasta = await pastaDaHistoria(caminhos, id);
  if (moverPasta && pasta) {
    await fs
      .rename(pasta, join(caminhos.historias, nomeDaPasta(titulo, id, historia.tipo)))
      .catch(() => undefined);
  }
  return historia;
}

/** Copia a pasta inteira (texto, versões, plano) com um id novo. */
export async function duplicarHistoria(caminhos: Caminhos, id: string): Promise<Historia> {
  const original = await lerHistoria(caminhos, id);
  const pasta = await pastaDaHistoria(caminhos, id);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(id);
  const novoId = novoIdDeHistoria();
  const agora = new Date().toISOString();
  const tituloPadrao = original.tipo === 'serie' ? 'Série sem título' : 'Conto sem título';
  const titulo = `${original.titulo.trim() || tituloPadrao} (cópia)`.slice(0, 200);
  const destino = join(caminhos.historias, nomeDaPasta(titulo, novoId, original.tipo));
  await fs.cp(pasta, destino, { recursive: true, filter: (origem) => !origem.endsWith('.tmp') });
  return gravarJson(arquivoDaHistoria(destino), Historia, {
    ...original,
    id: novoId,
    titulo,
    criadaEm: agora,
    alteradaEm: agora,
  });
}
