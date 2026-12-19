import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import {
  Personagem,
  campoDaFichaPorId,
  valorValido,
  type Escolha,
  type Historia,
  type HistoriaDoPersonagem,
  type JeitoDeCriar,
  type MudancaDePersonagem,
  type PersonagemDaGaleria,
} from '@gc/compartilhado';
import { atualizarJson, gravarJson, lerJson } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import {
  ErroHistoriaNaoEncontrada,
  atualizarHistoria,
  lerHistoria,
  listarHistorias,
  novoIdDeHistoria,
  pastaDaHistoria,
} from './historias.ts';

/**
 * Personagens (03_dados.md, seção 5.4): a galeria em `personagens/<id>.json` e, para cada história,
 * uma cópia com o mesmo id em `historias/<pasta>/elenco/<id>.json`. Mudar uma não muda as outras.
 */

const MIGRACOES = { formatoAtual: 1, migracoes: {} };
const ID_DE_PERSONAGEM = /^[a-z0-9]{8}$/;

export class ErroPersonagemNaoEncontrado extends Error {
  constructor(public readonly id: string) {
    super('Não achei esse personagem.');
    this.name = 'ErroPersonagemNaoEncontrado';
  }
}

export class ErroPersonagemJaNaHistoria extends Error {
  constructor(public readonly id: string) {
    super('Esse personagem já está nesta história.');
    this.name = 'ErroPersonagemJaNaHistoria';
  }
}

/** Um campo da ficha que não existe ou que tem um valor fora do que o catálogo permite. */
export class ErroDeCampoDaFicha extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroDeCampoDaFicha';
  }
}

export const novoIdDePersonagem = novoIdDeHistoria;

const opcoesDeLeitura = () => ({ migracoes: MIGRACOES });

export const arquivoDoPersonagem = (caminhos: Caminhos, id: string) =>
  join(caminhos.personagens, `${id}.json`);

export const pastaDoElenco = (pastaDaHistoriaInteira: string) =>
  join(pastaDaHistoriaInteira, 'elenco');

export const arquivoDaCopia = (pastaDaHistoriaInteira: string, id: string) =>
  join(pastaDoElenco(pastaDaHistoriaInteira), `${id}.json`);

/**
 * Confere os campos que chegam. O id tem que estar no catálogo da ficha. Nas listas fechadas
 * (`opcoes`, `multipla`), o que a IA devolve precisa ser do catálogo; o que eu escrevo (origem
 * `eu`) pode ser livre, por causa do "Outra…". A escala é sempre uma das 5 posições.
 */
export function conferirCampos(campos: Readonly<Record<string, Escolha | null>>): void {
  for (const [id, escolha] of Object.entries(campos)) {
    const campo = campoDaFichaPorId(id);
    if (!campo) throw new ErroDeCampoDaFicha(`O campo "${id}" não existe na ficha.`);
    const valor = escolha?.valor?.trim() ?? '';
    if (escolha === null || valor === '') continue;
    const livrePermitido =
      escolha.origem === 'eu' && (campo.tipo === 'opcoes' || campo.tipo === 'multipla');
    if (campo.tipo !== 'texto' && !livrePermitido && !valorValido(campo, valor)) {
      throw new ErroDeCampoDaFicha(`O valor de "${campo.rotulo}" não é uma das opções.`);
    }
  }
}

/** Mescla campo a campo (`null` esvazia) e troca o que foi pedido. A cópia aceita `nestaHistoria`. */
function aplicarMudanca(atual: Personagem, mudanca: MudancaDePersonagem): Personagem {
  const campos: Record<string, Escolha> = { ...atual.campos };
  for (const [id, escolha] of Object.entries(mudanca.campos ?? {})) {
    if (escolha === null) delete campos[id];
    else campos[id] = escolha;
  }
  const novo: Personagem = { ...atual, campos, alteradoEm: new Date().toISOString() };
  if (mudanca.relacoes !== undefined) novo.relacoes = mudanca.relacoes;
  if (mudanca.inspiradoEmMim !== undefined) novo.inspiradoEmMim = mudanca.inspiradoEmMim;
  if (mudanca.resumo !== undefined) {
    const resumo = mudanca.resumo.trim();
    if (resumo === '') delete novo.resumo;
    else novo.resumo = resumo;
  }
  if (mudanca.exemplosDeFala !== undefined) novo.exemplosDeFala = mudanca.exemplosDeFala;
  if (mudanca.nestaHistoria !== undefined && atual.copia) {
    novo.nestaHistoria = mudanca.nestaHistoria;
  }
  return novo;
}

// ---------------------------------------------------------------- galeria

export async function lerPersonagem(caminhos: Caminhos, id: string): Promise<Personagem> {
  const personagem = ID_DE_PERSONAGEM.test(id)
    ? await lerJson(arquivoDoPersonagem(caminhos, id), Personagem, opcoesDeLeitura())
    : undefined;
  if (!personagem) throw new ErroPersonagemNaoEncontrado(id);
  return personagem;
}

/** Todos os personagens da galeria, do mais recente para o mais antigo. */
export async function listarPersonagens(
  caminhos: Caminhos,
  aviso?: (mensagem: string, dados: object) => void,
): Promise<Personagem[]> {
  const nomes = await fs.readdir(caminhos.personagens).catch(() => []);
  const personagens: Personagem[] = [];
  for (const nome of nomes) {
    if (!nome.endsWith('.json')) continue;
    try {
      const personagem = await lerJson(
        join(caminhos.personagens, nome),
        Personagem,
        opcoesDeLeitura(),
      );
      if (personagem) personagens.push(personagem);
    } catch (erro) {
      aviso?.('personagem ilegível', { arquivo: nome, erro: String(erro) });
    }
  }
  return personagens.sort((a, b) => b.alteradoEm.localeCompare(a.alteradoEm));
}

/** Para cada id de personagem, as histórias (fora da lixeira) que têm uma cópia dele. */
export async function historiasPorPersonagem(
  caminhos: Caminhos,
): Promise<Map<string, HistoriaDoPersonagem[]>> {
  const mapa = new Map<string, HistoriaDoPersonagem[]>();
  for (const historia of await listarHistorias(caminhos)) {
    for (const id of historia.elenco) {
      const lista = mapa.get(id) ?? [];
      lista.push({ id: historia.id, titulo: historia.titulo, cor: historia.capa.cor });
      mapa.set(id, lista);
    }
  }
  return mapa;
}

export function comHistorias(
  personagem: Personagem,
  mapa: Map<string, HistoriaDoPersonagem[]>,
): PersonagemDaGaleria {
  return { ...personagem, historias: mapa.get(personagem.id) ?? [] };
}

export async function lerPersonagemDaGaleria(
  caminhos: Caminhos,
  id: string,
): Promise<PersonagemDaGaleria> {
  const personagem = await lerPersonagem(caminhos, id);
  return comHistorias(personagem, await historiasPorPersonagem(caminhos));
}

export interface EntradaDeNovoPersonagem {
  jeitoDeCriar: JeitoDeCriar;
  inspiradoEmMim: boolean;
  ideia?: string | undefined;
  /** O resumo de uma linha que veio com a ficha da IA. */
  resumo?: string | undefined;
  campos: Record<string, Escolha>;
}

export async function criarPersonagem(
  caminhos: Caminhos,
  entrada: EntradaDeNovoPersonagem,
): Promise<Personagem> {
  conferirCampos(entrada.campos);
  await fs.mkdir(caminhos.personagens, { recursive: true });
  const id = novoIdDePersonagem();
  const agora = new Date().toISOString();
  const ideia = entrada.ideia?.trim();
  const resumo = entrada.resumo?.trim();
  return gravarJson(arquivoDoPersonagem(caminhos, id), Personagem, {
    formato: 1,
    id,
    campos: entrada.campos,
    relacoes: [],
    inspiradoEmMim: entrada.inspiradoEmMim,
    jeitoDeCriar: entrada.jeitoDeCriar,
    ...(ideia ? { ideia } : {}),
    ...(resumo ? { resumo } : {}),
    criadoEm: agora,
    alteradoEm: agora,
  });
}

export async function mudarPersonagem(
  caminhos: Caminhos,
  id: string,
  mudanca: MudancaDePersonagem,
): Promise<Personagem> {
  if (mudanca.campos) conferirCampos(mudanca.campos);
  await lerPersonagem(caminhos, id);
  return atualizarJson(
    arquivoDoPersonagem(caminhos, id),
    Personagem,
    () => {
      throw new ErroPersonagemNaoEncontrado(id);
    },
    (atual) => aplicarMudanca(atual, mudanca),
    opcoesDeLeitura(),
  );
}

// ----------------------------------------------------------------- elenco

async function pastaOuErro(caminhos: Caminhos, historiaId: string): Promise<string> {
  const pasta = await pastaDaHistoria(caminhos, historiaId);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(historiaId);
  return pasta;
}

export async function lerCopia(
  caminhos: Caminhos,
  historiaId: string,
  personagemId: string,
): Promise<Personagem> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const copia = ID_DE_PERSONAGEM.test(personagemId)
    ? await lerJson(arquivoDaCopia(pasta, personagemId), Personagem, opcoesDeLeitura())
    : undefined;
  if (!copia) throw new ErroPersonagemNaoEncontrado(personagemId);
  return copia;
}

/** As cópias da história, na ordem de `historia.elenco`. Uma ilegível ou ausente fica de fora. */
export async function listarElenco(
  caminhos: Caminhos,
  historiaId: string,
  aviso?: (mensagem: string, dados: object) => void,
): Promise<Personagem[]> {
  const historia = await lerHistoria(caminhos, historiaId);
  const pasta = await pastaOuErro(caminhos, historiaId);
  const elenco: Personagem[] = [];
  for (const id of historia.elenco) {
    try {
      const copia = await lerJson(arquivoDaCopia(pasta, id), Personagem, opcoesDeLeitura());
      if (copia) elenco.push(copia);
    } catch (erro) {
      aviso?.('personagem do elenco ilegível', { historiaId, id, erro: String(erro) });
    }
  }
  return elenco;
}

/** Copia o personagem da galeria para a história (mesmo id). Uma cópia por personagem. */
export async function copiarParaOElenco(
  caminhos: Caminhos,
  historiaId: string,
  personagemId: string,
): Promise<Personagem> {
  const original = await lerPersonagem(caminhos, personagemId);
  const historia = await lerHistoria(caminhos, historiaId);
  const pasta = await pastaOuErro(caminhos, historiaId);
  const existe = await fs.stat(arquivoDaCopia(pasta, personagemId)).then(
    () => true,
    () => false,
  );
  if (existe || historia.elenco.includes(personagemId)) {
    throw new ErroPersonagemJaNaHistoria(personagemId);
  }
  const agora = new Date().toISOString();
  await fs.mkdir(pastaDoElenco(pasta), { recursive: true });
  const copia = await gravarJson(arquivoDaCopia(pasta, personagemId), Personagem, {
    ...original,
    copia: { historiaId, copiadoEm: agora },
    nestaHistoria: { estadoEmocional: '', oQueSabe: '', oQueEsconde: '', oQueMudou: '' },
  });
  await atualizarHistoria(caminhos, historiaId, (atual) => adicionarAoElenco(atual, personagemId));
  return copia;
}

export function adicionarAoElenco(historia: Historia, personagemId: string): Historia {
  return historia.elenco.includes(personagemId)
    ? historia
    : { ...historia, elenco: [...historia.elenco, personagemId] };
}

export function tirarDoElencoNaHistoria(historia: Historia, personagemId: string): Historia {
  return { ...historia, elenco: historia.elenco.filter((id) => id !== personagemId) };
}

export async function mudarCopia(
  caminhos: Caminhos,
  historiaId: string,
  personagemId: string,
  mudanca: MudancaDePersonagem,
): Promise<Personagem> {
  if (mudanca.campos) conferirCampos(mudanca.campos);
  await lerCopia(caminhos, historiaId, personagemId);
  const pasta = await pastaOuErro(caminhos, historiaId);
  return atualizarJson(
    arquivoDaCopia(pasta, personagemId),
    Personagem,
    () => {
      throw new ErroPersonagemNaoEncontrado(personagemId);
    },
    (atual) => aplicarMudanca(atual, mudanca),
    opcoesDeLeitura(),
  );
}

/**
 * O personagem de uma tarefa de IA (`parametros.personagemId`): a cópia da história quando o
 * pedido leva `historiaId`, senão o da galeria. `undefined` se o pedido não fala de personagem.
 */
export async function personagemDaTarefa(
  caminhos: Caminhos,
  parametros: Record<string, unknown>,
  historiaId: string | undefined,
): Promise<Personagem | undefined> {
  const id = parametros.personagemId;
  if (typeof id !== 'string') return undefined;
  return historiaId ? lerCopia(caminhos, historiaId, id) : lerPersonagem(caminhos, id);
}

/** Os nomes que a galeria já usa, para a IA não repetir. */
export async function nomesDaGaleria(caminhos: Caminhos): Promise<string[]> {
  return (await listarPersonagens(caminhos))
    .map((personagem) => personagem.campos.nome?.valor?.trim() ?? '')
    .filter((nome) => nome !== '');
}
