import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import type { CopiaDeSeguranca } from '@gc/compartilhado';
import { gravarArquivo } from '../armazem/gravacaoSegura.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import { montarZip, type EntradaDoZip } from './zip.ts';

/** Cópias de segurança (03_dados.md, seção 10): `backups/AAAA-MM-DD.zip`. */

const NOME_DE_COPIA = /^\d{4}-\d{2}-\d{2}\.zip$/;
const UM_DIA_EM_MS = 24 * 3600_000;
const FICAM_DE_FORA = new Set(['backups', 'registros', '.ia', '.trava']);

const nomeDoDia = (agora: Date) =>
  `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}.zip`;

/** Da mais recente para a mais antiga. */
export async function listarCopias(caminhos: Caminhos): Promise<CopiaDeSeguranca[]> {
  const copias: CopiaDeSeguranca[] = [];
  for (const nome of await fs.readdir(caminhos.backups).catch(() => [])) {
    if (!NOME_DE_COPIA.test(nome)) continue;
    const info = await fs.stat(join(caminhos.backups, nome));
    copias.push({ nome, tamanho: info.size, criadaEm: info.mtime.toISOString() });
  }
  return copias.sort((a, b) => b.nome.localeCompare(a.nome));
}

async function trabalhoTerminado(pasta: string): Promise<boolean> {
  try {
    const trabalho = JSON.parse(await fs.readFile(join(pasta, 'trabalho.json'), 'utf8')) as {
      estado?: string;
    };
    return trabalho.estado === 'concluido';
  } catch {
    return false;
  }
}

async function juntar(pasta: string, prefixo: string, entradas: EntradaDoZip[]): Promise<void> {
  for (const item of await fs.readdir(pasta, { withFileTypes: true }).catch(() => [])) {
    if (prefixo === '' && FICAM_DE_FORA.has(item.name)) continue;
    if (item.name.endsWith('.tmp')) continue;
    const caminho = join(pasta, item.name);
    if (item.isDirectory()) {
      if (prefixo === 'trabalhos/' && (await trabalhoTerminado(caminho))) continue;
      await juntar(caminho, `${prefixo}${item.name}/`, entradas);
    } else if (item.isFile()) {
      // Um arquivo pode sumir entre a listagem e a leitura (o app segue funcionando).
      const conteudo = await fs.readFile(caminho).catch(() => undefined);
      if (!conteudo) continue;
      const { mtime } = await fs.stat(caminho).catch(() => ({ mtime: new Date() }));
      entradas.push({ nome: `${prefixo}${item.name}`, conteudo, modificadoEm: mtime });
    }
  }
}

/** Faz a cópia de hoje (refaz se já existe) e guarda só as `manter` mais recentes. */
export async function fazerCopia(
  caminhos: Caminhos,
  manter: number,
  agora = new Date(),
): Promise<string> {
  const entradas: EntradaDoZip[] = [];
  await juntar(caminhos.raiz, '', entradas);
  const nome = nomeDoDia(agora);
  await gravarArquivo(join(caminhos.backups, nome), montarZip(entradas));
  for (const antiga of (await listarCopias(caminhos)).slice(manter)) {
    await fs.rm(join(caminhos.backups, antiga.nome), { force: true });
  }
  return nome;
}

/** A cópia automática: uma por dia, ao abrir o app. Pasta sem nada meu ainda não é copiada. */
export async function copiaDiaria(
  caminhos: Caminhos,
  manter: number,
  agora = new Date(),
): Promise<string | undefined> {
  const [ultima] = await listarCopias(caminhos);
  if (ultima && agora.getTime() - Date.parse(ultima.criadaEm) < UM_DIA_EM_MS) return undefined;
  const temConfig = await fs.stat(caminhos.config).then(
    () => true,
    () => false,
  );
  const historias = await fs.readdir(caminhos.historias).catch(() => []);
  if (!temConfig && historias.length === 0) return undefined;
  return fazerCopia(caminhos, manter, agora);
}
