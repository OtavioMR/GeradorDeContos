import { createHash, randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import {
  RegraRapida,
  RegrasRapidas,
  REGRAS_INICIAIS,
  type MudancaDeRegra,
  type PedidoDeNovaRegra,
} from '@gc/compartilhado';
import { ErroDeDados } from '../armazem/erros.ts';
import { filaGlobal } from '../armazem/filaDeEscrita.ts';
import { gravarArquivo } from '../armazem/gravacaoSegura.ts';
import { atualizarJson, gravarJson, lerJson, lerTextoOpcional } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';

/** Meu gosto (03_dados.md, seção 4): o guia de preferências e as regras rápidas. */

/** Quem gravou com base num texto que já mudou (outra janela editou o guia). */
export class ErroDeConflitoDoGuia extends Error {
  constructor() {
    super('O guia mudou em outra janela.');
    this.name = 'ErroDeConflitoDoGuia';
  }
}

/** Identifica um texto: duas leituras do mesmo texto têm a mesma versão. */
export function versaoDoTexto(texto: string): string {
  return createHash('sha1').update(texto, 'utf8').digest('hex').slice(0, 16);
}

/** O guia de preferências inteiro (vai junto em toda escrita). Vazio se ainda não existe. */
export async function lerGuia(caminhos: Caminhos): Promise<string> {
  return (await lerTextoOpcional(caminhos.guia)) ?? '';
}

export async function lerGuiaComVersao(
  caminhos: Caminhos,
): Promise<{ texto: string; versao: string }> {
  const texto = await lerGuia(caminhos);
  return { texto, versao: versaoDoTexto(texto) };
}

/**
 * Grava o guia se ele ainda é o que a tela leu (`versaoBase`). A conferência e a gravação ficam
 * juntas na fila do arquivo, então duas janelas não se atropelam (02_arquitetura.md, seção 6).
 */
export async function gravarGuia(
  caminhos: Caminhos,
  texto: string,
  versaoBase: string,
): Promise<{ texto: string; versao: string }> {
  return filaGlobal.executar(caminhos.guia, async () => {
    const atual = await lerGuia(caminhos);
    if (versaoDoTexto(atual) !== versaoBase) throw new ErroDeConflitoDoGuia();
    await gravarArquivo(caminhos.guia, texto);
    return { texto, versao: versaoDoTexto(texto) };
  });
}

/** Copia o guia que veio com o app para a pasta de dados. Nunca sobrescreve um guia que já existe. */
export async function copiarGuiaInicial(
  caminhos: Caminhos,
  origem: string | undefined,
): Promise<boolean> {
  if (!origem) return false;
  const inicial = await lerTextoOpcional(origem);
  if (inicial === undefined) return false;
  return filaGlobal.executar(caminhos.guia, async () => {
    if ((await lerTextoOpcional(caminhos.guia)) !== undefined) return false;
    await gravarArquivo(caminhos.guia, inicial);
    return true;
  });
}

/** Tamanho do guia inicial (em caracteres), ou `undefined` se o app não o trouxe. */
export async function tamanhoDoGuiaInicial(
  origem: string | undefined,
): Promise<number | undefined> {
  if (!origem) return undefined;
  return (await lerTextoOpcional(origem))?.length;
}

/** As regras rápidas (todas; o montador só usa as ativas). */
export async function lerRegras(caminhos: Caminhos): Promise<RegraRapida[]> {
  return (await lerJson(caminhos.regras, RegrasRapidas))?.regras ?? [];
}

const regrasVazias = (): RegrasRapidas => ({ formato: 1, regras: [] });

function novoIdDeRegra(): string {
  return randomBytes(6).toString('hex').slice(0, 8);
}

const agora = () => new Date().toISOString();

/** Grava as regras sugeridas, só se o arquivo de regras ainda não existe (nunca refaz o que apaguei). */
export async function semearRegrasIniciais(caminhos: Caminhos): Promise<boolean> {
  if ((await lerTextoOpcional(caminhos.regras)) !== undefined) return false;
  const criadaEm = agora();
  await gravarJson(caminhos.regras, RegrasRapidas, {
    formato: 1,
    regras: REGRAS_INICIAIS.map((regra) => ({
      id: novoIdDeRegra(),
      texto: regra.texto,
      tipo: regra.tipo,
      ativa: true,
      origem: 'sugestao-inicial' as const,
      criadaEm,
    })),
  });
  return true;
}

export async function criarRegra(
  caminhos: Caminhos,
  pedido: PedidoDeNovaRegra,
): Promise<RegraRapida> {
  const regra: RegraRapida = {
    id: novoIdDeRegra(),
    texto: pedido.texto,
    tipo: pedido.tipo,
    ativa: true,
    origem: pedido.historiaDeOrigem ? 'aprendida' : 'eu',
    criadaEm: agora(),
    ...(pedido.historiaDeOrigem ? { historiaDeOrigem: pedido.historiaDeOrigem } : {}),
  };
  await atualizarJson(caminhos.regras, RegrasRapidas, regrasVazias, (atual) => ({
    ...atual,
    regras: [...atual.regras, regra],
  }));
  return regra;
}

/** Muda texto, tipo ou se está ativa. Devolve `undefined` se a regra não existe. */
export async function mudarRegra(
  caminhos: Caminhos,
  id: string,
  mudanca: MudancaDeRegra,
): Promise<RegraRapida | undefined> {
  let nova: RegraRapida | undefined;
  await atualizarJson(caminhos.regras, RegrasRapidas, regrasVazias, (atual) => ({
    ...atual,
    regras: atual.regras.map((regra) => {
      if (regra.id !== id) return regra;
      nova = { ...regra, ...mudanca };
      return nova;
    }),
  }));
  return nova;
}

/**
 * Tira a regra da lista e guarda uma cópia em `lixeira/regras/`, para o **Desfazer**. Nada se
 * apaga de verdade (CLAUDE.md). Devolve `false` se a regra não existe.
 */
export async function removerRegra(caminhos: Caminhos, id: string): Promise<boolean> {
  let removida: RegraRapida | undefined;
  await atualizarJson(caminhos.regras, RegrasRapidas, regrasVazias, (atual) => {
    removida = atual.regras.find((regra) => regra.id === id);
    return { ...atual, regras: atual.regras.filter((regra) => regra.id !== id) };
  });
  if (!removida) return false;
  const pasta = join(caminhos.lixeira, 'regras');
  await fs.mkdir(pasta, { recursive: true });
  await gravarJson(join(pasta, `${id}.json`), RegraRapida, removida);
  return true;
}

/** Desfaz a remoção: a regra volta para a lista. Devolve `undefined` se não está na lixeira. */
export async function restaurarRegra(
  caminhos: Caminhos,
  id: string,
): Promise<RegraRapida | undefined> {
  const arquivo = join(caminhos.lixeira, 'regras', `${id}.json`);
  const regra = await lerJson(arquivo, RegraRapida).catch((erro: unknown) => {
    if (erro instanceof ErroDeDados) return undefined;
    throw erro;
  });
  if (!regra) return undefined;
  await atualizarJson(caminhos.regras, RegrasRapidas, regrasVazias, (atual) => ({
    ...atual,
    regras: atual.regras.some((existente) => existente.id === id)
      ? atual.regras
      : [...atual.regras, regra],
  }));
  await fs.rm(arquivo, { force: true });
  return regra;
}
