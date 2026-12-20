import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import {
  Biblia,
  TITULOS_SECOES_DA_BIBLIA,
  type Historia,
  type IdDaSecaoDaBiblia,
  type ItemDaBiblia,
  type ItemDaBibliaDaIA,
  type MudancaDeItemDaBiblia,
  type Origem,
  type ResumoDeVersaoDaBiblia,
  type SecaoDaBiblia,
} from '@gc/compartilhado';
import { gravarJson, gravarTexto, lerJson } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import { agoraIso } from '../ia/provedor.ts';
import {
  ErroHistoriaNaoEncontrada,
  atualizarHistoria,
  lerHistoria,
  novoIdDeHistoria,
  pastaDaHistoria,
} from './historias.ts';

/**
 * Bíblia estruturada da história (03_dados.md, seção 6.1):
 * `biblia.json`, `biblia.md` (só para leitura fora do app) e `biblia.versoes/vNNN.json`.
 */

const TRINTA_MINUTOS_MS = 30 * 60 * 1000;

export class ErroDeBiblia extends Error {
  constructor(
    public readonly codigo: 'NAO_ENCONTRADA' | 'ITEM_NAO_ENCONTRADO' | 'ITEM_TRAVADO' | 'CONFLITO',
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroDeBiblia';
  }
}

const caminhosDaBiblia = (pasta: string) => ({
  json: join(pasta, 'biblia.json'),
  md: join(pasta, 'biblia.md'),
  versoes: join(pasta, 'biblia.versoes'),
});

const arquivoDaVersao = (pastaDeVersoes: string, versao: number) =>
  join(pastaDeVersoes, `v${String(versao).padStart(3, '0')}.json`);

async function pastaDa(caminhos: Caminhos, historiaId: string): Promise<string> {
  const pasta = await pastaDaHistoria(caminhos, historiaId);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(historiaId);
  return pasta;
}

const ROTULO_DA_ORIGEM_MD: Record<Origem, string> = {
  eu: 'Eu defini',
  ia: 'A IA decidiu',
  aberto: 'Em aberto',
};

const ROTULO_DO_MOTIVO_MD: Record<NonNullable<Biblia['motivo']>, string> = {
  gerada: 'gerada pela IA',
  secao_refeita: 'seção refeita pela IA',
  editada: 'editada',
  restaurada: 'restaurada de versão anterior',
};

/**
 * Gera o `biblia.md` legível fora do app (03_dados.md, seção 1.6 e 6.1).
 * Itens ocultos (modo surpresa) não aparecem no arquivo de leitura.
 */
export function renderizarBibliaMarkdown(historia: Historia, biblia: Biblia): string {
  const titulo = historia.titulo.trim() || 'História sem título';
  const estado = biblia.aprovadaEm
    ? `aprovada em ${new Date(biblia.aprovadaEm).toLocaleDateString('pt-BR')}`
    : 'não aprovada';
  const data = new Date(biblia.alteradaEm ?? biblia.geradaEm).toLocaleDateString('pt-BR');
  const motivo = biblia.motivo ? ` · ${ROTULO_DO_MOTIVO_MD[biblia.motivo]}` : '';

  const linhas: string[] = [
    `# Bíblia — ${titulo}`,
    '',
    `> Versão ${biblia.versao} · ${estado} · atualizada em ${data}${motivo}`,
    '',
  ];

  for (const secao of biblia.secoes) {
    const visiveis = secao.itens.filter((item) => item.oculto !== true);
    if (visiveis.length === 0) continue;
    linhas.push(`## ${secao.titulo}`, '');
    for (const item of visiveis) {
      linhas.push(item.texto.trim(), '');
      const selo = [ROTULO_DA_ORIGEM_MD[item.origem], ...(item.travado ? ['Travado'] : [])].join(
        ' · ',
      );
      linhas.push(`*${selo}*`, '');
    }
  }

  return `${linhas.join('\n').trim()}\n`;
}

async function persistir(pasta: string, historia: Historia, biblia: Biblia): Promise<Biblia> {
  const arqs = caminhosDaBiblia(pasta);
  await fs.mkdir(arqs.versoes, { recursive: true });
  await gravarJson(arqs.json, Biblia, biblia);
  await gravarJson(arquivoDaVersao(arqs.versoes, biblia.versao), Biblia, biblia);
  await gravarTexto(arqs.md, renderizarBibliaMarkdown(historia, biblia));
  return biblia;
}

const resumoDa = (biblia: Biblia): ResumoDeVersaoDaBiblia => ({
  versao: biblia.versao,
  geradaEm: biblia.geradaEm,
  ...(biblia.alteradaEm ? { alteradaEm: biblia.alteradaEm } : {}),
  ...(biblia.motivo ? { motivo: biblia.motivo } : {}),
  aprovada: biblia.aprovadaEm !== undefined,
  itens: biblia.secoes.reduce((soma, secao) => soma + secao.itens.length, 0),
});

export async function lerBiblia(caminhos: Caminhos, historiaId: string): Promise<Biblia | null> {
  const pasta = await pastaDa(caminhos, historiaId);
  return (await lerJson(caminhosDaBiblia(pasta).json, Biblia)) ?? null;
}

export async function lerVersaoDaBiblia(
  caminhos: Caminhos,
  historiaId: string,
  versao: number,
): Promise<Biblia | null> {
  const pasta = await pastaDa(caminhos, historiaId);
  return (await lerJson(arquivoDaVersao(caminhosDaBiblia(pasta).versoes, versao), Biblia)) ?? null;
}

/**
 * A bíblia que vale para a escrita: sempre a versão aprovada (`historia.biblia.versaoAprovada`).
 * Se ainda não foi aprovada, retorna `null`.
 */
export async function lerBibliaAprovada(
  caminhos: Caminhos,
  historia: Historia,
): Promise<Biblia | null> {
  if (!historia.biblia.aprovada || historia.biblia.versaoAprovada === undefined) return null;
  const versao = historia.biblia.versaoAprovada;
  const daVersao = await lerVersaoDaBiblia(caminhos, historia.id, versao);
  if (daVersao) return daVersao;
  const atual = await lerBiblia(caminhos, historia.id);
  return atual && atual.versao === versao ? atual : null;
}

export async function listarVersoesDaBiblia(
  caminhos: Caminhos,
  historiaId: string,
): Promise<ResumoDeVersaoDaBiblia[]> {
  const pasta = await pastaDa(caminhos, historiaId);
  const pastaDeVersoes = caminhosDaBiblia(pasta).versoes;
  const arquivos = await fs.readdir(pastaDeVersoes).catch(() => [] as string[]);
  const resumos: ResumoDeVersaoDaBiblia[] = [];
  for (const nome of arquivos) {
    if (!/^v\d+\.json$/.test(nome)) continue;
    const versao = await lerJson(join(pastaDeVersoes, nome), Biblia).catch(() => undefined);
    if (versao) resumos.push(resumoDa(versao));
  }
  return resumos.sort((a, b) => b.versao - a.versao);
}

/** Decide se uma edição à mão cria uma versão nova (D72). */
function deveIncrementarNaEdicao(atual: Biblia, agoraMs: number): boolean {
  if (atual.aprovadaEm !== undefined) return true;
  if (atual.motivo !== 'editada') return true;
  const ultima = Date.parse(atual.alteradaEm ?? atual.geradaEm);
  if (Number.isNaN(ultima)) return true;
  return agoraMs - ultima > TRINTA_MINUTOS_MS;
}

/** Salva uma bíblia inteira nova gerada pela IA (versão 1 ou `atual.versao + 1`). */
export async function salvarNovaBibliaDaIA(
  caminhos: Caminhos,
  historiaId: string,
  secoesDaIA: Partial<Record<IdDaSecaoDaBiblia, readonly ItemDaBibliaDaIA[]>>,
  ordem: readonly IdDaSecaoDaBiblia[],
): Promise<Biblia> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  const atual = await lerJson(caminhosDaBiblia(pasta).json, Biblia);
  const agora = agoraIso();
  // Gerar de novo não apaga o que está travado: a IA nunca muda esses itens.
  const travadosDe = (id: IdDaSecaoDaBiblia) =>
    atual?.secoes.find((secao) => secao.id === id)?.itens.filter((item) => item.travado) ?? [];
  const secoes: SecaoDaBiblia[] = ordem.map((id) => ({
    id,
    titulo: TITULOS_SECOES_DA_BIBLIA[id],
    itens: [
      ...travadosDe(id),
      ...(secoesDaIA[id] ?? []).map((item) => ({
        id: novoIdDeHistoria(),
        texto: item.texto.trim(),
        origem: item.origem,
        travado: false,
      })),
    ],
  }));

  const nova: Biblia = {
    formato: 1,
    versao: (atual?.versao ?? 0) + 1,
    geradaEm: agora,
    alteradaEm: agora,
    motivo: 'gerada',
    secoes,
  };
  await persistir(pasta, historia, nova);
  await atualizarHistoria(caminhos, historiaId, (h) => ({
    ...h,
    biblia: { ...h.biblia, existe: true },
  }));
  return nova;
}

/**
 * Aplica uma seção refeita pela IA **preservando todos os itens travados** (byte a byte:
 * mesmos ids, textos, origens e `travado: true`). Os itens não travados são substituídos.
 */
export async function aplicarSecaoRefeita(
  caminhos: Caminhos,
  historiaId: string,
  secaoId: IdDaSecaoDaBiblia,
  novosItens: readonly ItemDaBibliaDaIA[],
): Promise<Biblia> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  const atual = await lerJson(caminhosDaBiblia(pasta).json, Biblia);
  if (!atual) throw new ErroDeBiblia('NAO_ENCONTRADA', 'Esta história ainda não tem bíblia.');

  const agora = agoraIso();
  const gerados: ItemDaBiblia[] = novosItens.map((item) => ({
    id: novoIdDeHistoria(),
    texto: item.texto.trim(),
    origem: item.origem,
    travado: false,
  }));

  let encontrou = false;
  const secoes: SecaoDaBiblia[] = atual.secoes.map((secao) => {
    if (secao.id !== secaoId) return secao;
    encontrou = true;
    const travados = secao.itens.filter((item) => item.travado);
    return { ...secao, itens: [...travados, ...gerados] };
  });
  if (!encontrou) {
    secoes.push({
      id: secaoId,
      titulo: TITULOS_SECOES_DA_BIBLIA[secaoId],
      itens: gerados,
    });
  }

  const nova: Biblia = {
    formato: 1,
    versao: atual.versao + 1,
    geradaEm: atual.geradaEm,
    alteradaEm: agora,
    motivo: 'secao_refeita',
    secoes,
  };
  return persistir(pasta, historia, nova);
}

/** Edita texto, origem ou trava de um item. Travar/destravar não cria nova versão (D72). */
export async function editarItemDaBiblia(
  caminhos: Caminhos,
  historiaId: string,
  itemId: string,
  mudanca: MudancaDeItemDaBiblia,
): Promise<Biblia> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  const atual = await lerJson(caminhosDaBiblia(pasta).json, Biblia);
  if (!atual) throw new ErroDeBiblia('NAO_ENCONTRADA', 'Esta história ainda não tem bíblia.');

  if (mudanca.versaoEsperada !== undefined && mudanca.versaoEsperada !== atual.versao) {
    throw new ErroDeBiblia(
      'CONFLITO',
      'A bíblia mudou em outra janela. Recarregue antes de salvar.',
    );
  }

  let encontrou = false;
  const secoes = atual.secoes.map((secao) => ({
    ...secao,
    itens: secao.itens.map((item) => {
      if (item.id !== itemId) return item;
      encontrou = true;
      return {
        ...item,
        ...(mudanca.texto !== undefined ? { texto: mudanca.texto } : {}),
        ...(mudanca.origem !== undefined ? { origem: mudanca.origem } : {}),
        ...(mudanca.travado !== undefined ? { travado: mudanca.travado } : {}),
      };
    }),
  }));
  if (!encontrou) throw new ErroDeBiblia('ITEM_NAO_ENCONTRADO', 'Não achei esse item na bíblia.');

  const soTrava = mudanca.texto === undefined && mudanca.origem === undefined;
  const agora = agoraIso();
  if (soTrava) {
    const atualizada: Biblia = { ...atual, secoes };
    return persistir(pasta, historia, atualizada);
  }

  const incrementar = deveIncrementarNaEdicao(atual, Date.now());
  const nova: Biblia = incrementar
    ? {
        formato: 1,
        versao: atual.versao + 1,
        geradaEm: atual.geradaEm,
        alteradaEm: agora,
        motivo: 'editada',
        secoes,
      }
    : {
        ...atual,
        alteradaEm: agora,
        motivo: 'editada',
        secoes,
      };
  return persistir(pasta, historia, nova);
}

export async function adicionarItemDaBiblia(
  caminhos: Caminhos,
  historiaId: string,
  secaoId: IdDaSecaoDaBiblia,
  texto: string,
  origem: Origem = 'eu',
): Promise<{ biblia: Biblia; item: ItemDaBiblia }> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  const atual = await lerJson(caminhosDaBiblia(pasta).json, Biblia);
  if (!atual) throw new ErroDeBiblia('NAO_ENCONTRADA', 'Esta história ainda não tem bíblia.');

  const novo: ItemDaBiblia = {
    id: novoIdDeHistoria(),
    texto,
    origem,
    travado: false,
  };
  let encontrou = false;
  const secoes = atual.secoes.map((secao) => {
    if (secao.id !== secaoId) return secao;
    encontrou = true;
    return { ...secao, itens: [...secao.itens, novo] };
  });
  if (!encontrou) {
    secoes.push({ id: secaoId, titulo: TITULOS_SECOES_DA_BIBLIA[secaoId], itens: [novo] });
  }

  const agora = agoraIso();
  const incrementar = deveIncrementarNaEdicao(atual, Date.now());
  const nova: Biblia = incrementar
    ? {
        formato: 1,
        versao: atual.versao + 1,
        geradaEm: atual.geradaEm,
        alteradaEm: agora,
        motivo: 'editada',
        secoes,
      }
    : { ...atual, alteradaEm: agora, motivo: 'editada', secoes };
  const salva = await persistir(pasta, historia, nova);
  return { biblia: salva, item: novo };
}

export async function removerItemDaBiblia(
  caminhos: Caminhos,
  historiaId: string,
  itemId: string,
): Promise<Biblia> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  const atual = await lerJson(caminhosDaBiblia(pasta).json, Biblia);
  if (!atual) throw new ErroDeBiblia('NAO_ENCONTRADA', 'Esta história ainda não tem bíblia.');

  let encontrou = false;
  const secoes = atual.secoes.map((secao) => ({
    ...secao,
    itens: secao.itens.filter((item) => {
      if (item.id !== itemId) return true;
      if (item.travado) {
        throw new ErroDeBiblia('ITEM_TRAVADO', 'Destrave o item antes de removê-lo.');
      }
      encontrou = true;
      return false;
    }),
  }));
  if (!encontrou) throw new ErroDeBiblia('ITEM_NAO_ENCONTRADO', 'Não achei esse item na bíblia.');

  const agora = agoraIso();
  const incrementar = deveIncrementarNaEdicao(atual, Date.now());
  const nova: Biblia = incrementar
    ? {
        formato: 1,
        versao: atual.versao + 1,
        geradaEm: atual.geradaEm,
        alteradaEm: agora,
        motivo: 'editada',
        secoes,
      }
    : { ...atual, alteradaEm: agora, motivo: 'editada', secoes };
  return persistir(pasta, historia, nova);
}

/** Gravação completa da bíblia com conferência de versão (`409 CONFLITO`). */
export async function gravarBibliaCompleta(
  caminhos: Caminhos,
  historiaId: string,
  biblia: Biblia,
  versaoEsperada: number,
): Promise<Biblia> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  const atual = await lerJson(caminhosDaBiblia(pasta).json, Biblia);
  if (!atual) throw new ErroDeBiblia('NAO_ENCONTRADA', 'Esta história ainda não tem bíblia.');
  if (atual.versao !== versaoEsperada) {
    throw new ErroDeBiblia(
      'CONFLITO',
      'A bíblia mudou em outra janela. Recarregue antes de salvar.',
    );
  }
  const agora = agoraIso();
  const incrementar = deveIncrementarNaEdicao(atual, Date.now());
  const nova: Biblia = incrementar
    ? {
        formato: 1,
        versao: atual.versao + 1,
        geradaEm: atual.geradaEm,
        alteradaEm: agora,
        motivo: 'editada',
        secoes: biblia.secoes,
      }
    : {
        ...atual,
        alteradaEm: agora,
        motivo: 'editada',
        secoes: biblia.secoes,
      };
  return persistir(pasta, historia, nova);
}

/** Aprova a versão atual da bíblia e atualiza `historia.json` (D71). */
export async function aprovarBiblia(caminhos: Caminhos, historiaId: string): Promise<Biblia> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  const atual = await lerJson(caminhosDaBiblia(pasta).json, Biblia);
  if (!atual) throw new ErroDeBiblia('NAO_ENCONTRADA', 'Esta história ainda não tem bíblia.');

  const aprovada: Biblia = {
    ...atual,
    aprovadaEm: agoraIso(),
  };
  await persistir(pasta, historia, aprovada);
  await atualizarHistoria(caminhos, historiaId, (h) => ({
    ...h,
    situacao: h.situacao === 'planejando' ? 'biblia_pronta' : h.situacao,
    biblia: { existe: true, aprovada: true, versaoAprovada: aprovada.versao },
  }));
  return aprovada;
}

/** Grava o `resumoParaPedidos` na versão indicada (e em `biblia.json` se ainda for a atual). */
export async function gravarResumoDaBiblia(
  caminhos: Caminhos,
  historiaId: string,
  versao: number,
  resumo: string,
): Promise<void> {
  const pasta = await pastaDa(caminhos, historiaId);
  const arqs = caminhosDaBiblia(pasta);
  const alvo = await lerJson(arquivoDaVersao(arqs.versoes, versao), Biblia);
  if (alvo) {
    await gravarJson(arquivoDaVersao(arqs.versoes, versao), Biblia, {
      ...alvo,
      resumoParaPedidos: resumo.trim(),
    });
  }
  const atual = await lerJson(arqs.json, Biblia);
  if (atual && atual.versao === versao) {
    await gravarJson(arqs.json, Biblia, { ...atual, resumoParaPedidos: resumo.trim() });
  }
}

/** Restaura uma versão antiga criando uma nova versão (`motivo: 'restaurada'`). */
export async function restaurarVersaoDaBiblia(
  caminhos: Caminhos,
  historiaId: string,
  versaoAlvo: number,
): Promise<Biblia> {
  const pasta = await pastaDa(caminhos, historiaId);
  const historia = await lerHistoria(caminhos, historiaId);
  const atual = await lerJson(caminhosDaBiblia(pasta).json, Biblia);
  if (!atual) throw new ErroDeBiblia('NAO_ENCONTRADA', 'Esta história ainda não tem bíblia.');
  const antiga = await lerJson(
    arquivoDaVersao(caminhosDaBiblia(pasta).versoes, versaoAlvo),
    Biblia,
  );
  if (!antiga) {
    throw new ErroDeBiblia('NAO_ENCONTRADA', `Não achei a versão ${versaoAlvo} da bíblia.`);
  }
  const agora = agoraIso();
  const nova: Biblia = {
    formato: 1,
    versao: atual.versao + 1,
    geradaEm: atual.geradaEm,
    alteradaEm: agora,
    motivo: 'restaurada',
    secoes: antiga.secoes,
  };
  return persistir(pasta, historia, nova);
}
