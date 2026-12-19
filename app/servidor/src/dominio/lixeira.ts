import { promises as fs } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import {
  Historia,
  OrigemNaLixeira,
  RegraRapida,
  nomeDoPersonagem,
  type ItemDaLixeira,
} from '@gc/compartilhado';
import { gravarJson, lerJson } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import { restaurarRegra } from './gosto.ts';
import {
  ErroHistoriaNaoEncontrada,
  atualizarHistoria,
  lerHistoria,
  pastaDaHistoria,
} from './historias.ts';
import {
  adicionarAoElenco,
  arquivoDaCopia,
  arquivoDoPersonagem,
  lerCopia,
  lerPersonagem,
  tirarDoElencoNaHistoria,
} from './personagens.ts';

/**
 * Lixeira (03_dados.md, seção 10): `lixeira/<quando>--<pasta>/` com o item em `item/` e um
 * `origem.json`. As regras apagadas ficam em `lixeira/regras/<id>.json`.
 */

const PREFIXO_DE_REGRA = 'regra-';
const ID_NA_LIXEIRA = /^[\dT-]+--[a-z0-9-]+--[a-z0-9]{8}$/;
const ID_DE_REGRA = /^[a-z0-9]{8}$/;

const quando = (agora: Date) => agora.toISOString().slice(0, 19).replaceAll(':', '');

export async function moverHistoriaParaALixeira(
  caminhos: Caminhos,
  id: string,
  agora = new Date(),
): Promise<string> {
  const pasta = await pastaDaHistoria(caminhos, id);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(id);
  const historia = await lerJson(join(pasta, 'historia.json'), Historia).catch(() => undefined);
  const nome = basename(pasta);
  const idNaLixeira = `${quando(agora)}--${nome}`;
  const destino = join(caminhos.lixeira, idNaLixeira);
  await fs.mkdir(destino, { recursive: true });
  await gravarJson(join(destino, 'origem.json'), OrigemNaLixeira, {
    tipo: 'historia',
    pasta: nome,
    titulo: historia?.titulo ?? '',
    excluidaEm: agora.toISOString(),
  });
  await fs.rename(pasta, join(destino, 'item'));
  return idNaLixeira;
}

const SEM_NOME = 'Sem nome';

/** O personagem da galeria vai para `lixeira/<quando>--personagem--<id>/item.json`. */
export async function moverPersonagemParaALixeira(
  caminhos: Caminhos,
  id: string,
  agora = new Date(),
): Promise<string> {
  const personagem = await lerPersonagem(caminhos, id);
  const idNaLixeira = `${quando(agora)}--personagem--${id}`;
  const destino = join(caminhos.lixeira, idNaLixeira);
  await fs.mkdir(destino, { recursive: true });
  await gravarJson(join(destino, 'origem.json'), OrigemNaLixeira, {
    tipo: 'personagem',
    personagemId: id,
    titulo: nomeDoPersonagem(personagem) || SEM_NOME,
    excluidaEm: agora.toISOString(),
  });
  await fs.rename(arquivoDoPersonagem(caminhos, id), join(destino, 'item.json'));
  return idNaLixeira;
}

/** Tira a cópia da história: o arquivo vai para a lixeira e o id sai de `historia.elenco`. */
export async function moverCopiaParaALixeira(
  caminhos: Caminhos,
  historiaId: string,
  personagemId: string,
  agora = new Date(),
): Promise<string> {
  const copia = await lerCopia(caminhos, historiaId, personagemId);
  const historia = await lerHistoria(caminhos, historiaId);
  const pasta = await pastaDaHistoria(caminhos, historiaId);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(historiaId);
  const idNaLixeira = `${quando(agora)}--elenco-${personagemId}--${historiaId}`;
  const destino = join(caminhos.lixeira, idNaLixeira);
  await fs.mkdir(destino, { recursive: true });
  const nome = nomeDoPersonagem(copia) || SEM_NOME;
  await gravarJson(join(destino, 'origem.json'), OrigemNaLixeira, {
    tipo: 'personagem',
    personagemId,
    historiaId,
    titulo: `${nome} (de ${historia.titulo.trim() || 'Conto sem título'})`,
    excluidaEm: agora.toISOString(),
  });
  await fs.rename(arquivoDaCopia(pasta, personagemId), join(destino, 'item.json'));
  await atualizarHistoria(caminhos, historiaId, (atual) =>
    tirarDoElencoNaHistoria(atual, personagemId),
  );
  return idNaLixeira;
}

export async function listarLixeira(caminhos: Caminhos): Promise<ItemDaLixeira[]> {
  const itens: ItemDaLixeira[] = [];
  for (const nome of await fs.readdir(caminhos.lixeira).catch(() => [])) {
    if (!ID_NA_LIXEIRA.test(nome)) continue;
    const origem = await lerJson(
      join(caminhos.lixeira, nome, 'origem.json'),
      OrigemNaLixeira,
    ).catch(() => undefined);
    if (!origem) continue;
    itens.push({
      id: nome,
      tipo: origem.tipo,
      titulo: origem.titulo,
      excluidaEm: origem.excluidaEm,
    });
  }
  const regras = join(caminhos.lixeira, 'regras');
  for (const nome of await fs.readdir(regras).catch(() => [])) {
    const arquivo = join(regras, nome);
    const regra = await lerJson(arquivo, RegraRapida).catch(() => undefined);
    if (!regra) continue;
    const { mtime } = await fs.stat(arquivo);
    itens.push({
      id: `${PREFIXO_DE_REGRA}${regra.id}`,
      tipo: 'regra',
      titulo: regra.texto,
      excluidaEm: mtime.toISOString(),
    });
  }
  return itens.sort((a, b) => b.excluidaEm.localeCompare(a.excluidaEm));
}

/** Devolve o item para o lugar. `false` se ele não está na lixeira. */
export async function restaurarDaLixeira(caminhos: Caminhos, id: string): Promise<boolean> {
  if (id.startsWith(PREFIXO_DE_REGRA)) {
    const regra = id.slice(PREFIXO_DE_REGRA.length);
    return ID_DE_REGRA.test(regra) && (await restaurarRegra(caminhos, regra)) !== undefined;
  }
  if (!ID_NA_LIXEIRA.test(id)) return false;
  const pasta = join(caminhos.lixeira, id);
  const origem = await lerJson(join(pasta, 'origem.json'), OrigemNaLixeira).catch(() => undefined);
  if (!origem) return false;
  if (origem.tipo === 'personagem') return restaurarPersonagem(caminhos, pasta, origem);
  await fs.rename(join(pasta, 'item'), join(caminhos.historias, basename(origem.pasta)));
  await fs.rm(pasta, { recursive: true, force: true });
  return true;
}

const existe = (caminho: string) =>
  fs.stat(caminho).then(
    () => true,
    () => false,
  );

/**
 * Personagem da galeria: volta para `personagens/`. Cópia: volta para o `elenco/` da história e o
 * id volta para `historia.elenco`. Se a história não existe mais (ou já tem outra cópia, ou a
 * galeria já tem outro arquivo com o mesmo id), nada é feito e o item continua na lixeira.
 */
async function restaurarPersonagem(
  caminhos: Caminhos,
  pastaNaLixeira: string,
  origem: Extract<OrigemNaLixeira, { tipo: 'personagem' }>,
): Promise<boolean> {
  const item = join(pastaNaLixeira, 'item.json');
  if (!(await existe(item))) return false;
  if (origem.historiaId === undefined) {
    const destino = arquivoDoPersonagem(caminhos, origem.personagemId);
    if (await existe(destino)) return false;
    await fs.mkdir(caminhos.personagens, { recursive: true });
    await fs.rename(item, destino);
  } else {
    const pasta = await pastaDaHistoria(caminhos, origem.historiaId);
    if (!pasta) return false;
    const destino = arquivoDaCopia(pasta, origem.personagemId);
    if (await existe(destino)) return false;
    await fs.mkdir(dirname(destino), { recursive: true });
    await fs.rename(item, destino);
    await atualizarHistoria(caminhos, origem.historiaId, (atual) =>
      adicionarAoElenco(atual, origem.personagemId),
    );
  }
  await fs.rm(pastaNaLixeira, { recursive: true, force: true });
  return true;
}

/** A única exclusão definitiva do app. A interface pede confirmação antes. */
export async function esvaziarLixeira(caminhos: Caminhos): Promise<void> {
  for (const nome of await fs.readdir(caminhos.lixeira).catch(() => [])) {
    await fs.rm(join(caminhos.lixeira, nome), { recursive: true, force: true });
  }
}
