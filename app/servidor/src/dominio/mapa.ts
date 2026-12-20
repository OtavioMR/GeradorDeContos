import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import {
  MAX_CAPITULOS_DA_SERIE,
  MIN_CAPITULOS_DA_SERIE,
  MapaDeCapitulos,
  capituloProtegido,
  planoDaMudancaDeTotal,
  type Acontecimento,
  type CapituloPlanejado,
  type CapituloPlanejadoDaIA,
  type Historia,
  type MudancaDeCapituloDoMapa,
  type ResumoDeVersaoDoMapa,
  type Tamanho,
} from '@gc/compartilhado';
import { gravarJson, lerJson } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import { agoraIso } from '../ia/provedor.ts';
import { listarCapitulos } from './capitulos.ts';
import {
  ErroHistoriaNaoEncontrada,
  atualizarHistoria,
  lerHistoria,
  pastaDaHistoria,
} from './historias.ts';

/**
 * Mapa de capítulos da série (03_dados.md, seção 6.2):
 * `mapa.json` e `mapa.versoes/vNNN.json`.
 */

const TRINTA_MINUTOS_MS = 30 * 60 * 1000;

export class ErroDoMapa extends Error {
  constructor(
    public readonly codigo:
      | 'NAO_ENCONTRADO'
      | 'CAPITULO_NAO_ENCONTRADO'
      | 'CONFLITO'
      | 'ESTADO_INVALIDO'
      | 'PEDIDO_INVALIDO',
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroDoMapa';
  }
}

const caminhosDoMapa = (pasta: string) => ({
  json: join(pasta, 'mapa.json'),
  versoes: join(pasta, 'mapa.versoes'),
});

const arquivoDaVersao = (pastaDeVersoes: string, versao: number) =>
  join(pastaDeVersoes, `v${String(versao).padStart(3, '0')}.json`);

async function pastaDa(caminhos: Caminhos, historiaId: string): Promise<string> {
  const pasta = await pastaDaHistoria(caminhos, historiaId);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(historiaId);
  return pasta;
}

const exigirSerie = (historia: Historia) => {
  if (historia.tipo !== 'serie' || !historia.serie) {
    throw new ErroDoMapa('ESTADO_INVALIDO', 'O mapa de capítulos só existe em séries.');
  }
};

const resumoDa = (mapa: MapaDeCapitulos): ResumoDeVersaoDoMapa => ({
  versao: mapa.versao,
  ...(mapa.geradaEm ? { geradaEm: mapa.geradaEm } : {}),
  ...(mapa.alteradaEm ? { alteradaEm: mapa.alteradaEm } : {}),
  ...(mapa.motivo ? { motivo: mapa.motivo } : {}),
  capitulos: mapa.capitulos.length,
});

function renumerar(capitulos: CapituloPlanejado[]): CapituloPlanejado[] {
  return capitulos.map((cap, indice) => ({ ...cap, numero: indice + 1 }));
}

function deveIncrementarNaEdicao(atual: MapaDeCapitulos, agoraMs: number): boolean {
  if (atual.motivo !== 'editado') return true;
  const ultima = Date.parse(atual.alteradaEm ?? atual.geradaEm ?? '');
  if (Number.isNaN(ultima)) return true;
  return agoraMs - ultima > TRINTA_MINUTOS_MS;
}

/**
 * Mantém `historia.serie` (`capitulosPlanejados`, `tamanhoPorCapitulo`) e os acontecimentos com
 * `momento: { capitulo: n }` sincronizados com o mapa atual. Acontecimentos com momento relativo
 * (`comeco`, `meio`, `fim`) preservam o rótulo original na história e ficam vinculados no mapa.
 */
async function sincronizarHistoriaComMapa(
  caminhos: Caminhos,
  historiaId: string,
  mapa: MapaDeCapitulos,
): Promise<void> {
  const capituloPorAcontecimento = new Map<string, number>();
  const tamanhoPorCapitulo: Record<string, Tamanho> = {};
  for (const cap of mapa.capitulos) {
    if (cap.tamanho) tamanhoPorCapitulo[String(cap.numero)] = cap.tamanho;
    for (const acId of cap.acontecimentos) capituloPorAcontecimento.set(acId, cap.numero);
  }
  const temExcecoes = Object.keys(tamanhoPorCapitulo).length > 0;

  await atualizarHistoria(caminhos, historiaId, (h) => {
    if (h.tipo !== 'serie' || !h.serie) return h;
    const acontecimentos = h.acontecimentos.map((ac) => {
      const novoNumero = capituloPorAcontecimento.get(ac.id);
      if (novoNumero !== undefined && typeof ac.momento === 'object') {
        return { ...ac, momento: { capitulo: novoNumero } };
      }
      return ac;
    });
    const escritos = h.progresso.capitulosEscritos;
    const situacao =
      h.situacao === 'concluida' && escritos < mapa.capitulos.length
        ? 'escrevendo'
        : h.situacao === 'escrevendo' && escritos >= mapa.capitulos.length
          ? 'concluida'
          : h.situacao;
    return {
      ...h,
      situacao,
      serie: {
        capitulosPlanejados: mapa.capitulos.length,
        ...(temExcecoes ? { tamanhoPorCapitulo } : {}),
      },
      acontecimentos,
    };
  });
}

async function persistir(
  caminhos: Caminhos,
  pasta: string,
  historiaId: string,
  mapa: MapaDeCapitulos,
  sincronizarHistoria: boolean,
): Promise<MapaDeCapitulos> {
  const arqs = caminhosDoMapa(pasta);
  await fs.mkdir(arqs.versoes, { recursive: true });
  await gravarJson(arqs.json, MapaDeCapitulos, mapa);
  await gravarJson(arquivoDaVersao(arqs.versoes, mapa.versao), MapaDeCapitulos, mapa);
  if (sincronizarHistoria) await sincronizarHistoriaComMapa(caminhos, historiaId, mapa);
  return mapa;
}

/**
 * Reconcilia os ids de acontecimentos devolvidos pela IA com os acontecimentos reais da história:
 * - descarta ids inválidos e evita duplicatas entre capítulos;
 * - garante que acontecimentos com capítulo fixo (`{ capitulo: k }`) fiquem naquele capítulo;
 * - aloca qualquer acontecimento restante (`comeco`, `meio`, `fim`) na posição correspondente.
 *
 * Os capítulos `intocaveis` (já escritos ou travados) guardam os acontecimentos que tinham: nada
 * entra nem sai deles.
 */
export function reconciliarAcontecimentosDoMapa(
  acontecimentos: readonly Acontecimento[],
  capitulos: CapituloPlanejado[],
  intocaveis: ReadonlySet<number> = new Set(),
): CapituloPlanejado[] {
  const total = capitulos.length;
  if (total === 0) return capitulos;

  const visiveis = acontecimentos.filter((ac) => ac.oculto !== true && ac.descricao.trim() !== '');
  const porId = new Map(visiveis.map((ac) => [ac.id, ac]));
  const resultado = capitulos.map((cap) => ({
    ...cap,
    acontecimentos: intocaveis.has(cap.numero) ? [...cap.acontecimentos] : ([] as string[]),
  }));
  const usados = new Set<string>(resultado.flatMap((cap) => cap.acontecimentos));
  const editaveis = capitulos.flatMap((cap, i) => (intocaveis.has(cap.numero) ? [] : [i]));
  if (editaveis.length === 0) return resultado;
  /** O capítulo editável mais perto da posição desejada. */
  const perto = (idx: number) =>
    editaveis.reduce((melhor, i) => (Math.abs(i - idx) < Math.abs(melhor - idx) ? i : melhor));

  // 1. Acontecimentos com capítulo específico sempre caem no capítulo pedido.
  for (const ac of visiveis) {
    if (typeof ac.momento === 'object' && !usados.has(ac.id)) {
      const idx = perto(Math.min(Math.max(ac.momento.capitulo, 1), total) - 1);
      resultado[idx]?.acontecimentos.push(ac.id);
      usados.add(ac.id);
    }
  }

  // 2. Acontecimentos válidos sugeridos pela IA nos capítulos correspondentes.
  capitulos.forEach((cap, idx) => {
    if (intocaveis.has(cap.numero)) return;
    for (const id of cap.acontecimentos) {
      if (!porId.has(id) || usados.has(id)) continue;
      resultado[idx]?.acontecimentos.push(id);
      usados.add(id);
    }
  });

  // 3. Qualquer acontecimento restante vai para começo/meio/fim.
  for (const ac of visiveis) {
    if (usados.has(ac.id)) continue;
    const idx = perto(
      ac.momento === 'comeco'
        ? 0
        : ac.momento === 'fim'
          ? total - 1
          : Math.max(0, Math.ceil(total / 2) - 1),
    );
    resultado[idx]?.acontecimentos.push(ac.id);
    usados.add(ac.id);
  }

  return resultado;
}

export async function lerMapa(
  caminhos: Caminhos,
  historiaId: string,
): Promise<MapaDeCapitulos | null> {
  const pasta = await pastaDa(caminhos, historiaId);
  return (await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos)) ?? null;
}

export async function lerVersaoDoMapa(
  caminhos: Caminhos,
  historiaId: string,
  versao: number,
): Promise<MapaDeCapitulos | null> {
  const pasta = await pastaDa(caminhos, historiaId);
  return (
    (await lerJson(arquivoDaVersao(caminhosDoMapa(pasta).versoes, versao), MapaDeCapitulos)) ?? null
  );
}

export async function listarVersoesDoMapa(
  caminhos: Caminhos,
  historiaId: string,
): Promise<ResumoDeVersaoDoMapa[]> {
  const pasta = await pastaDa(caminhos, historiaId);
  const pastaDeVersoes = caminhosDoMapa(pasta).versoes;
  const arquivos = await fs.readdir(pastaDeVersoes).catch(() => [] as string[]);
  const resumos: ResumoDeVersaoDoMapa[] = [];
  for (const nome of arquivos) {
    if (!/^v\d+\.json$/.test(nome)) continue;
    const versao = await lerJson(join(pastaDeVersoes, nome), MapaDeCapitulos).catch(
      () => undefined,
    );
    if (versao) resumos.push(resumoDa(versao));
  }
  return resumos.sort((a, b) => b.versao - a.versao);
}

const capituloDaIA = (
  item: CapituloPlanejadoDaIA,
  numero: number,
  tamanho: Tamanho | undefined,
): CapituloPlanejado => ({
  numero,
  tituloProvisorio: item.tituloProvisorio.trim(),
  objetivo: item.objetivo.trim(),
  cenasPrincipais: item.cenasPrincipais.map((c) => c.trim()).filter(Boolean),
  avancoEmocional: item.avancoEmocional.trim(),
  conflito: item.conflito.trim(),
  final: { tipo: item.final.tipo, descricao: item.final.descricao.trim() },
  ...(tamanho ? { tamanho } : {}),
  acontecimentos: item.acontecimentos,
  situacao: 'planejado',
  travado: false,
});

/** Os capítulos com texto guardado, mesmo que a escrita tenha parado no meio. */
export async function capitulosComTexto(caminhos: Caminhos, historiaId: string): Promise<number[]> {
  const capitulos = await listarCapitulos(caminhos, historiaId);
  return capitulos.filter((cap) => cap.palavras > 0).map((cap) => cap.numero);
}

/**
 * Salva um novo mapa gerado pela IA. Se já existia um mapa, preserva capítulos travados ou já
 * escritos/revisados na mesma posição e garante que todos os acontecimentos da história estejam
 * alocados corretamente.
 */
export async function salvarNovoMapaDaIA(
  caminhos: Caminhos,
  historiaId: string,
  capitulosDaIA: readonly CapituloPlanejadoDaIA[],
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  const excecoes = historia.serie?.tamanhoPorCapitulo ?? {};

  const comTexto = new Set(await capitulosComTexto(caminhos, historiaId));
  const intocaveis = new Set<number>();
  const combinados: CapituloPlanejado[] = capitulosDaIA.map((item, indice) => {
    const numero = indice + 1;
    const anterior = atual?.capitulos.find((c) => c.numero === numero);
    if (anterior && capituloProtegido(anterior, comTexto)) {
      intocaveis.add(numero);
      return anterior;
    }
    return capituloDaIA(item, numero, anterior?.tamanho ?? excecoes[String(numero)]);
  });

  const reconciliados = reconciliarAcontecimentosDoMapa(
    historia.acontecimentos,
    combinados,
    intocaveis,
  );
  const agora = agoraIso();
  const novo: MapaDeCapitulos = {
    formato: 1,
    versao: (atual?.versao ?? 0) + 1,
    geradaEm: agora,
    alteradaEm: agora,
    motivo: 'gerado',
    capitulos: renumerar(reconciliados),
  };
  return persistir(caminhos, pasta, historiaId, novo, true);
}

/**
 * Aplica um capítulo replanejado pela IA (`replanejar_capitulo`), preservando o número, o tamanho
 * específico, a situação e os acontecimentos obrigatórios já vinculados àquele capítulo.
 */
export async function aplicarCapituloRefeito(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  daIA: CapituloPlanejadoDaIA,
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  if (!atual) throw new ErroDoMapa('NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
  const alvo = atual.capitulos.find((c) => c.numero === numero);
  if (!alvo) throw new ErroDoMapa('CAPITULO_NAO_ENCONTRADO', `Não achei o capítulo ${numero}.`);
  if (alvo.travado || alvo.situacao !== 'planejado') {
    throw new ErroDoMapa(
      'ESTADO_INVALIDO',
      'Não dá para refazer um capítulo travado ou já escrito.',
    );
  }

  const novoCapitulo: CapituloPlanejado = {
    numero: alvo.numero,
    tituloProvisorio: daIA.tituloProvisorio.trim(),
    objetivo: daIA.objetivo.trim(),
    cenasPrincipais: daIA.cenasPrincipais.map((c) => c.trim()).filter(Boolean),
    avancoEmocional: daIA.avancoEmocional.trim(),
    conflito: daIA.conflito.trim(),
    final: { tipo: daIA.final.tipo, descricao: daIA.final.descricao.trim() },
    ...(alvo.tamanho ? { tamanho: alvo.tamanho } : {}),
    acontecimentos: [...alvo.acontecimentos],
    situacao: alvo.situacao,
    travado: false,
  };

  const agora = agoraIso();
  const novo: MapaDeCapitulos = {
    formato: 1,
    versao: atual.versao + 1,
    geradaEm: atual.geradaEm ?? agora,
    alteradaEm: agora,
    motivo: 'capitulo_refeito',
    capitulos: atual.capitulos.map((cap) => (cap.numero === numero ? novoCapitulo : cap)),
  };
  return persistir(caminhos, pasta, historiaId, novo, false);
}

/**
 * Edita um capítulo do mapa. Travar/destravar não incrementa a versão (mesma lógica da D72).
 * Se `acontecimentos` for enviado, garante que cada id fique em no máximo um capítulo.
 */
export async function editarCapituloDoMapa(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  mudanca: MudancaDeCapituloDoMapa,
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  if (!atual) throw new ErroDoMapa('NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
  if (mudanca.versaoEsperada !== undefined && mudanca.versaoEsperada !== atual.versao) {
    throw new ErroDoMapa('CONFLITO', 'O mapa mudou em outra janela. Recarregue antes de salvar.');
  }
  const existe = atual.capitulos.some((c) => c.numero === numero);
  if (!existe) throw new ErroDoMapa('CAPITULO_NAO_ENCONTRADO', `Não achei o capítulo ${numero}.`);

  const idsValidos = new Set(historia.acontecimentos.map((ac) => ac.id));
  const novosAcontecimentos =
    mudanca.acontecimentos !== undefined
      ? [...new Set(mudanca.acontecimentos.filter((id) => idsValidos.has(id)))]
      : undefined;
  const movidos = new Set(novosAcontecimentos ?? []);

  const capitulos = atual.capitulos.map((cap): CapituloPlanejado => {
    if (cap.numero !== numero) {
      return novosAcontecimentos !== undefined
        ? { ...cap, acontecimentos: cap.acontecimentos.filter((id) => !movidos.has(id)) }
        : cap;
    }
    const proximo: CapituloPlanejado = {
      ...cap,
      ...(mudanca.tituloProvisorio !== undefined
        ? { tituloProvisorio: mudanca.tituloProvisorio }
        : {}),
      ...(mudanca.objetivo !== undefined ? { objetivo: mudanca.objetivo } : {}),
      ...(mudanca.cenasPrincipais !== undefined
        ? { cenasPrincipais: mudanca.cenasPrincipais }
        : {}),
      ...(mudanca.avancoEmocional !== undefined
        ? { avancoEmocional: mudanca.avancoEmocional }
        : {}),
      ...(mudanca.conflito !== undefined ? { conflito: mudanca.conflito } : {}),
      ...(mudanca.final !== undefined ? { final: mudanca.final } : {}),
      ...(novosAcontecimentos !== undefined ? { acontecimentos: novosAcontecimentos } : {}),
      ...(mudanca.travado !== undefined ? { travado: mudanca.travado } : {}),
    };
    if (mudanca.tamanho === null) {
      delete proximo.tamanho;
    } else if (mudanca.tamanho !== undefined) {
      proximo.tamanho = mudanca.tamanho;
    }
    return proximo;
  });

  const soTrava =
    mudanca.tituloProvisorio === undefined &&
    mudanca.objetivo === undefined &&
    mudanca.cenasPrincipais === undefined &&
    mudanca.avancoEmocional === undefined &&
    mudanca.conflito === undefined &&
    mudanca.final === undefined &&
    mudanca.tamanho === undefined &&
    mudanca.acontecimentos === undefined;

  const precisaSincronizar = mudanca.tamanho !== undefined || mudanca.acontecimentos !== undefined;

  if (soTrava) {
    return persistir(caminhos, pasta, historiaId, { ...atual, capitulos }, false);
  }

  const agora = agoraIso();
  const incrementar = deveIncrementarNaEdicao(atual, Date.now());
  const novo: MapaDeCapitulos = incrementar
    ? {
        formato: 1,
        versao: atual.versao + 1,
        geradaEm: atual.geradaEm ?? agora,
        alteradaEm: agora,
        motivo: 'editado',
        capitulos,
      }
    : {
        ...atual,
        alteradaEm: agora,
        motivo: 'editado',
        capitulos,
      };
  return persistir(caminhos, pasta, historiaId, novo, precisaSincronizar);
}

/** Gravação completa do mapa com conferência de versão (`409 CONFLITO`). */
export async function gravarMapaCompleto(
  caminhos: Caminhos,
  historiaId: string,
  mapa: MapaDeCapitulos,
  versaoEsperada: number,
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  if (!atual) throw new ErroDoMapa('NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
  if (atual.versao !== versaoEsperada) {
    throw new ErroDoMapa('CONFLITO', 'O mapa mudou em outra janela. Recarregue antes de salvar.');
  }
  const agora = agoraIso();
  const incrementar = deveIncrementarNaEdicao(atual, Date.now());
  const novo: MapaDeCapitulos = {
    formato: 1,
    versao: incrementar ? atual.versao + 1 : atual.versao,
    geradaEm: atual.geradaEm ?? agora,
    alteradaEm: agora,
    motivo: 'editado',
    capitulos: renumerar(mapa.capitulos),
  };
  return persistir(caminhos, pasta, historiaId, novo, true);
}

/**
 * Reordena os capítulos conforme a permutação `ordem` (ex.: `[1, 3, 2, 4]`). Cada capítulo leva
 * junto os seus acontecimentos, cenas, tamanho e final, e `historia.json` é sincronizado.
 */
export async function reordenarMapa(
  caminhos: Caminhos,
  historiaId: string,
  ordem: readonly number[],
  versaoEsperada?: number,
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  if (!atual) throw new ErroDoMapa('NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
  if (versaoEsperada !== undefined && versaoEsperada !== atual.versao) {
    throw new ErroDoMapa('CONFLITO', 'O mapa mudou em outra janela. Recarregue antes de salvar.');
  }
  if (ordem.length !== atual.capitulos.length) {
    throw new ErroDoMapa('PEDIDO_INVALIDO', 'A nova ordem precisa incluir todos os capítulos.');
  }
  const vistos = new Set<number>();
  const porNumero = new Map(atual.capitulos.map((c) => [c.numero, c]));
  const reordenados: CapituloPlanejado[] = [];
  for (let i = 0; i < ordem.length; i++) {
    const numeroOriginal = ordem[i];
    if (numeroOriginal === undefined || vistos.has(numeroOriginal)) {
      throw new ErroDoMapa('PEDIDO_INVALIDO', 'A nova ordem tem capítulos repetidos ou inválidos.');
    }
    const cap = porNumero.get(numeroOriginal);
    if (!cap) {
      throw new ErroDoMapa('CAPITULO_NAO_ENCONTRADO', `Não achei o capítulo ${numeroOriginal}.`);
    }
    if (numeroOriginal !== i + 1 && (cap.travado || cap.situacao !== 'planejado')) {
      throw new ErroDoMapa(
        'ESTADO_INVALIDO',
        `O capítulo ${numeroOriginal} não pode ser movido porque está travado ou já foi escrito.`,
      );
    }
    vistos.add(numeroOriginal);
    reordenados.push(cap);
  }

  const agora = agoraIso();
  const novo: MapaDeCapitulos = {
    formato: 1,
    versao: atual.versao + 1,
    geradaEm: atual.geradaEm ?? agora,
    alteradaEm: agora,
    motivo: 'reordenado',
    capitulos: renumerar(reordenados),
  };
  return persistir(caminhos, pasta, historiaId, novo, true);
}

const juntarTexto = (a: string, b: string, separador = '\n'): string => {
  const la = a.trim();
  const lb = b.trim();
  if (!la) return lb;
  if (!lb || la === lb) return la;
  return `${la}${separador}${lb}`;
};

/**
 * Junta o capítulo `numero` com o `numero + 1`, combinando cenas, textos e todos os
 * acontecimentos vinculados (sem duplicar), renumerando e sincronizando `historia.json`.
 */
export async function juntarCapitulosDoMapa(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  versaoEsperada?: number,
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  if (!atual) throw new ErroDoMapa('NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
  if (versaoEsperada !== undefined && versaoEsperada !== atual.versao) {
    throw new ErroDoMapa('CONFLITO', 'O mapa mudou em outra janela. Recarregue antes de salvar.');
  }
  if (atual.capitulos.length <= MIN_CAPITULOS_DA_SERIE) {
    throw new ErroDoMapa(
      'ESTADO_INVALIDO',
      `Uma série precisa ter pelo menos ${MIN_CAPITULOS_DA_SERIE} capítulos.`,
    );
  }
  const idx = numero - 1;
  const primeiro = atual.capitulos[idx];
  const segundo = atual.capitulos[idx + 1];
  if (!primeiro || !segundo) {
    throw new ErroDoMapa(
      'CAPITULO_NAO_ENCONTRADO',
      `Não existe um próximo capítulo para juntar com o ${numero}.`,
    );
  }
  if (
    primeiro.travado ||
    segundo.travado ||
    primeiro.situacao !== 'planejado' ||
    segundo.situacao !== 'planejado'
  ) {
    throw new ErroDoMapa(
      'ESTADO_INVALIDO',
      'Não dá para juntar capítulos travados ou já escritos.',
    );
  }

  const tituloCombinado = juntarTexto(
    primeiro.tituloProvisorio,
    segundo.tituloProvisorio,
    ' / ',
  ).slice(0, 160);
  const tamanho = primeiro.tamanho ?? segundo.tamanho;
  const junto: CapituloPlanejado = {
    numero: primeiro.numero,
    tituloProvisorio: tituloCombinado,
    objetivo: juntarTexto(primeiro.objetivo, segundo.objetivo, ' '),
    cenasPrincipais: [...primeiro.cenasPrincipais, ...segundo.cenasPrincipais],
    avancoEmocional: juntarTexto(primeiro.avancoEmocional, segundo.avancoEmocional, ' '),
    conflito: juntarTexto(primeiro.conflito, segundo.conflito, ' '),
    final: segundo.final,
    ...(tamanho ? { tamanho } : {}),
    acontecimentos: [...new Set([...primeiro.acontecimentos, ...segundo.acontecimentos])],
    situacao: 'planejado',
    travado: false,
  };

  const capitulos = renumerar([
    ...atual.capitulos.slice(0, idx),
    junto,
    ...atual.capitulos.slice(idx + 2),
  ]);
  const agora = agoraIso();
  const novo: MapaDeCapitulos = {
    formato: 1,
    versao: atual.versao + 1,
    geradaEm: atual.geradaEm ?? agora,
    alteradaEm: agora,
    motivo: 'juntado',
    capitulos,
  };
  return persistir(caminhos, pasta, historiaId, novo, true);
}

export interface OpcoesDeDividir {
  corteCenas?: number | undefined;
  tituloParte2?: string | undefined;
  objetivoParte2?: string | undefined;
  acontecimentosParte2?: readonly string[] | undefined;
  versaoEsperada?: number | undefined;
}

/**
 * Divide o capítulo `numero` em dois (`numero` e `numero + 1`). Cada acontecimento vinculado ao
 * capítulo original fica exatamente em uma das duas partes (escolhido explicitamente por
 * `acontecimentosParte2`, ou dividido pela metade se omitido).
 */
export async function dividirCapituloDoMapa(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  opcoes: OpcoesDeDividir = {},
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  if (!atual) throw new ErroDoMapa('NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
  if (opcoes.versaoEsperada !== undefined && opcoes.versaoEsperada !== atual.versao) {
    throw new ErroDoMapa('CONFLITO', 'O mapa mudou em outra janela. Recarregue antes de salvar.');
  }
  if (atual.capitulos.length >= MAX_CAPITULOS_DA_SERIE) {
    throw new ErroDoMapa(
      'ESTADO_INVALIDO',
      `Uma série pode ter no máximo ${MAX_CAPITULOS_DA_SERIE} capítulos.`,
    );
  }
  const idx = numero - 1;
  const original = atual.capitulos[idx];
  if (!original) {
    throw new ErroDoMapa('CAPITULO_NAO_ENCONTRADO', `Não achei o capítulo ${numero}.`);
  }
  if (original.travado || original.situacao !== 'planejado') {
    throw new ErroDoMapa(
      'ESTADO_INVALIDO',
      'Não dá para dividir um capítulo travado ou já escrito.',
    );
  }

  const totalCenas = original.cenasPrincipais.length;
  const corteBruto =
    opcoes.corteCenas ?? (totalCenas >= 2 ? Math.ceil(totalCenas / 2) : totalCenas);
  const corte = Math.min(Math.max(0, corteBruto), totalCenas);
  const cenas1 = original.cenasPrincipais.slice(0, corte);
  const cenas2 = original.cenasPrincipais.slice(corte);

  let acon1: string[];
  let acon2: string[];
  if (opcoes.acontecimentosParte2 !== undefined) {
    const paraParte2 = new Set(opcoes.acontecimentosParte2);
    acon1 = original.acontecimentos.filter((id) => !paraParte2.has(id));
    acon2 = original.acontecimentos.filter((id) => paraParte2.has(id));
  } else {
    const meioAcon =
      original.acontecimentos.length >= 2
        ? Math.ceil(original.acontecimentos.length / 2)
        : original.acontecimentos.length;
    acon1 = original.acontecimentos.slice(0, meioAcon);
    acon2 = original.acontecimentos.slice(meioAcon);
  }

  const parte1: CapituloPlanejado = {
    numero: original.numero,
    tituloProvisorio: original.tituloProvisorio,
    objetivo: original.objetivo,
    cenasPrincipais: cenas1,
    avancoEmocional: original.avancoEmocional,
    conflito: original.conflito,
    final: { tipo: 'gancho', descricao: 'Continuação no próximo capítulo.' },
    ...(original.tamanho ? { tamanho: original.tamanho } : {}),
    acontecimentos: acon1,
    situacao: 'planejado',
    travado: false,
  };

  const tituloBase = original.tituloProvisorio.trim() || `Capítulo ${original.numero}`;
  const parte2: CapituloPlanejado = {
    numero: original.numero + 1,
    tituloProvisorio: opcoes.tituloParte2?.trim() || `${tituloBase} (parte 2)`.slice(0, 160),
    objetivo: opcoes.objetivoParte2?.trim() || original.objetivo,
    cenasPrincipais: cenas2,
    avancoEmocional: original.avancoEmocional,
    conflito: original.conflito,
    final: original.final,
    acontecimentos: acon2,
    situacao: 'planejado',
    travado: false,
  };

  const capitulos = renumerar([
    ...atual.capitulos.slice(0, idx),
    parte1,
    parte2,
    ...atual.capitulos.slice(idx + 1),
  ]);
  const agora = agoraIso();
  const novo: MapaDeCapitulos = {
    formato: 1,
    versao: atual.versao + 1,
    geradaEm: atual.geradaEm ?? agora,
    alteradaEm: agora,
    motivo: 'dividido',
    capitulos,
  };
  return persistir(caminhos, pasta, historiaId, novo, true);
}

/**
 * A versão antiga não pode desfazer a escrita: um capítulo com texto fica como está hoje. Se a
 * versão antiga nem chega até ele, não dá para restaurar.
 */
function restaurarPreservando(
  atuais: readonly CapituloPlanejado[],
  antigos: readonly CapituloPlanejado[],
  comTexto: ReadonlySet<number>,
): CapituloPlanejado[] {
  const escritos = atuais.filter((cap) => cap.situacao !== 'planejado' || comTexto.has(cap.numero));
  if (escritos.some((cap) => cap.numero > antigos.length)) {
    throw new ErroDoMapa(
      'ESTADO_INVALIDO',
      'Essa versão tem menos capítulos do que os que já foram escritos.',
    );
  }
  const porNumero = new Map(escritos.map((cap) => [cap.numero, cap]));
  return renumerar(antigos.map((cap, i) => porNumero.get(i + 1) ?? cap));
}

/** Restaura uma versão anterior como uma nova versão (`motivo: 'restaurado'`). */
export async function restaurarVersaoDoMapa(
  caminhos: Caminhos,
  historiaId: string,
  versaoAlvo: number,
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  if (!atual) throw new ErroDoMapa('NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
  const antiga = await lerJson(
    arquivoDaVersao(caminhosDoMapa(pasta).versoes, versaoAlvo),
    MapaDeCapitulos,
  );
  if (!antiga) {
    throw new ErroDoMapa('NAO_ENCONTRADO', `Não achei a versão ${versaoAlvo} do mapa.`);
  }
  const agora = agoraIso();
  const novo: MapaDeCapitulos = {
    formato: 1,
    versao: atual.versao + 1,
    geradaEm: atual.geradaEm ?? agora,
    alteradaEm: agora,
    motivo: 'restaurado',
    capitulos: restaurarPreservando(
      atual.capitulos,
      antiga.capitulos,
      new Set(await capitulosComTexto(caminhos, historiaId)),
    ),
  };
  return persistir(caminhos, pasta, historiaId, novo, true);
}

/**
 * Atualiza só a situação de um capítulo no mapa (ex.: marcar como `'escrito'` ao concluir a
 * geração), sem incrementar a versão nem criar cópia em `mapa.versoes/`.
 */
export async function marcarCapituloNoMapa(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  situacao: CapituloPlanejado['situacao'],
): Promise<void> {
  const pasta = await pastaDa(caminhos, historiaId);
  const arquivo = caminhosDoMapa(pasta).json;
  const atual = await lerJson(arquivo, MapaDeCapitulos);
  if (!atual) return;
  const indice = atual.capitulos.findIndex((cap) => cap.numero === numero);
  const alvo = atual.capitulos[indice];
  if (!alvo || alvo.situacao === situacao) return;
  const capitulos = atual.capitulos.map((cap, i) => (i === indice ? { ...cap, situacao } : cap));
  await gravarJson(arquivo, MapaDeCapitulos, { ...atual, capitulos });
}

/**
 * Atualiza só o tamanho explícito de um capítulo `'planejado'` no mapa (ou remove se `null`),
 * sem incrementar a versão nem criar cópia em `mapa.versoes/`.
 */
export async function atualizarTamanhoNoMapa(
  caminhos: Caminhos,
  historiaId: string,
  numero: number,
  tamanho: Tamanho | null,
): Promise<void> {
  const pasta = await pastaDa(caminhos, historiaId);
  const arquivo = caminhosDoMapa(pasta).json;
  const atual = await lerJson(arquivo, MapaDeCapitulos);
  if (!atual) return;
  const indice = atual.capitulos.findIndex((cap) => cap.numero === numero);
  const alvo = atual.capitulos[indice];
  if (!alvo || alvo.situacao !== 'planejado') return;
  const proximo: CapituloPlanejado = { ...alvo };
  if (tamanho === null) delete proximo.tamanho;
  else proximo.tamanho = tamanho;
  const capitulos = atual.capitulos.map((cap, i) => (i === indice ? proximo : cap));
  await gravarJson(arquivo, MapaDeCapitulos, { ...atual, capitulos });
}

/**
 * Muda o número de capítulos da série. `numeros` e `daIA` vêm em pares: os capítulos que a IA
 * replanejou. Quem foi escrito ou travado, inclusive enquanto a IA trabalhava, fica como está.
 */
export async function aplicarMudancaDeTotal(
  caminhos: Caminhos,
  historiaId: string,
  total: number,
  numeros: readonly number[],
  daIA: readonly CapituloPlanejadoDaIA[],
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const atual = await lerJson(caminhosDoMapa(pasta).json, MapaDeCapitulos);
  if (!atual) throw new ErroDoMapa('NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
  const comTexto = await capitulosComTexto(caminhos, historiaId);
  const plano = planoDaMudancaDeTotal(atual.capitulos, total, comTexto);
  if (total < plano.minimo) {
    throw new ErroDoMapa(
      'ESTADO_INVALIDO',
      `A série não pode ter menos de ${plano.minimo} capítulos: há capítulos escritos ou travados.`,
    );
  }

  const doPedido = new Map(numeros.map((numero, i) => [numero, daIA[i]]));
  const protegidos = new Set(comTexto);
  const intocaveis = new Set<number>();
  const combinados = Array.from({ length: total }, (_, i): CapituloPlanejado => {
    const numero = i + 1;
    const anterior = atual.capitulos[i];
    if (anterior && capituloProtegido(anterior, protegidos)) {
      intocaveis.add(numero);
      return anterior;
    }
    const item = doPedido.get(numero);
    if (item) return capituloDaIA(item, numero, anterior?.tamanho);
    if (anterior) return anterior;
    throw new ErroDoMapa('PEDIDO_INVALIDO', `Faltou planejar o capítulo ${numero}.`);
  });

  const agora = agoraIso();
  const novo: MapaDeCapitulos = {
    formato: 1,
    versao: atual.versao + 1,
    geradaEm: atual.geradaEm ?? agora,
    alteradaEm: agora,
    motivo: 'total_mudado',
    capitulos: renumerar(
      reconciliarAcontecimentosDoMapa(historia.acontecimentos, combinados, intocaveis),
    ),
    mudancaDeTotal: {
      de: atual.capitulos.length,
      para: total,
      replanejados: plano.replanejados,
      novos: plano.novos,
      removidos: plano.removidos,
      versaoAnterior: atual.versao,
    },
  };
  return persistir(caminhos, pasta, historiaId, novo, true);
}

/**
 * O primeiro mapa de um conto que virou série: o capítulo 1 é o conto já escrito, e os
 * acontecimentos que ele tinha ficam nele.
 */
export async function salvarMapaDoContoTransformado(
  caminhos: Caminhos,
  historiaId: string,
  daIA: readonly CapituloPlanejadoDaIA[],
  tituloDoCapitulo1: string,
): Promise<MapaDeCapitulos> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  exigirSerie(historia);
  const jaAconteceu = historia.acontecimentos.map((ac) => ac.id);
  const capitulos = daIA.map((item, i): CapituloPlanejado => {
    const capitulo = capituloDaIA(item, i + 1, undefined);
    if (i > 0) return { ...capitulo, acontecimentos: [] };
    return {
      ...capitulo,
      tituloProvisorio: tituloDoCapitulo1.trim() || capitulo.tituloProvisorio,
      acontecimentos: jaAconteceu,
      situacao: 'escrito',
    };
  });
  const agora = agoraIso();
  const mapa: MapaDeCapitulos = {
    formato: 1,
    versao: 1,
    geradaEm: agora,
    alteradaEm: agora,
    motivo: 'serie_criada',
    capitulos,
  };
  return persistir(caminhos, pasta, historiaId, mapa, true);
}
