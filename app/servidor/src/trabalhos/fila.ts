import { randomInt } from 'node:crypto';
import { promises as fs } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { join } from 'node:path';
import {
  TAREFAS,
  Trabalho,
  modeloPorId,
  type Config,
  type EstadoDoTrabalho,
  type IdDoModelo,
  type Passo,
  type Receita,
  type TarefaDeIA,
} from '@gc/compartilhado';
import { gravarJson, gravarTexto, lerJson, lerTextoOpcional } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';
import { CABECALHOS_DE_SEGURANCA } from '../seguranca.ts';
import { contarPalavras, posprocessar, ultimaFraseCompleta } from '../ia/posprocessamento.ts';
import {
  ErroDeIA,
  LIMITES_PADRAO,
  agoraIso,
  type Chamada,
  type EsforcoDaChamada,
  type Resposta,
} from '../ia/provedor.ts';
import type { RegistroDeIAs } from '../ia/registro.ts';
import { registrarUso } from '../registros/uso.ts';
import type { ContextoDoPasso, DefinicaoDeReceita, PedidoDoPasso } from './receita.ts';

const ALFABETO = 'abcdefghijklmnopqrstuvwxyz0123456789';
const TRINTA_DIAS_EM_MS = 30 * 24 * 3600_000;

export function novoIdDeTrabalho(): string {
  return Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
}

export interface PedidoDeTrabalho {
  receita: Receita;
  faixa: 'longa' | 'rapida';
  historiaId?: string;
  capitulo?: number;
  parametros?: Record<string, unknown>;
}

export interface OpcoesDaFila {
  caminhos: Caminhos;
  registro: RegistroDeIAs;
  config: () => Promise<Config>;
  receitas: Partial<Record<Receita, DefinicaoDeReceita>>;
  /** Avisa as janelas abertas pelo canal geral. */
  emitir: (evento: string, dados: unknown) => void;
  log?: {
    info: (dados: object, mensagem: string) => void;
    warn: (dados: object, mensagem: string) => void;
  };
  /** O texto de cada passo é gravado a cada tantos ms enquanto chega (padrão: 2 segundos). */
  intervaloDeGravacaoMs?: number;
  /** Esperas antes de tentar de novo depois de uma sobrecarga (padrão: 10 s e 30 s). */
  esperasDeSobrecargaMs?: number[];
  limites?: { totalMs: number; semSaidaMs: number };
  agora?: () => Date;
}

interface Execucao {
  controle: AbortController;
  /** Por que a execução foi interrompida de fora. */
  parada?: 'cancelar' | 'desligar';
  guardarTexto: boolean;
  /** Pausa pedida: termina o passo atual e para antes do próximo. */
  pausar: boolean;
  /** A troca automática de IA já foi usada neste trabalho (evita ir e voltar sem fim). */
  trocouSozinho: boolean;
  fim: Promise<void>;
}

/** Um passo que não pode continuar sem uma decisão ou com falha: sai do laço do trabalho. */
class ParadaDoTrabalho extends Error {
  constructor(
    public readonly estado: EstadoDoTrabalho,
    public readonly erro?: { codigo: string; mensagem: string },
  ) {
    super(erro?.mensagem ?? estado);
  }
}

const ESTADOS_QUE_PODEM_CONTINUAR = new Set<EstadoDoTrabalho>([
  'pausado',
  'interrompido',
  'falhou',
  'cancelado',
  'aguardando_decisao',
]);

const ESTADOS_FINAIS = new Set<EstadoDoTrabalho>(['concluido', 'falhou', 'cancelado']);

/**
 * A fila de trabalhos (02_arquitetura.md, seção 8): duas faixas, uma tarefa de cada vez em cada
 * uma, execução passo a passo, texto salvo a cada 2 segundos, pausa, cancelamento, continuação,
 * recuperação depois de o servidor ser desligado no meio e eventos ao vivo.
 */
export class FilaDeTrabalhos {
  private readonly trabalhos = new Map<string, Trabalho>();
  /** O texto de cada passo, pelo número, enquanto o trabalho está na memória. */
  private readonly textos = new Map<string, Map<number, string>>();
  private readonly execucoes = new Map<string, Execucao>();
  private readonly faixas = {
    longa: { rodando: undefined as string | undefined, espera: [] as string[] },
    rapida: { rodando: undefined as string | undefined, espera: [] as string[] },
  };
  private readonly assinantes = new Map<string, Set<ServerResponse>>();
  private readonly agendados = new Map<string, NodeJS.Timeout>();
  private encerrando = false;

  constructor(private readonly opcoes: OpcoesDaFila) {}

  private agora(): Date {
    return this.opcoes.agora?.() ?? new Date();
  }

  private caminhoDoTrabalho(id: string): string {
    return join(this.opcoes.caminhos.trabalhos, id, 'trabalho.json');
  }
  private pastaDoTrabalho(id: string): string {
    return join(this.opcoes.caminhos.trabalhos, id);
  }
  private caminhoDoTexto(id: string, numero: number): string {
    return join(this.pastaDoTrabalho(id), `passo-${String(numero).padStart(2, '0')}.md`);
  }

  // ---------------------------------------------------------------- consulta

  listar(): Trabalho[] {
    return [...this.trabalhos.values()].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  }

  obter(id: string): Trabalho | undefined {
    return this.trabalhos.get(id);
  }

  /** Trabalhos rodando ou esperando a vez: com eles, o servidor não se desliga sozinho. */
  ativos(): number {
    let total = 0;
    for (const trabalho of this.trabalhos.values()) {
      if (trabalho.estado === 'rodando' || trabalho.estado === 'na_fila') total++;
    }
    return total;
  }

  /** O texto de cada passo (o que já chegou, inclusive de um passo em andamento). */
  async textosDe(id: string): Promise<Record<string, string>> {
    const trabalho = this.trabalhos.get(id);
    if (!trabalho) return {};
    const resultado: Record<string, string> = {};
    for (const passo of trabalho.passos) {
      const texto = await this.textoDoPasso(id, passo.numero);
      if (texto !== '') resultado[String(passo.numero)] = texto;
    }
    return resultado;
  }

  private async textoDoPasso(id: string, numero: number): Promise<string> {
    const naMemoria = this.textos.get(id)?.get(numero);
    if (naMemoria !== undefined) return naMemoria;
    return (await lerTextoOpcional(this.caminhoDoTexto(id, numero))) ?? '';
  }

  private guardarNaMemoria(id: string, numero: number, texto: string): void {
    let mapa = this.textos.get(id);
    if (!mapa) {
      mapa = new Map();
      this.textos.set(id, mapa);
    }
    mapa.set(numero, texto);
  }

  // ---------------------------------------------------------------- criação

  async criar(pedido: PedidoDeTrabalho): Promise<Trabalho> {
    const receita = this.opcoes.receitas[pedido.receita];
    if (!receita) throw new Error(`Receita sem definição: ${pedido.receita}`);

    const base: Trabalho = {
      formato: 1,
      id: novoIdDeTrabalho(),
      receita: pedido.receita,
      faixa: pedido.faixa,
      ...(pedido.historiaId ? { historiaId: pedido.historiaId } : {}),
      ...(pedido.capitulo !== undefined ? { capitulo: pedido.capitulo } : {}),
      parametros: pedido.parametros ?? {},
      estado: 'na_fila',
      criadoEm: agoraIso(this.agora()),
      passos: [],
    };
    base.passos = receita.passos(base).map((planejado, indice): Passo => ({
      numero: indice + 1,
      rotulo: planejado.rotulo,
      tarefa: planejado.tarefa,
      estado: 'pendente',
    }));

    this.trabalhos.set(base.id, base);
    await this.salvar(base);
    this.avisar(base);
    // Uma cópia do que foi criado: o trabalho original já começa a mudar assim que a fila andar.
    const criado = structuredClone(base);
    this.enfileirar(base);
    return criado;
  }

  private enfileirar(trabalho: Trabalho): void {
    const faixa = this.faixas[trabalho.faixa];
    // Mesmo se a execução anterior deste trabalho ainda estiver terminando: `avancar` confere o estado.
    if (!faixa.espera.includes(trabalho.id)) faixa.espera.push(trabalho.id);
    this.avancar(trabalho.faixa);
  }

  private avancar(nome: 'longa' | 'rapida'): void {
    if (this.encerrando) return;
    const faixa = this.faixas[nome];
    if (faixa.rodando !== undefined) return;
    while (faixa.espera.length > 0) {
      const id = faixa.espera.shift();
      const trabalho = id ? this.trabalhos.get(id) : undefined;
      if (!id || !trabalho || trabalho.estado !== 'na_fila') continue;
      faixa.rodando = id;
      const execucao: Execucao = {
        controle: new AbortController(),
        guardarTexto: true,
        pausar: false,
        trocouSozinho: false,
        fim: Promise.resolve(),
      };
      this.execucoes.set(id, execucao);
      execucao.fim = this.executar(trabalho, execucao)
        .catch((erro: unknown) => {
          this.opcoes.log?.warn(
            { trabalho: id, erro: String(erro) },
            'o trabalho terminou com erro inesperado',
          );
        })
        .finally(() => {
          this.execucoes.delete(id);
          faixa.rodando = undefined;
          this.avancar(nome);
        });
      return;
    }
  }

  // ---------------------------------------------------------------- execução

  private async executar(trabalho: Trabalho, execucao: Execucao): Promise<void> {
    const receita = this.opcoes.receitas[trabalho.receita];
    if (!receita) return;

    trabalho.estado = 'rodando';
    trabalho.iniciadoEm ??= agoraIso(this.agora());
    delete trabalho.erro;
    delete trabalho.decisao;
    delete trabalho.agendadoPara;
    await this.salvar(trabalho);
    this.avisar(trabalho);

    try {
      for (const passo of trabalho.passos) {
        if (passo.estado === 'concluido') continue;
        if (execucao.parada === 'desligar') return;
        if (execucao.pausar) {
          await this.terminar(trabalho, 'pausado');
          return;
        }
        await this.executarPasso(trabalho, passo, receita, execucao);
      }
      await this.concluir(trabalho, receita);
    } catch (erro) {
      if (erro instanceof ParadaDoTrabalho) {
        if (
          erro.estado === 'cancelado' &&
          execucao.parada === 'cancelar' &&
          !execucao.guardarTexto
        ) {
          await this.descartarTextos(trabalho);
        }
        await this.terminar(trabalho, erro.estado, erro.erro);
        return;
      }
      throw erro;
    }
  }

  private async concluir(trabalho: Trabalho, receita: DefinicaoDeReceita): Promise<void> {
    const textos = new Map<number, string>();
    for (const passo of trabalho.passos)
      textos.set(passo.numero, await this.textoDoPasso(trabalho.id, passo.numero));
    const resumo = receita.resumo?.(trabalho, textos) ?? 'Trabalho pronto';
    await this.terminar(trabalho, 'concluido');
    this.opcoes.emitir('trabalho-concluido', { id: trabalho.id, resumo });
    this.emitirNoTrabalho(trabalho.id, 'fim', { resumo });
  }

  /**
   * Muda o estado do trabalho: primeiro grava, depois muda na memória e avisa. Assim ninguém vê um
   * estado final (`concluido`, `cancelado`...) que ainda não está no disco.
   */
  private async terminar(
    trabalho: Trabalho,
    estado: EstadoDoTrabalho,
    erro?: { codigo: string; mensagem: string },
  ): Promise<void> {
    const proximo = structuredClone(trabalho);
    proximo.estado = estado;
    if (ESTADOS_FINAIS.has(estado)) proximo.terminadoEm = agoraIso(this.agora());
    if (erro) proximo.erro = erro;
    for (const passo of proximo.passos) {
      if (passo.estado === 'rodando') passo.estado = estado === 'falhou' ? 'falhou' : 'pendente';
    }
    await this.salvar(proximo);
    // O resultado (o capítulo) é guardado antes de o estado final aparecer para quem pergunta.
    await this.guardarResultado(proximo);

    trabalho.estado = proximo.estado;
    if (proximo.terminadoEm) trabalho.terminadoEm = proximo.terminadoEm;
    if (erro) trabalho.erro = erro;
    trabalho.passos.forEach((passo, indice) => {
      passo.estado = proximo.passos[indice]?.estado ?? passo.estado;
    });
    this.avisar(trabalho);
    if (erro) this.emitirNoTrabalho(trabalho.id, 'erro', erro);
    if (estado === 'cancelado' || estado === 'pausado' || estado === 'falhou') {
      this.emitirNoTrabalho(trabalho.id, 'fim', { estado });
    }
  }

  /** Deixa a receita guardar o que o trabalho já produziu (o capítulo, por exemplo). */
  private async guardarResultado(trabalho: Trabalho): Promise<void> {
    const receita = this.opcoes.receitas[trabalho.receita];
    if (!receita?.aoMudar) return;
    const textos = new Map<number, string>();
    for (const passo of trabalho.passos) {
      textos.set(passo.numero, await this.textoDoPasso(trabalho.id, passo.numero));
    }
    try {
      await receita.aoMudar(trabalho, textos);
    } catch (erro) {
      this.opcoes.log?.warn(
        { trabalho: trabalho.id, erro: String(erro) },
        'não consegui guardar o resultado do trabalho',
      );
    }
  }

  private modeloDoPasso(trabalho: Trabalho, tarefa: TarefaDeIA, config: Config): IdDoModelo {
    const escolhido = trabalho.parametros.modelo;
    if (typeof escolhido === 'string' && escolhido !== '') return escolhido;
    return config.ia.porGrupo[TAREFAS[tarefa].grupo];
  }

  private async executarPasso(
    trabalho: Trabalho,
    passo: Passo,
    receita: DefinicaoDeReceita,
    execucao: Execucao,
  ): Promise<void> {
    const anteriores = new Map<number, string>();
    for (const outro of trabalho.passos) {
      if (outro.numero < passo.numero && outro.estado === 'concluido') {
        anteriores.set(outro.numero, await this.textoDoPasso(trabalho.id, outro.numero));
      }
    }
    let parcial = await this.textoDoPasso(trabalho.id, passo.numero);

    passo.estado = 'rodando';
    passo.inicio = agoraIso(this.agora());
    delete passo.fim;
    await this.salvar(trabalho);
    this.avisar(trabalho);
    let sobrecargas = 0;
    let vaziasOuInvalidas = 0;
    let cortes = 0;

    for (;;) {
      const config = await this.opcoes.config();
      const contexto: ContextoDoPasso = { trabalho, passo, anteriores, parcial };
      const pedido = await receita.pedido(contexto);
      if (pedido.pronto !== undefined) {
        this.guardarNaMemoria(trabalho.id, passo.numero, pedido.pronto);
        await gravarTexto(this.caminhoDoTexto(trabalho.id, passo.numero), pedido.pronto);
        passo.estado = 'concluido';
        passo.fim = agoraIso(this.agora());
        passo.palavras = contarPalavras(pedido.pronto);
        await this.salvar(trabalho);
        this.emitirNoTrabalho(trabalho.id, 'passo-concluido', {
          numero: passo.numero,
          palavras: passo.palavras,
          texto: pedido.pronto,
        });
        return;
      }
      // Uma execução interrompida volta pela tarefa `continuar` e a prosa já escrita fica como está.
      const retomando = parcial.trim() !== '' && pedido.tarefa === 'continuar';
      if (!retomando && parcial !== '') parcial = '';

      // A tela começa (ou recomeça) este passo do texto que já vale: o que foi retomado, ou nada.
      this.emitirNoTrabalho(trabalho.id, 'passo', {
        numero: passo.numero,
        rotulo: passo.rotulo,
        texto: retomando ? ultimaFraseCompleta(parcial) : '',
      });

      const idDoModelo = this.modeloDoPasso(trabalho, passo.tarefa, config);
      const modelo = modeloPorId(idDoModelo);
      if (!modelo || !this.opcoes.registro.modelosDisponiveis().includes(idDoModelo)) {
        throw new ParadaDoTrabalho('falhou', {
          codigo: 'DESCONHECIDO',
          mensagem: 'A IA escolhida para esta tarefa não existe ou não está disponível.',
        });
      }
      passo.modelo = idDoModelo;

      const esforcoConfigurado = config.ia.esforco[TAREFAS[passo.tarefa].grupo];
      const esforco: EsforcoDaChamada | undefined =
        esforcoConfigurado === 'padrao' ? undefined : esforcoConfigurado;

      const chamada: Chamada = {
        modelo: modelo.modelo,
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        ...(pedido.esquema ? { esquema: pedido.esquema } : {}),
        ...(esforco ? { esforco } : {}),
        limites: this.opcoes.limites ?? { ...LIMITES_PADRAO },
        pastaDoTrabalho: this.pastaDoTrabalho(trabalho.id),
        ...(pedido.palavrasAlvo !== undefined ? { palavrasAlvo: pedido.palavrasAlvo } : {}),
      };
      await fs.mkdir(chamada.pastaDoTrabalho, { recursive: true });
      if (config.avancado.depuracao)
        await this.guardarPedidoParaConferencia(trabalho.id, passo.numero, chamada);

      let recebido = '';
      let sujo = false;
      const base = retomando ? ultimaFraseCompleta(parcial) : '';
      const mostrar = () => (retomando ? juntar(base, recebido) : recebido);
      const temporizador = setInterval(() => {
        if (!sujo) return;
        sujo = false;
        void gravarTexto(this.caminhoDoTexto(trabalho.id, passo.numero), mostrar()).catch(
          () => undefined,
        );
      }, this.opcoes.intervaloDeGravacaoMs ?? 2000);
      temporizador.unref();

      const provedor = this.opcoes.registro.provedor(modelo.provedor);
      let resposta: Resposta | undefined;
      let erroDeIA: ErroDeIA | undefined;
      try {
        resposta = await provedor.executar(
          chamada,
          {
            aoReceberTexto: (trecho) => {
              recebido += trecho;
              sujo = true;
              this.guardarNaMemoria(trabalho.id, passo.numero, mostrar());
              this.emitirNoTrabalho(trabalho.id, 'trecho', { numero: passo.numero, texto: trecho });
            },
            aoPensar: () =>
              this.emitirNoTrabalho(trabalho.id, 'pensando', { numero: passo.numero }),
            aoAtualizarCota: (cota) => this.opcoes.registro.registrarCota(cota),
          },
          execucao.controle.signal,
        );
        if (pedido.validar && resposta.estruturado !== undefined) {
          try {
            pedido.validar(resposta.estruturado);
          } catch {
            throw new ErroDeIA('FORMATO_INVALIDO', 'A IA respondeu fora do formato pedido.');
          }
        } else if (pedido.validar && resposta.estruturado === undefined && pedido.esquema) {
          throw new ErroDeIA('FORMATO_INVALIDO', 'A IA não devolveu a resposta no formato pedido.');
        }
      } catch (erro) {
        // Uma resposta que não passou na conferência não vale: o passo recomeça.
        resposta = undefined;
        erroDeIA =
          erro instanceof ErroDeIA
            ? erro
            : new ErroDeIA(
                'DESCONHECIDO',
                erro instanceof Error ? erro.message : 'Falha desconhecida.',
              );
      } finally {
        clearInterval(temporizador);
      }

      // O que chegou fica salvo de qualquer jeito (cancelado, cortado, cota...).
      const parcialAteAqui = erroDeIA
        ? (erroDeIA.detalhes.textoParcial ?? recebido).length >= recebido.length
          ? (erroDeIA.detalhes.textoParcial ?? recebido)
          : recebido
        : '';
      if (erroDeIA) {
        const guardado = retomando ? juntar(base, parcialAteAqui) : parcialAteAqui;
        const manter = !(
          erroDeIA.codigo === 'CANCELADO' &&
          execucao.parada === 'cancelar' &&
          !execucao.guardarTexto
        );
        if (manter && guardado !== '') {
          this.guardarNaMemoria(trabalho.id, passo.numero, guardado);
          await gravarTexto(this.caminhoDoTexto(trabalho.id, passo.numero), guardado).catch(
            () => undefined,
          );
          parcial = guardado;
        }
      }

      if (resposta) {
        await this.finalizarPasso(
          trabalho,
          passo,
          pedido,
          resposta,
          retomando ? base : '',
          modelo.provedor,
        );
        return;
      }
      if (!erroDeIA) return;

      await this.registrarFalha(trabalho, passo, modelo.provedor, idDoModelo, erroDeIA);
      const acao = await this.decidirAcao(trabalho, passo, erroDeIA, execucao, config, idDoModelo, {
        sobrecargas,
        vazias: vaziasOuInvalidas,
        cortes,
      });

      if (acao === 'tentar-de-novo') {
        if (erroDeIA.codigo === 'SOBRECARGA') {
          const esperas = this.opcoes.esperasDeSobrecargaMs ?? [10_000, 30_000];
          await esperar(esperas[sobrecargas] ?? 30_000, execucao.controle.signal);
          sobrecargas++;
        } else if (erroDeIA.codigo === 'RESPOSTA_CORTADA') {
          cortes++;
        } else {
          vaziasOuInvalidas++;
        }
        if (execucao.controle.signal.aborted) {
          throw new ParadaDoTrabalho(execucao.parada === 'desligar' ? 'rodando' : 'cancelado');
        }
        continue;
      }
      if (acao === 'trocou-de-ia') continue;
      return;
    }
  }

  /** O que fazer depois de uma falha: tentar de novo, trocar de IA ou sair do laço do trabalho. */
  private async decidirAcao(
    trabalho: Trabalho,
    passo: Passo,
    erro: ErroDeIA,
    execucao: Execucao,
    config: Config,
    idDoModelo: IdDoModelo,
    tentativas: { sobrecargas: number; vazias: number; cortes: number },
  ): Promise<'tentar-de-novo' | 'trocou-de-ia' | 'sair'> {
    const falha = (codigo: string = erro.codigo, mensagem: string = erro.message): never => {
      throw new ParadaDoTrabalho('falhou', { codigo, mensagem });
    };

    switch (erro.codigo) {
      case 'CANCELADO':
        if (execucao.parada === 'desligar') throw new ParadaDoTrabalho('rodando');
        throw new ParadaDoTrabalho('cancelado');

      case 'SOBRECARGA':
        if (
          tentativas.sobrecargas < (this.opcoes.esperasDeSobrecargaMs ?? [10_000, 30_000]).length
        ) {
          return 'tentar-de-novo';
        }
        return falha('SOBRECARGA', 'A IA está sobrecarregada. Tente de novo em alguns minutos.');

      case 'RESPOSTA_VAZIA':
      case 'FORMATO_INVALIDO':
        if (tentativas.vazias < 1) return 'tentar-de-novo';
        return falha();

      case 'RESPOSTA_CORTADA':
        // Guarda o parcial e continua sozinho uma vez (04_ia.md, seção 7.1).
        if (tentativas.cortes < 1 && TAREFAS[passo.tarefa].estruturada === false)
          return 'tentar-de-novo';
        return falha();

      case 'COTA_ESGOTADA': {
        const trocar = config.ia.seCotaAcabar;
        if (
          trocar.acao === 'trocar' &&
          !execucao.trocouSozinho &&
          trocar.para !== idDoModelo &&
          this.opcoes.registro.modelosDisponiveis().includes(trocar.para)
        ) {
          execucao.trocouSozinho = true;
          trabalho.parametros = { ...trabalho.parametros, modelo: trocar.para };
          await this.salvar(trabalho);
          this.emitirNoTrabalho(trabalho.id, 'aviso', {
            mensagem: `Continuando com ${modeloPorId(trocar.para)?.nome ?? trocar.para}.`,
          });
          return 'trocou-de-ia';
        }
        await this.pedirDecisaoDeCota(trabalho, idDoModelo, erro.detalhes.renovaEm);
        throw new ParadaDoTrabalho('aguardando_decisao');
      }

      default:
        return falha();
    }
  }

  private async pedirDecisaoDeCota(
    trabalho: Trabalho,
    idDoModelo: IdDoModelo,
    renovaEm: string | undefined,
  ): Promise<void> {
    const atual = modeloPorId(idDoModelo)?.provedor;
    const disponiveis = this.opcoes.registro.modelosDisponiveis();
    const opcoes: string[] = [];
    for (const id of disponiveis) {
      const modelo = modeloPorId(id);
      if (!modelo || id === idDoModelo || modelo.provedor === 'falso') continue;
      if (modelo.provedor === atual) continue;
      opcoes.push(`trocar:${id}`);
    }
    if (renovaEm) opcoes.push('esperar');
    opcoes.push('parar');
    trabalho.decisao = { motivo: 'cota', opcoes, ...(renovaEm ? { ate: renovaEm } : {}) };
    await this.salvar(trabalho);
    this.emitirNoTrabalho(trabalho.id, 'decisao-necessaria', trabalho.decisao);
  }

  private async finalizarPasso(
    trabalho: Trabalho,
    passo: Passo,
    pedido: PedidoDoPasso,
    resposta: Resposta,
    base: string,
    provedor: string,
  ): Promise<void> {
    // Resposta estruturada: o texto do passo é o JSON (é o que a tela lê), qualquer que seja o programa.
    let texto =
      resposta.estruturado !== undefined ? JSON.stringify(resposta.estruturado) : resposta.texto;
    if (pedido.prosa) {
      const { texto: limpo, removidos } = posprocessar(
        texto,
        base || pedido.sobreposicaoCom ? { anterior: base || pedido.sobreposicaoCom } : {},
      );
      if (removidos.length > 0) {
        this.opcoes.log?.info(
          { trabalho: trabalho.id, passo: passo.numero, removidos },
          'texto limpo',
        );
      }
      texto = limpo;
    }
    const completo = base ? juntar(base, texto) : texto;

    this.guardarNaMemoria(trabalho.id, passo.numero, completo);
    await gravarTexto(this.caminhoDoTexto(trabalho.id, passo.numero), completo);
    if (resposta.estruturado !== undefined) {
      await gravarTexto(
        join(
          this.pastaDoTrabalho(trabalho.id),
          `passo-${String(passo.numero).padStart(2, '0')}.json`,
        ),
        `${JSON.stringify(resposta.estruturado, null, 2)}\n`,
      );
    }

    passo.estado = 'concluido';
    passo.fim = agoraIso(this.agora());
    passo.palavras = contarPalavras(completo);
    passo.tokens = resposta.tokens;
    await this.salvar(trabalho);

    const cota = this.opcoes.registro.cota(provedor as 'claude' | 'agy' | 'falso');
    await registrarUso(this.opcoes.caminhos.registros, {
      em: agoraIso(this.agora()),
      tarefa: passo.tarefa,
      ...(trabalho.historiaId ? { historia: trabalho.historiaId } : {}),
      provedor: provedor as 'claude' | 'agy' | 'falso',
      modelo: resposta.modeloReal || (passo.modelo ?? ''),
      segundos: resposta.segundos,
      tokens: resposta.tokens,
      resultado: 'ok',
      ...(cota
        ? {
            cota: {
              ...(cota.janelas.find((j) => j.nome === 'cinco_horas')
                ? { cincoHoras: cota.janelas.find((j) => j.nome === 'cinco_horas')?.usado }
                : {}),
              ...(cota.janelas.find((j) => j.nome === 'semana')
                ? { semana: cota.janelas.find((j) => j.nome === 'semana')?.usado }
                : {}),
            },
          }
        : {}),
    }).catch(() => undefined);

    await this.guardarResultado(trabalho);
    this.emitirNoTrabalho(trabalho.id, 'passo-concluido', {
      numero: passo.numero,
      palavras: passo.palavras,
      ...(resposta.estruturado === undefined ? { texto: completo } : {}),
      tokens: resposta.tokens,
      segundos: resposta.segundos,
    });
    this.avisar(trabalho);
  }

  private async registrarFalha(
    trabalho: Trabalho,
    passo: Passo,
    provedor: string,
    modelo: string,
    erro: ErroDeIA,
  ): Promise<void> {
    this.opcoes.log?.info(
      { trabalho: trabalho.id, passo: passo.numero, provedor, modelo, codigo: erro.codigo },
      'chamada de IA não deu certo',
    );
    await registrarUso(this.opcoes.caminhos.registros, {
      em: agoraIso(this.agora()),
      tarefa: passo.tarefa,
      ...(trabalho.historiaId ? { historia: trabalho.historiaId } : {}),
      provedor: provedor as 'claude' | 'agy' | 'falso',
      modelo,
      segundos: 0,
      tokens: { entrada: 0, saida: 0, cacheLido: 0 },
      resultado: erro.codigo,
    }).catch(() => undefined);
  }

  private async guardarPedidoParaConferencia(
    id: string,
    numero: number,
    chamada: Chamada,
  ): Promise<void> {
    const pasta = join(this.opcoes.caminhos.registros, 'pedidos');
    await fs.mkdir(pasta, { recursive: true });
    await gravarTexto(
      join(pasta, `${id}-passo-${String(numero).padStart(2, '0')}.txt`),
      `=== SISTEMA ===\n${chamada.sistema}\n\n=== MENSAGEM ===\n${chamada.mensagem}\n`,
    ).catch(() => undefined);
  }

  private async descartarTextos(trabalho: Trabalho): Promise<void> {
    this.textos.delete(trabalho.id);
    for (const passo of trabalho.passos) {
      if (passo.estado !== 'concluido') {
        await fs
          .rm(this.caminhoDoTexto(trabalho.id, passo.numero), { force: true })
          .catch(() => undefined);
      }
    }
  }

  // ---------------------------------------------------------------- controle

  /** Termina o passo atual e para antes do próximo. Na fila, pausa na hora. */
  async pausar(id: string): Promise<Trabalho> {
    const trabalho = this.exigir(id);
    if (trabalho.estado === 'na_fila') {
      this.tirarDaFila(trabalho);
      await this.terminar(trabalho, 'pausado');
    } else if (trabalho.estado === 'rodando') {
      const execucao = this.execucoes.get(id);
      if (execucao) execucao.pausar = true;
    } else {
      throw new ErroDeEstado('Só dá para pausar um trabalho que está na fila ou rodando.');
    }
    return trabalho;
  }

  /** Encerra o programa na hora e, se pedido, guarda o texto que já chegou. */
  async cancelar(id: string, guardarTexto = true): Promise<Trabalho> {
    const trabalho = this.exigir(id);
    this.limparAgendamento(id);
    if (trabalho.estado === 'rodando') {
      const execucao = this.execucoes.get(id);
      if (execucao) {
        execucao.parada = 'cancelar';
        execucao.guardarTexto = guardarTexto;
        execucao.controle.abort();
        await execucao.fim;
      }
    } else if (
      trabalho.estado === 'na_fila' ||
      trabalho.estado === 'pausado' ||
      trabalho.estado === 'aguardando_decisao' ||
      trabalho.estado === 'interrompido'
    ) {
      this.tirarDaFila(trabalho);
      delete trabalho.decisao;
      if (!guardarTexto) await this.descartarTextos(trabalho);
      await this.terminar(trabalho, 'cancelado');
    } else {
      throw new ErroDeEstado('Este trabalho já terminou.');
    }
    return trabalho;
  }

  /** Recomeça do primeiro passo que não terminou; um passo pela metade segue do texto parcial. */
  async continuar(id: string): Promise<Trabalho> {
    const trabalho = this.exigir(id);
    if (!ESTADOS_QUE_PODEM_CONTINUAR.has(trabalho.estado)) {
      throw new ErroDeEstado('Este trabalho não está parado: não há o que continuar.');
    }
    this.limparAgendamento(id);
    delete trabalho.erro;
    delete trabalho.decisao;
    delete trabalho.agendadoPara;
    delete trabalho.terminadoEm;
    trabalho.estado = 'na_fila';
    for (const passo of trabalho.passos) {
      if (passo.estado !== 'concluido') passo.estado = 'pendente';
    }
    await this.salvar(trabalho);
    this.avisar(trabalho);
    this.enfileirar(trabalho);
    return trabalho;
  }

  /** Responde ao que o trabalho perguntou (a cota acabou: trocar de IA, esperar ou parar). */
  async decidir(id: string, opcao: string): Promise<Trabalho> {
    const trabalho = this.exigir(id);
    if (trabalho.estado !== 'aguardando_decisao' || !trabalho.decisao) {
      throw new ErroDeEstado('Este trabalho não está esperando uma decisão.');
    }
    if (!trabalho.decisao.opcoes.includes(opcao)) {
      throw new ErroDeEstado('Essa opção não existe para este trabalho.');
    }

    if (opcao === 'parar') return this.cancelar(id, true);

    if (opcao === 'esperar') {
      const ate = trabalho.decisao.ate;
      const quando = ate ? Date.parse(ate) : Number.NaN;
      if (Number.isNaN(quando)) throw new ErroDeEstado('Não sei quando a cota renova.');
      trabalho.agendadoPara = ate;
      await this.salvar(trabalho);
      this.avisar(trabalho);
      this.agendar(trabalho.id, quando);
      return trabalho;
    }

    if (opcao.startsWith('trocar:')) {
      const novo = opcao.slice('trocar:'.length);
      trabalho.parametros = { ...trabalho.parametros, modelo: novo };
      return this.continuar(id);
    }
    throw new ErroDeEstado('Essa opção não existe para este trabalho.');
  }

  private agendar(id: string, quando: number): void {
    this.limparAgendamento(id);
    const espera = Math.max(0, quando - this.agora().getTime());
    const temporizador = setTimeout(
      () => {
        this.agendados.delete(id);
        const trabalho = this.trabalhos.get(id);
        if (trabalho?.estado === 'aguardando_decisao')
          void this.continuar(id).catch(() => undefined);
      },
      Math.min(espera, 2 ** 31 - 1),
    );
    temporizador.unref();
    this.agendados.set(id, temporizador);
  }

  private limparAgendamento(id: string): void {
    const temporizador = this.agendados.get(id);
    if (temporizador) clearTimeout(temporizador);
    this.agendados.delete(id);
  }

  private tirarDaFila(trabalho: Trabalho): void {
    const faixa = this.faixas[trabalho.faixa];
    faixa.espera = faixa.espera.filter((id) => id !== trabalho.id);
  }

  private exigir(id: string): Trabalho {
    const trabalho = this.trabalhos.get(id);
    if (!trabalho) throw new ErroDeEstado('Não encontrei esse trabalho.', true);
    return trabalho;
  }

  // ---------------------------------------------------------------- ao ligar e ao desligar

  /**
   * Ao ligar o servidor: o que estava rodando virou "interrompido" (com o texto parcial
   * preservado), o que esperava a vez volta para a fila e os agendamentos são refeitos.
   * Trabalhos terminados há mais de 30 dias são apagados.
   */
  async recuperar(): Promise<void> {
    const nomes = await fs.readdir(this.opcoes.caminhos.trabalhos).catch(() => [] as string[]);
    const limite = this.agora().getTime() - TRINTA_DIAS_EM_MS;

    for (const nome of nomes) {
      if (!/^[a-z0-9]{8}$/.test(nome)) continue;
      const trabalho = await lerJson(this.caminhoDoTrabalho(nome), Trabalho).catch(() => undefined);
      if (!trabalho) continue;

      if (
        ESTADOS_FINAIS.has(trabalho.estado) &&
        trabalho.terminadoEm &&
        Date.parse(trabalho.terminadoEm) < limite
      ) {
        await fs
          .rm(this.pastaDoTrabalho(nome), { recursive: true, force: true })
          .catch(() => undefined);
        continue;
      }
      this.trabalhos.set(trabalho.id, trabalho);

      if (trabalho.estado === 'rodando') {
        trabalho.estado = 'interrompido';
        for (const passo of trabalho.passos) {
          if (passo.estado === 'rodando') passo.estado = 'pendente';
        }
        await this.salvar(trabalho);
      } else if (trabalho.estado === 'aguardando_decisao' && trabalho.agendadoPara) {
        this.agendar(trabalho.id, Date.parse(trabalho.agendadoPara));
      }
    }

    for (const trabalho of this.trabalhos.values()) {
      if (trabalho.estado === 'na_fila') this.enfileirar(trabalho);
    }
  }

  /** Ao desligar: derruba os programas e guarda o texto. O trabalho continua "rodando" no disco e vira "interrompido" ao ligar. */
  async encerrar(): Promise<void> {
    this.encerrando = true;
    for (const temporizador of this.agendados.values()) clearTimeout(temporizador);
    this.agendados.clear();
    const fins: Promise<void>[] = [];
    for (const execucao of this.execucoes.values()) {
      execucao.parada = 'desligar';
      execucao.controle.abort();
      fins.push(execucao.fim);
    }
    await Promise.allSettled(fins);
    for (const conexoes of this.assinantes.values()) for (const conexao of conexoes) conexao.end();
    this.assinantes.clear();
  }

  // ---------------------------------------------------------------- persistência e eventos

  private async salvar(trabalho: Trabalho): Promise<void> {
    await gravarJson(this.caminhoDoTrabalho(trabalho.id), Trabalho, trabalho);
  }

  private avisar(trabalho: Trabalho): void {
    const passo = trabalho.passos.find((item) => item.estado === 'rodando');
    this.opcoes.emitir('trabalho-atualizado', {
      id: trabalho.id,
      estado: trabalho.estado,
      ...(passo ? { passo: passo.numero, rotulo: passo.rotulo } : {}),
    });
    this.opcoes.emitir('dados-alterados', { tipo: 'trabalhos' });
  }

  /** Canal de um trabalho (SSE): começa com o `retrato` e segue com os eventos. */
  async assinar(id: string, resposta: ServerResponse): Promise<boolean> {
    const trabalho = this.trabalhos.get(id);
    if (!trabalho) return false;
    resposta.writeHead(200, {
      ...CABECALHOS_DE_SEGURANCA,
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    resposta.write('retry: 2000\n\n');
    resposta.write(
      `event: retrato\ndata: ${JSON.stringify({ trabalho, textos: await this.textosDe(id) })}\n\n`,
    );
    if (ESTADOS_FINAIS.has(trabalho.estado)) {
      resposta.write(`event: fim\ndata: ${JSON.stringify({ estado: trabalho.estado })}\n\n`);
    }
    let conexoes = this.assinantes.get(id);
    if (!conexoes) {
      conexoes = new Set();
      this.assinantes.set(id, conexoes);
    }
    conexoes.add(resposta);
    resposta.on('close', () => {
      conexoes.delete(resposta);
      if (conexoes.size === 0) this.assinantes.delete(id);
    });
    return true;
  }

  private emitirNoTrabalho(id: string, evento: string, dados: unknown): void {
    const conexoes = this.assinantes.get(id);
    if (!conexoes) return;
    const quadro = `event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`;
    for (const conexao of conexoes) conexao.write(quadro);
  }
}

/** Um pedido que não faz sentido no estado atual do trabalho (vira 409; 404 se `naoEncontrado`). */
export class ErroDeEstado extends Error {
  constructor(
    mensagem: string,
    public readonly naoEncontrado = false,
  ) {
    super(mensagem);
    this.name = 'ErroDeEstado';
  }
}

/** Junta um texto que foi retomado com o que veio depois: um espaço, ou um parágrafo se a quebra já existia. */
export function juntar(base: string, novo: string): string {
  if (base === '') return novo;
  if (novo === '') return base;
  return `${base}${/\n\s*$/.test(base) ? '\n\n' : ' '}${novo.replace(/^\s+/, '')}`;
}

function esperar(ms: number, sinal: AbortSignal): Promise<void> {
  return new Promise((resolver) => {
    if (sinal.aborted) {
      resolver();
      return;
    }
    const temporizador = setTimeout(done, ms);
    const aoAbortar = () => done();
    function done() {
      clearTimeout(temporizador);
      sinal.removeEventListener('abort', aoAbortar);
      resolver();
    }
    sinal.addEventListener('abort', aoAbortar, { once: true });
  });
}
