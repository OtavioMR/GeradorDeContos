import {
  CAPITULOS_PADRAO_DA_SERIE,
  Historia as EsquemaDaHistoria,
  camposQueAIaDecide,
  esquemaDeDecisoes,
  passosDoPlanejamento,
  valorDaDecisao,
  RITMO_PADRAO,
  TAMANHO_PADRAO,
  type Acontecimento,
  type Escolha,
  type GrupoDeTarefa,
  type Historia,
  type IdDoModelo,
  type MudancaDeHistoria,
  type PassoDoNovoConto,
  type RitmoDoPlanejamento,
  type Tamanho,
} from '@gc/compartilhado';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { chamar } from '../../dados/cliente.ts';
import { executarTarefa } from '../../dados/tarefas.ts';
import { mudarEscolhas, mudarHistoria } from '../../dados/historias.ts';

export interface PersonagemSimples {
  nome: string;
  descricao: string;
}

/** O planejamento como a tela o enxerga enquanto edita (a cópia do servidor é a de `Historia`). */
export interface Rascunho {
  tipo: 'conto' | 'serie';
  titulo: string;
  premissa: string;
  personagens: PersonagemSimples[];
  /** "A IA cria os coadjuvantes que faltarem". */
  iaCria: boolean;
  /** Rápido ou Completo; sem nada gravado, `RITMO_PADRAO`. */
  ritmo: RitmoDoPlanejamento;
  /** Os grandes acontecimentos da rodada 5. */
  acontecimentos: Acontecimento[];
  escolhas: Record<string, Escolha>;
  tamanho: Tamanho;
  capitulosPlanejados: number;
  tamanhoPorCapitulo: Record<string, Tamanho>;
  /** Só a IA de escrita é escolhida no passo "Tamanho e IA" / "Formato". */
  ia: Partial<Record<GrupoDeTarefa, IdDoModelo>>;
  passo: PassoDoNovoConto;
}

export type EstadoDoSalvamento = 'salvo' | 'pendente' | 'salvando' | 'erro';

type ChaveSimples = Exclude<keyof Rascunho, 'escolhas'>;

/** O "Decide por mim" de todas as escolhas que ainda esperam a IA (passo Resumo). */
export type DecisaoDasEscolhas =
  | { estado: 'pronto' }
  | { estado: 'decidindo'; quantas: number }
  | { estado: 'erro'; mensagem: string };

interface Retrato {
  rascunho: Rascunho;
  estado: EstadoDoSalvamento;
  decisao: DecisaoDasEscolhas;
}

const ESPERA_DO_SALVAMENTO_EM_MS = 800;
const ESPERA_DE_NOVA_TENTATIVA_EM_MS = 3000;

/** O passo certo para o tipo e ritmo: um passo que não existe nele volta ao primeiro. */
export function passoDoRitmo(
  ritmo: RitmoDoPlanejamento,
  passo: PassoDoNovoConto,
  tipo: 'conto' | 'serie' = 'conto',
) {
  const passos = passosDoPlanejamento(tipo, ritmo);
  return passos.includes(passo) ? passo : (passos[0] ?? 'premissa');
}

/** O passo anterior e o próximo dentro do ritmo (`undefined` na primeira e na última ponta). */
export function vizinhosDoPasso(
  ritmo: RitmoDoPlanejamento,
  passo: PassoDoNovoConto,
  tipo: 'conto' | 'serie' = 'conto',
) {
  const passos = passosDoPlanejamento(tipo, ritmo);
  const indice = passos.indexOf(passo);
  return { anterior: passos[indice - 1], proximo: passos[indice + 1] };
}

export function rascunhoDe(
  historia: Historia | undefined,
  tipoInicial: 'conto' | 'serie' = 'conto',
): Rascunho {
  const tipo = historia?.tipo ?? tipoInicial;
  const ritmo = historia?.rascunhoDoPassoAPasso?.ritmo ?? RITMO_PADRAO;
  return {
    tipo,
    titulo: historia?.titulo ?? '',
    premissa: historia?.premissa.valor ?? '',
    personagens: historia?.personagensSimples ?? [],
    iaCria: historia?.rascunhoDoPassoAPasso?.iaCriaPersonagens ?? false,
    ritmo,
    acontecimentos: historia?.acontecimentos ?? [],
    escolhas: historia?.escolhas ?? {},
    tamanho: historia?.tamanho ?? TAMANHO_PADRAO,
    capitulosPlanejados: historia?.serie?.capitulosPlanejados ?? CAPITULOS_PADRAO_DA_SERIE,
    tamanhoPorCapitulo: historia?.serie?.tamanhoPorCapitulo ?? {},
    ia: historia?.ia ?? {},
    passo: passoDoRitmo(ritmo, historia?.rascunhoDoPassoAPasso?.passo ?? 'premissa', tipo),
  };
}

/**
 * O planejamento em edição, fora do React para a gravação não depender de quando a tela se
 * redesenha. Tudo salva sozinho (05_interface.md, seção 8.1): cliques na hora, texto 800 ms depois
 * de parar de digitar, e ao sair da tela ou esconder a janela. A história só é criada no servidor
 * na primeira mudança, para abrir "Novo conto" e sair não deixar rascunho vazio.
 */
export class ControladorDoRascunho {
  private retrato: Retrato;
  private id: string | undefined;
  private chavesSujas = new Set<ChaveSimples>();
  private camposSujos = new Set<string>();
  private cadeia: Promise<void> = Promise.resolve();
  private temporizador: ReturnType<typeof setTimeout> | undefined;
  private readonly ouvintes = new Set<() => void>();
  private decidindo = false;
  /** Avisa que a história acabou de nascer no servidor (para o endereço ganhar o id). */
  private aoCriar: (id: string) => void;

  constructor(
    inicial: Historia | undefined,
    aoCriar: (id: string) => void,
    tipoInicial: 'conto' | 'serie' = 'conto',
  ) {
    this.retrato = {
      rascunho: rascunhoDe(inicial, tipoInicial),
      estado: 'salvo',
      decisao: { estado: 'pronto' },
    };
    this.id = inicial?.id;
    this.aoCriar = aoCriar;
  }

  definirAoCriar(aoCriar: (id: string) => void): void {
    this.aoCriar = aoCriar;
  }

  assinar = (ouvinte: () => void): (() => void) => {
    this.ouvintes.add(ouvinte);
    return () => this.ouvintes.delete(ouvinte);
  };

  obter = (): Retrato => this.retrato;

  idDaHistoria = (): string | undefined => this.id;

  private publicar(parcial: Partial<Retrato>): void {
    this.retrato = { ...this.retrato, ...parcial };
    for (const ouvinte of this.ouvintes) ouvinte();
  }

  private agendar(naHora: boolean): void {
    if (this.retrato.estado !== 'salvando') this.publicar({ estado: 'pendente' });
    clearTimeout(this.temporizador);
    if (naHora) void this.salvarAgora();
    else {
      this.temporizador = setTimeout(() => void this.salvarAgora(), ESPERA_DO_SALVAMENTO_EM_MS);
    }
  }

  /** Muda uma ou mais partes. `naHora`: grava já (cliques); sem ele, espera parar de digitar. */
  mudar = (parte: Partial<Omit<Rascunho, 'escolhas'>>, naHora = false): void => {
    this.publicar({ rascunho: { ...this.retrato.rascunho, ...parte } });
    for (const chave of Object.keys(parte) as ChaveSimples[]) this.chavesSujas.add(chave);
    this.agendar(naHora);
  };

  mudarEscolha = (campo: string, escolha: Escolha, naHora = true): void => {
    this.mudarVariasEscolhas({ [campo]: escolha }, naHora);
  };

  /** Várias escolhas de uma vez (o resultado do "Decide por mim" de todas). */
  mudarVariasEscolhas = (novas: Record<string, Escolha>, naHora = true): void => {
    const { rascunho } = this.retrato;
    this.publicar({ rascunho: { ...rascunho, escolhas: { ...rascunho.escolhas, ...novas } } });
    for (const campo of Object.keys(novas)) this.camposSujos.add(campo);
    this.agendar(naHora);
  };

  /** Grava o que está pendente, uma gravação de cada vez. Nunca rejeita. */
  salvarAgora = (): Promise<void> => {
    clearTimeout(this.temporizador);
    this.cadeia = this.cadeia.then(() => this.gravar());
    return this.cadeia;
  };

  /**
   * Grava tudo e devolve o id da história (criando-a, se ainda não existe). As tarefas de IA leem
   * a história no servidor, então precisam disto antes de começar.
   */
  garantirSalvo = async (): Promise<string> => {
    if (!this.id) this.chavesSujas.add('premissa');
    await this.salvarAgora();
    if (!this.id) throw new Error('Não consegui salvar o planejamento.');
    return this.id;
  };

  private async gravar(): Promise<void> {
    if (this.chavesSujas.size === 0 && this.camposSujos.size === 0) {
      if (this.retrato.estado !== 'erro') this.publicar({ estado: 'salvo' });
      return;
    }
    const chaves = this.chavesSujas;
    const campos = this.camposSujos;
    this.chavesSujas = new Set();
    this.camposSujos = new Set();
    this.publicar({ estado: 'salvando' });
    const r = this.retrato.rascunho;
    try {
      if (!this.id) {
        const criada = await chamar('/api/historias', {
          metodo: 'POST',
          corpo: {
            tipo: r.tipo,
            ...(r.tipo === 'serie' ? { capitulosPlanejados: r.capitulosPlanejados } : {}),
          },
          esquema: EsquemaDaHistoria,
        });
        this.id = criada.id;
        this.aoCriar(criada.id);
      }
      const mudanca: MudancaDeHistoria = {};
      if (chaves.has('titulo')) mudanca.titulo = r.titulo;
      if (chaves.has('premissa')) mudanca.premissa = { valor: r.premissa, origem: 'eu' };
      if (chaves.has('personagens')) mudanca.personagensSimples = r.personagens;
      if (chaves.has('tamanho')) mudanca.tamanho = r.tamanho;
      if (
        r.tipo === 'serie' &&
        (chaves.has('capitulosPlanejados') || chaves.has('tamanhoPorCapitulo'))
      ) {
        const excecoes = Object.entries(r.tamanhoPorCapitulo).filter(
          ([numero]) => Number(numero) <= r.capitulosPlanejados,
        );
        mudanca.serie = {
          capitulosPlanejados: r.capitulosPlanejados,
          ...(excecoes.length > 0 ? { tamanhoPorCapitulo: Object.fromEntries(excecoes) } : {}),
        };
      }
      if (chaves.has('ia')) mudanca.ia = r.ia;
      if (chaves.has('acontecimentos')) mudanca.acontecimentos = r.acontecimentos;
      if (chaves.has('passo') || chaves.has('iaCria') || chaves.has('ritmo')) {
        mudanca.rascunhoDoPassoAPasso = {
          passo: r.passo,
          iaCriaPersonagens: r.iaCria,
          ritmo: r.ritmo,
        };
      }
      if (Object.keys(mudanca).length > 0) await mudarHistoria(this.id, mudanca);
      if (campos.size > 0) {
        await mudarEscolhas(
          this.id,
          Object.fromEntries([...campos].map((campo) => [campo, r.escolhas[campo] ?? null])),
        );
      }
      // Se deu tempo de mudar mais durante a gravação, o que ficou pendente segue na fila.
      this.publicar({
        estado: this.chavesSujas.size + this.camposSujos.size > 0 ? 'pendente' : 'salvo',
      });
    } catch {
      // Devolve o que não foi gravado e tenta de novo daqui a pouco.
      for (const chave of chaves) this.chavesSujas.add(chave);
      for (const campo of campos) this.camposSujos.add(campo);
      this.publicar({ estado: 'erro' });
      clearTimeout(this.temporizador);
      this.temporizador = setTimeout(() => void this.salvarAgora(), ESPERA_DE_NOVA_TENTATIVA_EM_MS);
    }
  }

  /**
   * Decide de uma vez tudo o que ainda está em "A IA decide" e guarda o resultado nas escolhas
   * (05_interface.md, seção 6.3, passo 5). Só uma decisão por vez.
   */
  decidirPendentes = async (): Promise<void> => {
    if (this.decidindo) return;
    const campos = camposQueAIaDecide(this.retrato.rascunho.escolhas);
    if (campos.length === 0) {
      this.publicar({ decisao: { estado: 'pronto' } });
      return;
    }
    this.decidindo = true;
    this.publicar({ decisao: { estado: 'decidindo', quantas: campos.length } });
    try {
      const id = await this.garantirSalvo();
      const resposta = (await executarTarefa(
        {
          tarefa: 'decidir_por_mim',
          historiaId: id,
          parametros: { campos: campos.map((campo) => campo.id) },
        },
        esquemaDeDecisoes(campos),
      )) as { decisoes: Record<string, { valor: unknown; justificativa: string }> };
      const novas: Record<string, Escolha> = {};
      for (const campo of campos) {
        const decisao = resposta.decisoes[campo.id];
        if (decisao) {
          novas[campo.id] = {
            valor: valorDaDecisao(decisao.valor),
            origem: 'ia',
            justificativa: decisao.justificativa,
          };
        }
      }
      this.mudarVariasEscolhas(novas);
      this.publicar({ decisao: { estado: 'pronto' } });
    } catch (falha) {
      this.publicar({
        decisao: {
          estado: 'erro',
          mensagem: falha instanceof Error ? falha.message : 'A IA não conseguiu responder agora.',
        },
      });
    } finally {
      this.decidindo = false;
    }
  };

  parar(): void {
    clearTimeout(this.temporizador);
  }
}

export function useRascunho(
  inicial: Historia | undefined,
  aoCriar: (id: string) => void,
  tipoInicial: 'conto' | 'serie' = 'conto',
) {
  const [controlador] = useState(() => new ControladorDoRascunho(inicial, aoCriar, tipoInicial));
  const retrato = useSyncExternalStore(controlador.assinar, controlador.obter);

  useEffect(() => {
    controlador.definirAoCriar(aoCriar);
  }, [controlador, aoCriar]);

  // Ao sair da tela, fechar a janela ou esconder o app, guarda o que ainda não foi salvo.
  useEffect(() => {
    const guardar = () => void controlador.salvarAgora();
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden') guardar();
    };
    window.addEventListener('pagehide', guardar);
    document.addEventListener('visibilitychange', aoEsconder);
    return () => {
      window.removeEventListener('pagehide', guardar);
      document.removeEventListener('visibilitychange', aoEsconder);
      guardar();
      controlador.parar();
    };
  }, [controlador]);

  const { rascunho } = retrato;
  const { anterior, proximo } = vizinhosDoPasso(rascunho.ritmo, rascunho.passo, rascunho.tipo);

  return {
    rascunho,
    /** O passo da tela: sem premissa só a premissa faz sentido. */
    passoAtual: rascunho.premissa.trim() === '' ? ('premissa' as const) : rascunho.passo,
    anterior,
    proximo,
    irPara: (passo: PassoDoNovoConto) => controlador.mudar({ passo }, true),
    estado: retrato.estado,
    decisao: retrato.decisao,
    decidirPendentes: controlador.decidirPendentes,
    mudar: controlador.mudar,
    mudarEscolha: controlador.mudarEscolha,
    mudarEscolhas: controlador.mudarVariasEscolhas,
    garantirSalvo: controlador.garantirSalvo,
    salvarAgora: controlador.salvarAgora,
    idDaHistoria: controlador.idDaHistoria,
  };
}

export type ControleDoRascunho = ReturnType<typeof useRascunho>;
