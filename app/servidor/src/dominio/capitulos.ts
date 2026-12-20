import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import {
  CapituloInfo,
  PlanoDeCenas,
  type AvisoDeRevisao,
  type AvisoDeRevisaoComStatus,
  type EdicaoDoPlano,
  type Historia,
  type Provedor,
  type RevisaoDaIA,
  type RevisaoDoCapitulo,
  type Tamanho,
  type VersaoInfo,
} from '@gc/compartilhado';
import { contarOcorrenciasExatas, substituirTrechosUnicos } from '../analise/raioX.ts';
import { gravarJson, gravarTexto, lerJson, lerTextoOpcional } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import { contarPalavras } from '../ia/posprocessamento.ts';
import { ErroHistoriaNaoEncontrada, atualizarHistoria, pastaDaHistoria } from './historias.ts';

/** Capítulos (03_dados.md, seção 5.3): `capitulos/NN.md`, `NN.json`, `NN.plano.json`, `NN.versoes/`. */

export const MARCA_DE_CENA = '* * *';

const nn = (numero: number) => String(numero).padStart(2, '0');

async function pastaDosCapitulos(caminhos: Caminhos, historiaId: string): Promise<string> {
  const pasta = await pastaDaHistoria(caminhos, historiaId);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(historiaId);
  return join(pasta, 'capitulos');
}

const arquivoDaVersao = (pastaDeVersoes: string, versao: number) =>
  join(pastaDeVersoes, `v${String(versao).padStart(3, '0')}.md`);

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
  /** Mantém ou substitui o registro de revisão (por padrão, um trabalho novo limpa a revisão antiga). */
  revisao?: RevisaoDoCapitulo;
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
        await gravarTexto(arquivoDaVersao(lugar.versoes, anterior.versaoAtual), texto);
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
    ...((entrada.revisao ?? (daqui >= 0 ? anterior?.revisao : undefined))
      ? { revisao: entrada.revisao ?? anterior?.revisao }
      : {}),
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

/** Divide um texto nas cenas (as partes separadas por `* * *`). */
export function separarCenas(corpo: string): string[] {
  return corpo
    .split(/^\* \* \*$/m)
    .map((parte) => parte.trim())
    .filter((parte) => parte !== '');
}

const MINUTOS_SEM_EDITAR = 30;

/**
 * Edição à mão: grava direto no texto atual. Antes da primeira edição depois de uma ação da IA (ou
 * de 30 minutos sem editar), o texto como estava vira uma versão de segurança (03_dados.md, 5.3).
 */
export async function editarTexto(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  corpo: string,
  agora: Date = new Date(),
): Promise<CapituloInfo | undefined> {
  const lugar = arquivos(await pastaDosCapitulos(caminhos, historiaId), numero);
  const info = await lerJson(lugar.info, CapituloInfo);
  const arquivo = await lerTextoOpcional(lugar.texto);
  if (!info || arquivo === undefined) return undefined;
  if (separarTitulo(arquivo).corpo === corpo.trim()) return info;

  const versoes = [...info.versoes];
  const atual = versoes.find((versao) => versao.numero === info.versaoAtual);
  const palavras = contarPalavras(corpo);
  const quando = agora.toISOString();
  const recente =
    atual?.motivo === 'editado' &&
    agora.getTime() - Date.parse(atual.editadaEm ?? atual.criadaEm) < MINUTOS_SEM_EDITAR * 60_000;

  let versaoAtual = info.versaoAtual;
  if (recente) {
    versoes[versoes.indexOf(atual)] = { ...atual, palavras, editadaEm: quando };
  } else {
    await fs.mkdir(lugar.versoes, { recursive: true });
    await gravarTexto(arquivoDaVersao(lugar.versoes, info.versaoAtual), arquivo);
    versaoAtual = info.versaoAtual + 1;
    versoes.push({
      numero: versaoAtual,
      criadaEm: quando,
      editadaEm: quando,
      motivo: 'editado',
      palavras,
    });
  }

  await gravarTexto(lugar.texto, montarArquivo(info.titulo, corpo));
  return gravarJson(lugar.info, CapituloInfo, {
    ...info,
    palavras,
    caracteres: corpo.trim().length,
    cenas: contarCenas(corpo),
    versaoAtual,
    versoes,
  });
}

/** O texto de uma versão (a atual é o próprio arquivo do capítulo). */
export async function lerVersao(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  versao: number,
): Promise<{ titulo: string; corpo: string } | undefined> {
  const lugar = arquivos(await pastaDosCapitulos(caminhos, historiaId), numero);
  const info = await lerJson(lugar.info, CapituloInfo);
  if (!info?.versoes.some((item) => item.numero === versao)) return undefined;
  const arquivo = await lerTextoOpcional(
    versao === info.versaoAtual ? lugar.texto : arquivoDaVersao(lugar.versoes, versao),
  );
  return arquivo === undefined ? undefined : separarTitulo(arquivo);
}

/** Grava (ou tira, com `nota: null`) a minha avaliação do capítulo. */
export async function avaliarCapitulo(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  nota: 'gostei' | 'nao_gostei' | null,
  comentario?: string,
): Promise<CapituloInfo | undefined> {
  const lugar = arquivos(await pastaDosCapitulos(caminhos, historiaId), numero);
  const info = await lerJson(lugar.info, CapituloInfo);
  if (!info) return undefined;
  const nova: CapituloInfo = { ...info };
  delete nova.avaliacao;
  if (nota) {
    nova.avaliacao = { nota, ...(comentario ? { comentario } : {}), em: new Date().toISOString() };
  }
  return gravarJson(lugar.info, CapituloInfo, nova);
}

function novoIdDeAviso(): string {
  return randomBytes(6).toString('hex').slice(0, 8);
}

function assinaturaDoAviso(aviso: Pick<AvisoDeRevisao, 'tipo' | 'trecho' | 'problema'>): string {
  const norm = (texto: string) => texto.replace(/\s+/g, ' ').trim().toLowerCase();
  return `${aviso.tipo}|${norm(aviso.trecho)}|${norm(aviso.problema)}`;
}

/** Enriquecimento dos avisos da revisão com a contagem exata no texto atual. */
export function enriquecerAvisosDeRevisao(
  revisao: RevisaoDoCapitulo | undefined,
  corpo: string,
): AvisoDeRevisaoComStatus[] {
  if (!revisao) return [];
  return revisao.avisos.map((aviso) => {
    const ocorrencias = contarOcorrenciasExatas(corpo, aviso.trecho);
    return {
      ...aviso,
      ocorrencias,
      aplicavel: aviso.estado === 'aberto' && ocorrencias === 1,
    };
  });
}

/**
 * Grava a revisão da IA no capítulo, mantendo como "ignorado" qualquer aviso que o leitor já
 * havia ignorado com a mesma assinatura (04_ia.md, seção 12.4).
 */
export async function gravarRevisaoDaIA(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  saida: RevisaoDaIA,
  em: string = new Date().toISOString(),
): Promise<CapituloInfo | undefined> {
  const lugar = arquivos(await pastaDosCapitulos(caminhos, historiaId), numero);
  const info = await lerJson(lugar.info, CapituloInfo);
  if (!info) return undefined;

  const ignorados = new Set(
    (info.revisao?.avisos ?? [])
      .filter((aviso) => aviso.estado === 'ignorado')
      .map(assinaturaDoAviso),
  );

  const avisos: AvisoDeRevisao[] = saida.avisos.map((item) => ({
    id: novoIdDeAviso(),
    tipo: item.tipo,
    gravidade: item.gravidade,
    trecho: item.trecho,
    problema: item.problema,
    sugestao: item.sugestao,
    referencia: item.referencia,
    estado: ignorados.has(assinaturaDoAviso(item)) ? 'ignorado' : 'aberto',
  }));

  const revisao: RevisaoDoCapitulo = {
    em,
    versao: info.versaoAtual,
    avisos,
  };
  return gravarJson(lugar.info, CapituloInfo, { ...info, revisao });
}

/** Marca um aviso da revisão como ignorado para que ele não volte. */
export async function ignorarAvisoDeRevisao(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  avisoId: string,
): Promise<CapituloInfo | undefined> {
  const lugar = arquivos(await pastaDosCapitulos(caminhos, historiaId), numero);
  const info = await lerJson(lugar.info, CapituloInfo);
  if (!info?.revisao) return undefined;
  let achou = false;
  const avisos = info.revisao.avisos.map((aviso) => {
    if (aviso.id !== avisoId) return aviso;
    achou = true;
    return { ...aviso, estado: 'ignorado' as const };
  });
  if (!achou) return undefined;
  return gravarJson(lugar.info, CapituloInfo, {
    ...info,
    revisao: { ...info.revisao, avisos },
  });
}

/**
 * Aplica 1 ou vários avisos abertos da revisão cuja citação apareça exatamente uma vez no texto,
 * gerando uma única versão nova com motivo `revisao_aplicada` (04_ia.md, seção 12.4).
 */
export async function aplicarAvisosDeRevisao(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  avisoIds: readonly string[],
  trabalhoId: string,
): Promise<
  | {
      capitulo: CapituloInfo;
      revisaoAvisos: AvisoDeRevisaoComStatus[];
      aplicados: number;
      ignoradosPorTrecho: string[];
      versaoCriada: number | null;
    }
  | undefined
> {
  const lugar = arquivos(await pastaDosCapitulos(caminhos, historiaId), numero);
  const info = await lerJson(lugar.info, CapituloInfo);
  const arquivo = await lerTextoOpcional(lugar.texto);
  if (!info?.revisao || arquivo === undefined) return undefined;

  const { titulo, corpo } = separarTitulo(arquivo);
  const pedidos = new Set(avisoIds);
  const selecionados = info.revisao.avisos.filter(
    (aviso) => pedidos.has(aviso.id) && aviso.estado === 'aberto',
  );
  if (selecionados.length === 0) {
    return {
      capitulo: info,
      revisaoAvisos: enriquecerAvisosDeRevisao(info.revisao, corpo),
      aplicados: 0,
      ignoradosPorTrecho: [...avisoIds],
      versaoCriada: null,
    };
  }

  const resultado = substituirTrechosUnicos(
    corpo,
    selecionados.map((aviso) => ({ id: aviso.id, trecho: aviso.trecho, sugestao: aviso.sugestao })),
  );
  if (resultado.aplicados.length === 0) {
    return {
      capitulo: info,
      revisaoAvisos: enriquecerAvisosDeRevisao(info.revisao, corpo),
      aplicados: 0,
      ignoradosPorTrecho: resultado.ignorados,
      versaoCriada: null,
    };
  }

  const aplicadosSet = new Set(resultado.aplicados);
  const novosAvisos = info.revisao.avisos.map((aviso) =>
    aplicadosSet.has(aviso.id) ? { ...aviso, estado: 'aplicado' as const } : aviso,
  );
  const novaRevisao: RevisaoDoCapitulo = {
    ...info.revisao,
    avisos: novosAvisos,
  };
  const instrucao =
    resultado.aplicados.length === 1
      ? '1 sugestão aplicada'
      : `${resultado.aplicados.length} sugestões aplicadas`;

  const atualizado = await salvarCapitulo(caminhos, historiaId, numero, {
    titulo,
    corpo: resultado.texto,
    situacao: info.situacao,
    trabalho: trabalhoId,
    motivo: 'revisao_aplicada',
    instrucao,
    ...(info.tamanho ? { tamanho: info.tamanho } : {}),
    ...(info.ultimoPedido ? { pedido: info.ultimoPedido } : {}),
    revisao: { ...novaRevisao, versao: info.versaoAtual + 1 },
  });

  return {
    capitulo: atualizado,
    revisaoAvisos: enriquecerAvisosDeRevisao(atualizado.revisao, resultado.texto),
    aplicados: resultado.aplicados.length,
    ignoradosPorTrecho: resultado.ignorados,
    versaoCriada: atualizado.versaoAtual,
  };
}

/**
 * Recalcula `progresso.capitulosEscritos`, `progresso.palavras` e `situacao` a partir de todos os
 * capítulos gravados no disco.
 */
export async function recalcularProgressoDaHistoria(
  caminhos: Caminhos,
  historiaId: string,
  opcoes?: { tituloFallback?: string | undefined },
): Promise<Historia> {
  const capitulos = await listarCapitulos(caminhos, historiaId);
  const palavras = capitulos.reduce((soma, item) => soma + item.palavras, 0);
  const capitulosEscritos = capitulos.filter((item) => item.situacao === 'pronto').length;
  return atualizarHistoria(caminhos, historiaId, (atual) => {
    const totalPlanejado =
      atual.tipo === 'serie' && atual.serie ? atual.serie.capitulosPlanejados : 1;
    const tituloFallback = opcoes?.tituloFallback?.trim();
    return {
      ...atual,
      ...(atual.titulo.trim() === '' && tituloFallback ? { titulo: tituloFallback } : {}),
      situacao:
        capitulosEscritos >= totalPlanejado && totalPlanejado > 0 ? 'concluida' : 'escrevendo',
      progresso: { capitulosEscritos, palavras },
    };
  });
}
