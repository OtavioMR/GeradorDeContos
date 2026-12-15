import { join } from 'node:path';
import {
  MODELOS,
  modeloPorId,
  type Config,
  type Cota,
  type DiagnosticoDoProvedor,
  type EstadoDasIAs,
  type IdDoModelo,
  type ModeloDoAgy,
  type Provedor,
  type ResultadoDoTesteDeIA,
} from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import { montarPedido } from '../pedidos/montador.ts';
import { registrarUso } from '../registros/uso.ts';
import { ProvedorAgy } from './agy.ts';
import { ProvedorClaude } from './claude.ts';
import { ProvedorFalso, type OpcoesDoFalso } from './falso.ts';
import {
  ErroDeIA,
  LIMITES_PADRAO,
  agoraIso,
  type Chamada,
  type Ouvinte,
  type ProvedorDeIA,
  type Resposta,
} from './provedor.ts';

export interface OpcoesDoRegistro {
  caminhos: Caminhos;
  config: () => Promise<Config>;
  /** Avisa as janelas abertas (`cota-atualizada`, `ia-diagnostico`). */
  emitir: (evento: string, dados: unknown) => void;
  /** A IA de teste só existe no desenvolvimento. */
  desenvolvimento: boolean;
  falso?: OpcoesDoFalso;
  /** Para testes: provedores prontos no lugar dos de verdade. */
  provedores?: Partial<Record<Provedor, ProvedorDeIA>>;
  aviso?: (mensagem: string, dados?: object) => void;
}

/** Os provedores de IA, o que se sabe deles (diagnóstico e cota) e o teste rápido. */
const ORDEM: Provedor[] = ['claude', 'agy', 'falso'];

export class RegistroDeIAs {
  private readonly provedores: Record<Provedor, ProvedorDeIA>;
  private readonly diagnosticos = new Map<Provedor, DiagnosticoDoProvedor>();
  private readonly cotas = new Map<Provedor, Cota>();
  private modelosDoAgy: ModeloDoAgy[] = [];
  private temporizador: NodeJS.Timeout | undefined;

  /** Caminhos dos programas e preferências das Configurações, relidos por `atualizarPreferencias`. */
  private preferencias: { claude?: string | undefined; agy?: string | undefined; apagar: boolean } =
    {
      apagar: true,
    };

  constructor(private readonly opcoes: OpcoesDoRegistro) {
    this.provedores = {
      claude:
        opcoes.provedores?.claude ??
        new ProvedorClaude({
          pastaDeTrabalho: opcoes.caminhos.ia,
          caminho: () => this.preferencias.claude,
        }),
      agy:
        opcoes.provedores?.agy ??
        new ProvedorAgy({
          pastaDeTrabalho: opcoes.caminhos.ia,
          caminho: () => this.preferencias.agy,
          apagarConversas: () => this.preferencias.apagar,
        }),
      falso: opcoes.provedores?.falso ?? new ProvedorFalso(opcoes.falso),
    };
  }

  /** Relê os caminhos e as preferências das Configurações (chamado ao detectar e depois de mudá-las). */
  async atualizarPreferencias(): Promise<void> {
    const config = await this.opcoes.config().catch(() => undefined);
    if (!config) return;
    this.preferencias = {
      claude: config.ia.programas.claude,
      agy: config.ia.programas.agy,
      apagar: config.ia.apagarConversasDoAgy,
    };
  }

  provedor(id: Provedor): ProvedorDeIA {
    if (id === 'falso' && !this.opcoes.desenvolvimento) {
      throw new ErroDeIA('PROGRAMA_NAO_ENCONTRADO', 'A IA de teste só existe no desenvolvimento.');
    }
    return this.provedores[id];
  }

  /** Guarda a cota, avisa as janelas e a devolve. */
  registrarCota(cota: Cota): void {
    this.cotas.set(cota.provedor, cota);
    this.opcoes.emitir('cota-atualizada', cota);
  }

  cota(provedor: Provedor): Cota | undefined {
    return this.cotas.get(provedor);
  }

  /** Em que ponto está a janela de 5 horas do provedor (0 a 1), se já se sabe. */
  usoDaJanelaDeCincoHoras(provedor: Provedor): number | undefined {
    return this.cotas.get(provedor)?.janelas.find((janela) => janela.nome === 'cinco_horas')?.usado;
  }

  modelosDisponiveis(): IdDoModelo[] {
    return MODELOS.filter(
      (modelo) => !modelo.soNoDesenvolvimento || this.opcoes.desenvolvimento,
    ).map((modelo) => modelo.id);
  }

  estado(): EstadoDasIAs {
    return {
      programas: [...this.diagnosticos.values()]
        .filter((diagnostico) => diagnostico.provedor !== 'falso' || this.opcoes.desenvolvimento)
        .sort((a, b) => ORDEM.indexOf(a.provedor) - ORDEM.indexOf(b.provedor)),
      cotas: [...this.cotas.values()].filter(
        (cota) => cota.provedor !== 'falso' || this.opcoes.desenvolvimento,
      ),
      modelosDisponiveis: this.modelosDisponiveis(),
      modelosDoAgy: this.modelosDoAgy,
    };
  }

  /** Detecta os programas e lê as cotas que dá para ler sem gastar nada (`agy usage`). */
  async detectar(): Promise<void> {
    await this.atualizarPreferencias();
    const ids: Provedor[] = this.opcoes.desenvolvimento
      ? ['claude', 'agy', 'falso']
      : ['claude', 'agy'];
    await Promise.all(
      ids.map(async (id) => {
        const diagnostico = await this.provedores[id]
          .diagnosticar()
          .catch((erro: unknown): DiagnosticoDoProvedor => ({
            provedor: id,
            encontrado: false,
            login: 'desconhecido',
            usaPlano: 'desconhecido',
            problema: erro instanceof Error ? erro.message : 'Não consegui verificar.',
            verificadoEm: agoraIso(),
          }));
        this.diagnosticos.set(id, diagnostico);
        this.opcoes.emitir('ia-diagnostico', diagnostico);
      }),
    );
    await this.atualizarCotaDoAgy();
    if (this.diagnosticos.get('agy')?.encontrado) {
      this.modelosDoAgy = await this.provedores.agy.listarModelos().catch(() => []);
    }
  }

  /** Consulta o `agy usage` (não gasta cota). */
  async atualizarCotaDoAgy(): Promise<Cota | null> {
    if (!this.diagnosticos.get('agy')?.encontrado) return null;
    const cota = await this.provedores.agy.consultarCota().catch(() => null);
    if (cota) this.registrarCota(cota);
    return cota;
  }

  /** A cada 10 minutos com a janela aberta (04_ia.md, seção 4.3). */
  iniciarConsultasPeriodicas(janelasAbertas: () => number, intervaloMs = 10 * 60_000): void {
    this.parar();
    this.temporizador = setInterval(() => {
      if (janelasAbertas() > 0) void this.atualizarCotaDoAgy();
    }, intervaloMs);
    this.temporizador.unref();
  }

  parar(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = undefined;
  }

  /** O ouvinte básico: só guarda a cota. */
  ouvinteDeCota(): Pick<Ouvinte, 'aoAtualizarCota'> {
    return { aoAtualizarCota: (cota) => this.registrarCota(cota) };
  }

  /**
   * Testar IAs: uma chamada mínima a cada IA pedida. Confirma que o programa responde, mostra a cota
   * e (no `claude`) confirma que o acesso vem do plano e não de uma chave de API.
   */
  async testar(modelo?: IdDoModelo): Promise<ResultadoDoTesteDeIA[]> {
    const alvos = modelo
      ? [modelo]
      : this.modelosDisponiveis().filter((id) => {
          const provedor = modeloPorId(id)?.provedor;
          // Sem pedido específico, testa a IA principal de cada programa encontrado.
          return id === 'claude-haiku' || id === 'agy-gemini-carbon' || provedor === 'falso';
        });
    const resultados: ResultadoDoTesteDeIA[] = [];
    for (const id of alvos) resultados.push(await this.testarUm(id));
    return resultados;
  }

  private async testarUm(id: IdDoModelo): Promise<ResultadoDoTesteDeIA> {
    const modelo = modeloPorId(id);
    if (!modelo || !this.modelosDisponiveis().includes(id)) {
      return {
        provedor: modelo?.provedor ?? 'falso',
        modelo: id,
        ok: false,
        erro: { codigo: 'DESCONHECIDO', mensagem: 'Essa IA não existe nesta versão do app.' },
      };
    }
    const provedor = this.provedor(modelo.provedor);
    try {
      const pedido = await montarPedido({ tarefa: 'testar_ia', guia: '', regras: [] });
      const chamada: Chamada = {
        modelo: modelo.modelo,
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        esforco: 'baixo',
        limites: { totalMs: 2 * 60_000, semSaidaMs: LIMITES_PADRAO.semSaidaMs },
        pastaDoTrabalho: join(this.opcoes.caminhos.ia, 'teste'),
        palavrasAlvo: 12,
      };
      const resposta: Resposta = await provedor.executar(
        chamada,
        {
          aoReceberTexto: () => undefined,
          aoPensar: () => undefined,
          aoAtualizarCota: (cota) => this.registrarCota(cota),
        },
        new AbortController().signal,
      );
      await registrarUso(this.opcoes.caminhos.registros, {
        em: agoraIso(),
        tarefa: 'testar_ia',
        provedor: modelo.provedor,
        modelo: resposta.modeloReal || modelo.modelo,
        segundos: resposta.segundos,
        tokens: resposta.tokens,
        resultado: 'ok',
      }).catch(() => undefined);

      const diagnostico = this.diagnosticos.get(modelo.provedor);
      if (diagnostico) {
        const atualizado: DiagnosticoDoProvedor = {
          ...diagnostico,
          login: 'ok',
          usaPlano:
            resposta.origemDaChave === undefined || resposta.origemDaChave === 'none'
              ? 'sim'
              : 'nao',
          verificadoEm: agoraIso(),
        };
        delete atualizado.problema;
        this.diagnosticos.set(modelo.provedor, atualizado);
        this.opcoes.emitir('ia-diagnostico', atualizado);
      }
      if (modelo.provedor === 'agy') await this.atualizarCotaDoAgy();

      return {
        provedor: modelo.provedor,
        modelo: id,
        ok: true,
        segundos: resposta.segundos,
        resposta: resposta.texto.trim(),
        modeloReal: resposta.modeloReal,
        ...(resposta.origemDaChave !== undefined ? { origemDaChave: resposta.origemDaChave } : {}),
      };
    } catch (erro) {
      const erroDeIA =
        erro instanceof ErroDeIA
          ? erro
          : new ErroDeIA(
              'DESCONHECIDO',
              erro instanceof Error ? erro.message : 'Falha desconhecida.',
            );
      this.opcoes.aviso?.('teste de IA falhou', { modelo: id, codigo: erroDeIA.codigo });
      const diagnostico = this.diagnosticos.get(modelo.provedor);
      if (diagnostico && erroDeIA.codigo === 'SEM_LOGIN') {
        const atualizado = {
          ...diagnostico,
          login: 'sem_login' as const,
          problema: erroDeIA.message,
        };
        this.diagnosticos.set(modelo.provedor, atualizado);
        this.opcoes.emitir('ia-diagnostico', atualizado);
      }
      return {
        provedor: modelo.provedor,
        modelo: id,
        ok: false,
        erro: { codigo: erroDeIA.codigo, mensagem: erroDeIA.message },
        ...(erroDeIA.codigo === 'USANDO_CHAVE_DE_API' ? { origemDaChave: 'api' } : {}),
      };
    }
  }
}
