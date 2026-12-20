import { randomInt } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import {
  ArquivoDeFatosManuais,
  RegistroDeContinuidade,
  type EscalaDeRelacao,
  type EstadoDaHistoria,
  type EstadoDePersonagemCalculado,
  type FatoEscondidoCalculado,
  type FatoFixoConsolidado,
  type FatoFixoManual,
  type MudancaDeFatoManual,
  type PedidoDeNovoFatoManual,
  type PedidoParaSalvarRegistro,
  type Pendencia,
  type RegistroDeContinuidadeDaIA,
  type RelacaoCalculada,
} from '@gc/compartilhado';
import { gravarJson, lerJson, type OpcoesDoArmazem } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import { ErroHistoriaNaoEncontrada, pastaDaHistoria } from './historias.ts';

/** Continuidade (03_dados.md, seção 7): registros por capítulo, fatos manuais e estado calculado. */

const MIGRACOES = { formatoAtual: 1, migracoes: {} };
const opcoes = (): OpcoesDoArmazem => ({ migracoes: MIGRACOES });
const ALFABETO = 'abcdefghijklmnopqrstuvwxyz0123456789';

function novoIdCurto(): string {
  return Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
}

function agoraIso(): string {
  return new Date().toISOString();
}

function normalizar(texto: string): string {
  return texto.trim().toLocaleLowerCase('pt-BR');
}

function unirUnicos(base: readonly string[], extras: readonly string[]): string[] {
  const vistos = new Set<string>();
  const saida: string[] = [];
  for (const item of [...base, ...extras]) {
    const limpo = item.trim();
    if (!limpo) continue;
    const chave = normalizar(limpo);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push(limpo);
  }
  return saida;
}

function limitarEscala(valor: number): EscalaDeRelacao {
  const n = Math.max(1, Math.min(5, Math.round(valor)));
  return n as EscalaDeRelacao;
}

const pastaDeContinuidade = (pasta: string) => join(pasta, 'continuidade');
const arquivoDoRegistro = (pasta: string, capitulo: number) =>
  join(pastaDeContinuidade(pasta), `${String(capitulo).padStart(2, '0')}.json`);
const arquivoDeFatosManuais = (pasta: string) =>
  join(pastaDeContinuidade(pasta), 'fatos-manuais.json');

async function pastaOuErro(caminhos: Caminhos, historiaId: string): Promise<string> {
  const pasta = await pastaDaHistoria(caminhos, historiaId);
  if (!pasta) throw new ErroHistoriaNaoEncontrada(historiaId);
  return pasta;
}

function chaveDoPar(a: string, b: string): string {
  const normA = normalizar(a);
  const normB = normalizar(b);
  return normA <= normB ? `${normA}||${normB}` : `${normB}||${normA}`;
}

/**
 * Calcula o estado atual da história juntando os registros em ordem crescente e os fatos manuais
 * (03_dados.md, seção 7.2). Função pura, sem efeitos colaterais.
 */
export function calcularEstadoDaHistoria(
  registros: readonly RegistroDeContinuidade[],
  fatosManuais: readonly FatoFixoManual[] = [],
): EstadoDaHistoria {
  const ordenados = [...registros].sort((a, b) => a.capitulo - b.capitulo);
  const ultimo = ordenados.at(-1);

  const personagensPorChave = new Map<string, EstadoDePersonagemCalculado>();
  const relacoesPorPar = new Map<string, RelacaoCalculada>();
  const escondidosPorChave = new Map<string, FatoEscondidoCalculado>();
  const pendenciasPorChave = new Map<string, Pendencia>();
  const fatosFixos: FatoFixoConsolidado[] = [];
  const linhaDoTempo: EstadoDaHistoria['linhaDoTempo'] = [];

  for (const reg of ordenados) {
    linhaDoTempo.push({
      capitulo: reg.capitulo,
      periodo: reg.periodo,
      resumoCurto: reg.resumoCurto || reg.resumoFactual,
    });

    // Personagens: estado emocional/esconde do mais recente; sabeAgora acumulado.
    for (const p of reg.personagens) {
      const chave = normalizar(p.nome);
      const anterior = personagensPorChave.get(chave);
      personagensPorChave.set(chave, {
        nome: p.nome.trim(),
        estadoEmocional: p.estadoEmocional.trim(),
        sabeAgora: unirUnicos(anterior?.sabeAgora ?? [], p.sabeAgora),
        esconde: unirUnicos([], p.esconde),
        ...(p.mudou?.trim()
          ? { ultimaMudanca: p.mudou.trim() }
          : anterior?.ultimaMudanca
            ? { ultimaMudanca: anterior.ultimaMudanca }
            : {}),
        ultimoCapitulo: reg.capitulo,
      });
    }

    // Relações: estado mais recente + histórico capítulo a capítulo.
    for (const r of reg.relacoes) {
      const chave = chaveDoPar(r.entre[0], r.entre[1]);
      const anterior = relacoesPorPar.get(chave);
      const ponto = {
        capitulo: reg.capitulo,
        proximidade: r.proximidade,
        confianca: r.confianca,
        tensao: r.tensao,
        nota: r.nota,
      };
      relacoesPorPar.set(chave, {
        entre: anterior ? anterior.entre : [r.entre[0].trim(), r.entre[1].trim()],
        proximidade: r.proximidade,
        confianca: r.confianca,
        tensao: r.tensao,
        nota: r.nota,
        ultimoCapitulo: reg.capitulo,
        historico: [...(anterior?.historico ?? []), ponto],
      });
    }

    // Fatos escondidos.
    for (const item of reg.escondido) {
      const chave = normalizar(item.fato);
      escondidosPorChave.set(chave, {
        fato: item.fato.trim(),
        quemSabe: unirUnicos([], item.quemSabe),
        quemSuspeita: unirUnicos([], item.quemSuspeita),
        quemAcreditaErrado: item.quemAcreditaErrado.map((c) => ({
          quem: c.quem.trim(),
          acredita: c.acredita.trim(),
        })),
        ultimoCapitulo: reg.capitulo,
      });
    }

    // Revelações atualizam tanto quem sabe no personagem quanto os segredos correspondentes.
    for (const rev of reg.revelado) {
      const chaveFato = normalizar(rev.fato);
      const para = unirUnicos([], rev.para);
      for (const quem of para) {
        if (normalizar(quem) === 'leitor') continue;
        const chavePessoa = normalizar(quem);
        const pessoa = personagensPorChave.get(chavePessoa);
        if (pessoa) {
          pessoa.sabeAgora = unirUnicos(pessoa.sabeAgora, [rev.fato]);
        }
      }
      const segredo = escondidosPorChave.get(chaveFato);
      if (segredo) {
        const novosSabem = new Set(para.map(normalizar));
        segredo.quemSabe = unirUnicos(
          segredo.quemSabe,
          para.filter((q) => normalizar(q) !== 'leitor'),
        );
        segredo.quemSuspeita = segredo.quemSuspeita.filter((q) => !novosSabem.has(normalizar(q)));
        segredo.quemAcreditaErrado = segredo.quemAcreditaErrado.filter(
          (c) => !novosSabem.has(normalizar(c.quem)),
        );
        segredo.ultimoCapitulo = reg.capitulo;
      }
    }

    // Pendências: última ocorrência por id (ou descrição normalizada se id for diferente).
    for (const pend of reg.pendencias) {
      const chaveDesc = normalizar(pend.descricao);
      const existentePorId = pendenciasPorChave.get(pend.id);
      if (existentePorId) {
        pendenciasPorChave.set(pend.id, {
          ...pend,
          desde: Math.min(existentePorId.desde, pend.desde),
        });
        continue;
      }
      const parPorDesc = [...pendenciasPorChave.entries()].find(
        ([, item]) => normalizar(item.descricao) === chaveDesc,
      );
      if (parPorDesc) {
        const [chaveAntiga, itemAntigo] = parPorDesc;
        pendenciasPorChave.set(chaveAntiga, {
          id: itemAntigo.id,
          descricao: pend.descricao,
          estado: pend.estado,
          desde: Math.min(itemAntigo.desde, pend.desde),
        });
      } else {
        pendenciasPorChave.set(pend.id, { ...pend });
      }
    }

    // Fatos fixos vindos dos capítulos.
    for (const fato of reg.fatosFixos) {
      fatosFixos.push({
        id: fato.id,
        fato: fato.fato,
        tipo: fato.tipo,
        capitulo: reg.capitulo,
        manual: false,
      });
    }
  }

  // Fatos fixos manuais sempre entram no estado consolidado.
  for (const manual of fatosManuais) {
    fatosFixos.push({
      id: manual.id,
      fato: manual.fato,
      tipo: manual.tipo,
      ...(manual.capitulo !== undefined ? { capitulo: manual.capitulo } : {}),
      manual: true,
    });
  }

  const pendenciasAbertas: Pendencia[] = [];
  const pendenciasResolvidas: Pendencia[] = [];
  for (const pend of pendenciasPorChave.values()) {
    if (pend.estado === 'aberta') pendenciasAbertas.push(pend);
    else pendenciasResolvidas.push(pend);
  }

  return {
    ateCapitulo: ultimo?.capitulo ?? 0,
    periodoAtual: ultimo?.periodo ?? '',
    proximoPasso: ultimo?.proximoPasso ?? '',
    personagens: [...personagensPorChave.values()],
    relacoes: [...relacoesPorPar.values()],
    escondido: [...escondidosPorChave.values()],
    pendenciasAbertas,
    pendenciasResolvidas,
    fatosFixos,
    linhaDoTempo,
  };
}

/** Converte a saída estruturada da IA num `RegistroDeContinuidade` validado com ids estáveis. */
export function converterRegistroDaIA(
  capitulo: number,
  dadosIA: RegistroDeContinuidadeDaIA,
  geradoEm: string,
  registrosAnteriores: readonly RegistroDeContinuidade[] = [],
): RegistroDeContinuidade {
  const pendenciasAnteriores = new Map<string, Pendencia>();
  const porDescricao = new Map<string, Pendencia>();
  for (const reg of registrosAnteriores) {
    for (const pend of reg.pendencias) {
      pendenciasAnteriores.set(pend.id, pend);
      porDescricao.set(normalizar(pend.descricao), pend);
    }
  }

  const pendencias: Pendencia[] = dadosIA.pendencias.map((item) => {
    const porId = item.id ? pendenciasAnteriores.get(item.id) : undefined;
    const encontrada = porId ?? porDescricao.get(normalizar(item.descricao));
    return {
      id: encontrada?.id ?? (item.id && /^[a-z0-9]{8}$/.test(item.id) ? item.id : novoIdCurto()),
      descricao: item.descricao.trim(),
      estado: item.estado,
      desde: encontrada ? Math.min(encontrada.desde, item.desde) : item.desde || capitulo,
    };
  });

  const registro: RegistroDeContinuidade = {
    formato: 1,
    capitulo,
    geradoEm,
    corrigidoPorMim: false,
    periodo: dadosIA.periodo.trim(),
    resumoFactual: dadosIA.resumoFactual.trim(),
    resumoCurto: dadosIA.resumoCurto.trim(),
    personagens: dadosIA.personagens.map((p) => ({
      nome: p.nome.trim(),
      estadoEmocional: p.estadoEmocional.trim(),
      sabeAgora: unirUnicos([], p.sabeAgora),
      esconde: unirUnicos([], p.esconde),
      ...(p.mudou?.trim() ? { mudou: p.mudou.trim() } : {}),
    })),
    relacoes: dadosIA.relacoes.map((r) => ({
      entre: [r.entre[0]?.trim() || 'Personagem A', r.entre[1]?.trim() || 'Personagem B'],
      proximidade: limitarEscala(r.proximidade),
      confianca: limitarEscala(r.confianca),
      tensao: limitarEscala(r.tensao),
      nota: r.nota.trim(),
    })),
    revelado: dadosIA.revelado.map((rev) => ({
      fato: rev.fato.trim(),
      para: unirUnicos([], rev.para),
    })),
    escondido: dadosIA.escondido.map((esc) => ({
      fato: esc.fato.trim(),
      quemSabe: unirUnicos([], esc.quemSabe),
      quemSuspeita: unirUnicos([], esc.quemSuspeita),
      quemAcreditaErrado: esc.quemAcreditaErrado.map((c) => ({
        quem: c.quem.trim(),
        acredita: c.acredita.trim(),
      })),
    })),
    pendencias,
    fatosFixos: dadosIA.fatosFixos.map((f) => ({
      id: novoIdCurto(),
      fato: f.fato.trim(),
      tipo: f.tipo,
    })),
    proximoPasso: dadosIA.proximoPasso.trim(),
  };

  return RegistroDeContinuidade.parse(registro);
}

export async function lerRegistroDeContinuidade(
  caminhos: Caminhos,
  historiaId: string,
  capitulo: number,
): Promise<RegistroDeContinuidade | undefined> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  return lerJson(arquivoDoRegistro(pasta, capitulo), RegistroDeContinuidade, opcoes());
}

export async function listarRegistrosDeContinuidade(
  caminhos: Caminhos,
  historiaId: string,
): Promise<RegistroDeContinuidade[]> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const dir = pastaDeContinuidade(pasta);
  const entradas = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const registros: RegistroDeContinuidade[] = [];
  for (const entrada of entradas) {
    if (!entrada.isFile() || !/^\d+\.json$/.test(entrada.name)) continue;
    const reg = await lerJson(join(dir, entrada.name), RegistroDeContinuidade, opcoes());
    if (reg) registros.push(reg);
  }
  return registros.sort((a, b) => a.capitulo - b.capitulo);
}

export async function gravarRegistroDaIA(
  caminhos: Caminhos,
  historiaId: string,
  capitulo: number,
  dadosIA: RegistroDeContinuidadeDaIA,
  geradoEm: string = agoraIso(),
  config?: { marcarPosterioresComoDesatualizados?: boolean },
): Promise<RegistroDeContinuidade> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const todos = await listarRegistrosDeContinuidade(caminhos, historiaId);
  const anteriores = todos.filter((r) => r.capitulo < capitulo);
  const registro = converterRegistroDaIA(capitulo, dadosIA, geradoEm, anteriores);
  await gravarJson(arquivoDoRegistro(pasta, capitulo), RegistroDeContinuidade, registro);

  if (config?.marcarPosterioresComoDesatualizados) {
    for (const posterior of todos) {
      if (posterior.capitulo <= capitulo) continue;
      const marcado: RegistroDeContinuidade = { ...posterior, desatualizadoDesde: geradoEm };
      await gravarJson(
        arquivoDoRegistro(pasta, posterior.capitulo),
        RegistroDeContinuidade,
        marcado,
      );
    }
  }
  return registro;
}

export async function salvarRegistroEditado(
  caminhos: Caminhos,
  historiaId: string,
  capitulo: number,
  edicao: PedidoParaSalvarRegistro,
): Promise<RegistroDeContinuidade> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const existente = await lerJson(
    arquivoDoRegistro(pasta, capitulo),
    RegistroDeContinuidade,
    opcoes(),
  );
  const registro: RegistroDeContinuidade = {
    formato: 1,
    capitulo,
    geradoEm: existente?.geradoEm ?? agoraIso(),
    corrigidoPorMim: true,
    periodo: edicao.periodo,
    resumoFactual: edicao.resumoFactual,
    resumoCurto: edicao.resumoCurto,
    personagens: edicao.personagens,
    relacoes: edicao.relacoes,
    revelado: edicao.revelado,
    escondido: edicao.escondido,
    pendencias: edicao.pendencias.map((p) => ({
      id: p.id ?? novoIdCurto(),
      descricao: p.descricao,
      estado: p.estado,
      desde: p.desde,
    })),
    fatosFixos: edicao.fatosFixos.map((f) => ({
      id: f.id ?? novoIdCurto(),
      fato: f.fato,
      tipo: f.tipo,
    })),
    proximoPasso: edicao.proximoPasso,
  };
  const validado = RegistroDeContinuidade.parse(registro);
  await gravarJson(arquivoDoRegistro(pasta, capitulo), RegistroDeContinuidade, validado);
  return validado;
}

export async function limparDesatualizados(
  caminhos: Caminhos,
  historiaId: string,
  capitulos?: readonly number[],
): Promise<number> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const todos = await listarRegistrosDeContinuidade(caminhos, historiaId);
  const alvo = capitulos && capitulos.length > 0 ? new Set(capitulos) : undefined;
  let alterados = 0;
  for (const reg of todos) {
    if (!reg.desatualizadoDesde) continue;
    if (alvo && !alvo.has(reg.capitulo)) continue;
    const limpo: RegistroDeContinuidade = { ...reg };
    delete limpo.desatualizadoDesde;
    await gravarJson(arquivoDoRegistro(pasta, reg.capitulo), RegistroDeContinuidade, limpo);
    alterados++;
  }
  return alterados;
}

// ---------------------------------------------------------------- fatos manuais

export async function lerFatosManuais(
  caminhos: Caminhos,
  historiaId: string,
): Promise<FatoFixoManual[]> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const arquivo = await lerJson(arquivoDeFatosManuais(pasta), ArquivoDeFatosManuais, opcoes());
  return arquivo?.fatos ?? [];
}

async function gravarFatosManuais(pasta: string, fatos: readonly FatoFixoManual[]): Promise<void> {
  const arquivo: ArquivoDeFatosManuais = { formato: 1, fatos: [...fatos] };
  await gravarJson(arquivoDeFatosManuais(pasta), ArquivoDeFatosManuais, arquivo);
}

export async function adicionarFatoManual(
  caminhos: Caminhos,
  historiaId: string,
  entrada: PedidoDeNovoFatoManual,
): Promise<FatoFixoManual> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const atuais = await lerFatosManuais(caminhos, historiaId);
  const novo: FatoFixoManual = {
    id: novoIdCurto(),
    fato: entrada.fato.trim(),
    tipo: entrada.tipo,
    ...(entrada.capitulo !== undefined ? { capitulo: entrada.capitulo } : {}),
    criadoEm: agoraIso(),
  };
  await gravarFatosManuais(pasta, [...atuais, novo]);
  return novo;
}

export async function atualizarFatoManual(
  caminhos: Caminhos,
  historiaId: string,
  fatoId: string,
  mudanca: MudancaDeFatoManual,
): Promise<FatoFixoManual | undefined> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const atuais = await lerFatosManuais(caminhos, historiaId);
  const indice = atuais.findIndex((f) => f.id === fatoId);
  if (indice < 0) return undefined;
  const atual = atuais[indice]!;
  const atualizado: FatoFixoManual = {
    id: atual.id,
    fato: mudanca.fato !== undefined ? mudanca.fato.trim() : atual.fato,
    tipo: mudanca.tipo ?? atual.tipo,
    criadoEm: atual.criadoEm,
  };
  if (mudanca.capitulo === null) {
    // remove o vínculo com capítulo
  } else if (mudanca.capitulo !== undefined) {
    atualizado.capitulo = mudanca.capitulo;
  } else if (atual.capitulo !== undefined) {
    atualizado.capitulo = atual.capitulo;
  }
  const novaLista = [...atuais];
  novaLista[indice] = atualizado;
  await gravarFatosManuais(pasta, novaLista);
  return atualizado;
}

export async function removerFatoManual(
  caminhos: Caminhos,
  historiaId: string,
  fatoId: string,
): Promise<boolean> {
  const pasta = await pastaOuErro(caminhos, historiaId);
  const atuais = await lerFatosManuais(caminhos, historiaId);
  const filtrados = atuais.filter((f) => f.id !== fatoId);
  if (filtrados.length === atuais.length) return false;
  await gravarFatosManuais(pasta, filtrados);
  return true;
}

export async function obterEstadoDaHistoria(
  caminhos: Caminhos,
  historiaId: string,
  ateCapituloExclusivo?: number,
): Promise<{
  estado: EstadoDaHistoria;
  registros: RegistroDeContinuidade[];
  fatosManuais: FatoFixoManual[];
}> {
  const [todosRegistros, todosManuais] = await Promise.all([
    listarRegistrosDeContinuidade(caminhos, historiaId),
    lerFatosManuais(caminhos, historiaId),
  ]);
  const registros =
    ateCapituloExclusivo !== undefined
      ? todosRegistros.filter((r) => r.capitulo < ateCapituloExclusivo)
      : todosRegistros;
  const fatosManuais =
    ateCapituloExclusivo !== undefined
      ? todosManuais.filter((f) => f.capitulo === undefined || f.capitulo < ateCapituloExclusivo)
      : todosManuais;
  return {
    estado: calcularEstadoDaHistoria(registros, fatosManuais),
    registros,
    fatosManuais,
  };
}
