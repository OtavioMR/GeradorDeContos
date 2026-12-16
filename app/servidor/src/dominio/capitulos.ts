import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import {
  CapituloInfo,
  PlanoDeCenas,
  type EdicaoDoPlano,
  type Provedor,
  type Tamanho,
  type VersaoInfo,
} from '@gc/compartilhado';
import { gravarJson, gravarTexto, lerJson, lerTextoOpcional } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import { contarPalavras } from '../ia/posprocessamento.ts';
import { ErroHistoriaNaoEncontrada, pastaDaHistoria } from './historias.ts';

/** Capítulos (03_dados.md, seção 5.3): `capitulos/NN.md`, `NN.json`, `NN.plano.json`, `NN.versoes/`. */

export const MARCA_DE_CENA = '* * *';

const nn = (numero: number) => String(numero).padStart(2, '0');

async function pastaDosCapitulos(caminhos: Caminhos, historiaId: string): Promise<string> {
  const pasta = await pastaDaHistoria(caminhos, historiaId);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(historiaId);
  return join(pasta, 'capitulos');
}

const arquivos = (pasta: string, numero: number) => ({
  texto: join(pasta, `${nn(numero)}.md`),
  info: join(pasta, `${nn(numero)}.json`),
  plano: join(pasta, `${nn(numero)}.plano.json`),
  versoes: join(pasta, `${nn(numero)}.versoes`),
});

/** "# Título\n\ncorpo" → o corpo. O título fica na primeira linha. */
export function separarTitulo(arquivo: string): { titulo: string; corpo: string } {
  const achado = /^#[ \t]+(.+?)[ \t]*\r?\n+/.exec(arquivo);
  if (!achado) return { titulo: '', corpo: arquivo.trim() };
  return { titulo: achado[1] ?? '', corpo: arquivo.slice(achado[0].length).trim() };
}

export function montarArquivo(titulo: string, corpo: string): string {
  const cabecalho = titulo.trim() ? `# ${titulo.trim()}\n\n` : '';
  return `${cabecalho}${corpo.trim()}\n`;
}

/** Quantas cenas tem um texto: as partes separadas por `* * *`. */
export function contarCenas(corpo: string): number {
  if (corpo.trim() === '') return 0;
  return corpo.split(/^\* \* \*$/m).filter((parte) => parte.trim() !== '').length;
}

export async function lerInfoDoCapitulo(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
): Promise<CapituloInfo | undefined> {
  const pasta = await pastaDosCapitulos(caminhos, historiaId);
  return lerJson(arquivos(pasta, numero).info, CapituloInfo);
}

export async function lerTextoDoCapitulo(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
): Promise<{ titulo: string; corpo: string } | undefined> {
  const pasta = await pastaDosCapitulos(caminhos, historiaId);
  const arquivo = await lerTextoOpcional(arquivos(pasta, numero).texto);
  return arquivo === undefined ? undefined : separarTitulo(arquivo);
}

export async function lerPlano(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
): Promise<PlanoDeCenas | undefined> {
  const pasta = await pastaDosCapitulos(caminhos, historiaId);
  return lerJson(arquivos(pasta, numero).plano, PlanoDeCenas);
}

export async function gravarPlano(
  caminhos: Caminhos,
  historiaId: string,
  plano: PlanoDeCenas,
): Promise<PlanoDeCenas> {
  const pasta = await pastaDosCapitulos(caminhos, historiaId);
  await fs.mkdir(pasta, { recursive: true });
  return gravarJson(arquivos(pasta, plano.capitulo).plano, PlanoDeCenas, plano);
}

/** Aplica as edições de texto das cenas. Editar tira a aprovação do que não foi mudado de propósito. */
export async function editarPlano(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  edicao: EdicaoDoPlano,
): Promise<PlanoDeCenas | undefined> {
  const atual = await lerPlano(caminhos, historiaId, numero);
  if (!atual) return undefined;
  const cenas = atual.cenas.map((cena) => {
    const mudanca = edicao.cenas.find((item) => item.numero === cena.numero);
    if (!mudanca) return cena;
    return {
      ...cena,
      ...(mudanca.objetivo !== undefined ? { objetivo: mudanca.objetivo } : {}),
      ...(mudanca.local !== undefined ? { local: mudanca.local } : {}),
      ...(mudanca.momento !== undefined ? { momento: mudanca.momento } : {}),
      ...(mudanca.avancoEmocional !== undefined
        ? { avancoEmocional: mudanca.avancoEmocional }
        : {}),
    };
  });
  return gravarPlano(caminhos, historiaId, { ...atual, cenas });
}

export async function listarCapitulos(
  caminhos: Caminhos,
  historiaId: string,
): Promise<CapituloInfo[]> {
  const pasta = await pastaDosCapitulos(caminhos, historiaId);
  const nomes = await fs.readdir(pasta).catch(() => [] as string[]);
  const infos: CapituloInfo[] = [];
  for (const nome of nomes) {
    const achado = /^(\d{2,})\.json$/.exec(nome);
    if (!achado) continue;
    const info = await lerJson(join(pasta, nome), CapituloInfo).catch(() => undefined);
    if (info) infos.push(info);
  }
  return infos.sort((a, b) => a.numero - b.numero);
}

export interface SalvarCapitulo {
  titulo: string;
  corpo: string;
  situacao: CapituloInfo['situacao'];
  /** O trabalho que escreveu. Um trabalho novo sobre um capítulo existente abre uma versão nova. */
  trabalho: string;
  motivo: VersaoInfo['motivo'];
  ia?: { provedor: Provedor; modelo: string };
  tamanho?: Tamanho;
  pedido?: string;
  instrucao?: string;
  /** Cenas já escritas (o texto pode ter uma cena pela metade). */
  cenas?: number;
}

/**
 * Grava o texto atual do capítulo. Enquanto o mesmo trabalho escreve, a versão é a mesma e só o
 * texto cresce; um trabalho novo sobre um capítulo que já tem texto manda o anterior para
 * `NN.versoes/vNNN.md` e abre a versão seguinte (03_dados.md, regras das versões).
 */
export async function salvarCapitulo(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  entrada: SalvarCapitulo,
): Promise<CapituloInfo> {
  const pasta = await pastaDosCapitulos(caminhos, historiaId);
  await fs.mkdir(pasta, { recursive: true });
  const lugar = arquivos(pasta, numero);
  const anterior = await lerJson(lugar.info, CapituloInfo);

  const palavras = contarPalavras(entrada.corpo);
  const versoes = [...(anterior?.versoes ?? [])];
  let versaoAtual = anterior?.versaoAtual ?? 1;
  const daqui = versoes.findIndex((versao) => versao.trabalho === entrada.trabalho);

  if (daqui >= 0) {
    const atual = versoes[daqui];
    if (atual) versoes[daqui] = { ...atual, palavras, ...(entrada.ia ? { ia: entrada.ia } : {}) };
    versaoAtual = atual?.numero ?? versaoAtual;
  } else {
    if (anterior) {
      const texto = await lerTextoOpcional(lugar.texto);
      if (texto !== undefined) {
        await fs.mkdir(lugar.versoes, { recursive: true });
        await gravarTexto(
          join(lugar.versoes, `v${String(anterior.versaoAtual).padStart(3, '0')}.md`),
          texto,
        );
      }
      versaoAtual = anterior.versaoAtual + 1;
    }
    versoes.push({
      numero: versaoAtual,
      criadaEm: new Date().toISOString(),
      motivo: entrada.motivo,
      ...(entrada.instrucao ? { instrucao: entrada.instrucao } : {}),
      ...(entrada.ia ? { ia: entrada.ia } : {}),
      palavras,
      trabalho: entrada.trabalho,
    });
  }

  const info: CapituloInfo = {
    formato: 1,
    numero,
    titulo: entrada.titulo.trim() || anterior?.titulo || '',
    situacao: entrada.situacao,
    palavras,
    caracteres: entrada.corpo.length,
    cenas: entrada.cenas ?? contarCenas(entrada.corpo),
    versaoAtual,
    versoes,
    ...(anterior?.avaliacao ? { avaliacao: anterior.avaliacao } : {}),
    ...((entrada.pedido ?? anterior?.ultimoPedido)
      ? { ultimoPedido: entrada.pedido ?? anterior?.ultimoPedido }
      : {}),
    ...((entrada.tamanho ?? anterior?.tamanho)
      ? { tamanho: entrada.tamanho ?? anterior?.tamanho }
      : {}),
  };

  await gravarTexto(lugar.texto, montarArquivo(info.titulo, entrada.corpo));
  return gravarJson(lugar.info, CapituloInfo, info);
}
