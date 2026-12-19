import type {
  Escolha,
  ExemploDeFala,
  MudancaDePersonagem,
  NestaHistoria,
  Personagem,
  Relacao,
} from '@gc/compartilhado';
import { useEffect, useState, useSyncExternalStore } from 'react';

export type EstadoDoSalvamento = 'salvo' | 'pendente' | 'salvando' | 'erro';

/** O que a ficha mostra enquanto eu edito (a cópia do servidor é a de `Personagem`). */
export interface DadosDaFicha {
  campos: Record<string, Escolha>;
  relacoes: Relacao[];
  /** Uma linha sobre quem é (vazia quando não tem). */
  resumo: string;
  exemplosDeFala: ExemploDeFala[];
  inspiradoEmMim: boolean;
  /** Só na cópia de uma história. */
  nestaHistoria: NestaHistoria | undefined;
}

interface Retrato {
  dados: DadosDaFicha;
  estado: EstadoDoSalvamento;
}

const ESPERA_DO_SALVAMENTO_EM_MS = 800;
const ESPERA_DE_NOVA_TENTATIVA_EM_MS = 3000;

/**
 * A ficha em edição, fora do React para a gravação não depender de quando a tela se redesenha.
 * Tudo salva sozinho (05_interface.md, seção 8.1): cliques na hora, texto 800 ms depois de parar de
 * digitar e ao sair do campo. Só o que mudou vai para o servidor.
 */
export class ControladorDaFicha {
  private retrato: Retrato;
  private camposSujos = new Set<string>();
  private relacoesSujas = false;
  private resumoSujo = false;
  private exemplosSujos = false;
  private inspiradoSujo = false;
  private nestaSuja = false;
  private cadeia: Promise<void> = Promise.resolve();
  private temporizador: ReturnType<typeof setTimeout> | undefined;
  private abandonado = false;
  private readonly ouvintes = new Set<() => void>();

  constructor(
    inicial: Personagem,
    private readonly gravar: (mudanca: MudancaDePersonagem) => Promise<unknown>,
  ) {
    this.retrato = {
      dados: {
        campos: inicial.campos,
        relacoes: inicial.relacoes,
        resumo: inicial.resumo ?? '',
        exemplosDeFala: inicial.exemplosDeFala ?? [],
        inspiradoEmMim: inicial.inspiradoEmMim,
        nestaHistoria: inicial.nestaHistoria,
      },
      estado: 'salvo',
    };
  }

  assinar = (ouvinte: () => void): (() => void) => {
    this.ouvintes.add(ouvinte);
    return () => this.ouvintes.delete(ouvinte);
  };

  obter = (): Retrato => this.retrato;

  private publicar(parcial: Partial<Retrato>): void {
    this.retrato = { ...this.retrato, ...parcial };
    for (const ouvinte of this.ouvintes) ouvinte();
  }

  private mudarDados(parcial: Partial<DadosDaFicha>, naHora: boolean): void {
    this.publicar({ dados: { ...this.retrato.dados, ...parcial } });
    if (this.retrato.estado !== 'salvando') this.publicar({ estado: 'pendente' });
    clearTimeout(this.temporizador);
    if (naHora) void this.salvarAgora();
    else {
      this.temporizador = setTimeout(() => void this.salvarAgora(), ESPERA_DO_SALVAMENTO_EM_MS);
    }
  }

  /** Muda vários campos de uma vez. `null` esvazia o campo. */
  mudarCampos = (novos: Record<string, Escolha | null>, naHora: boolean): void => {
    const campos = { ...this.retrato.dados.campos };
    for (const [id, escolha] of Object.entries(novos)) {
      if (escolha === null) delete campos[id];
      else campos[id] = escolha;
      this.camposSujos.add(id);
    }
    this.mudarDados({ campos }, naHora);
  };

  mudarCampo = (id: string, escolha: Escolha | null, naHora: boolean): void =>
    this.mudarCampos({ [id]: escolha }, naHora);

  mudarRelacoes = (relacoes: Relacao[], naHora: boolean): void => {
    this.relacoesSujas = true;
    this.mudarDados({ relacoes }, naHora);
  };

  mudarResumo = (resumo: string, naHora: boolean): void => {
    this.resumoSujo = true;
    this.mudarDados({ resumo }, naHora);
  };

  mudarExemplosDeFala = (exemplosDeFala: ExemploDeFala[], naHora: boolean): void => {
    this.exemplosSujos = true;
    this.mudarDados({ exemplosDeFala }, naHora);
  };

  mudarInspiradoEmMim = (inspiradoEmMim: boolean): void => {
    this.inspiradoSujo = true;
    this.mudarDados({ inspiradoEmMim }, true);
  };

  mudarNestaHistoria = (parcial: Partial<NestaHistoria>, naHora: boolean): void => {
    this.nestaSuja = true;
    this.mudarDados(
      {
        nestaHistoria: {
          estadoEmocional: '',
          oQueSabe: '',
          oQueEsconde: '',
          oQueMudou: '',
          ...this.retrato.dados.nestaHistoria,
          ...parcial,
        },
      },
      naHora,
    );
  };

  /** Grava o que está pendente, uma gravação de cada vez. Nunca rejeita. */
  salvarAgora = (): Promise<void> => {
    clearTimeout(this.temporizador);
    this.cadeia = this.cadeia.then(() => this.enviar());
    return this.cadeia;
  };

  private async enviar(): Promise<void> {
    const nada =
      this.camposSujos.size === 0 &&
      !this.relacoesSujas &&
      !this.resumoSujo &&
      !this.exemplosSujos &&
      !this.inspiradoSujo &&
      !this.nestaSuja;
    if (this.abandonado || nada) {
      if (this.retrato.estado !== 'erro' || this.abandonado) this.publicar({ estado: 'salvo' });
      return;
    }
    const campos = this.camposSujos;
    const { relacoesSujas, resumoSujo, exemplosSujos, inspiradoSujo, nestaSuja } = this;
    this.camposSujos = new Set();
    this.relacoesSujas = false;
    this.resumoSujo = false;
    this.exemplosSujos = false;
    this.inspiradoSujo = false;
    this.nestaSuja = false;
    this.publicar({ estado: 'salvando' });
    const { dados } = this.retrato;
    const mudanca: MudancaDePersonagem = {};
    if (campos.size > 0) {
      mudanca.campos = Object.fromEntries([...campos].map((id) => [id, dados.campos[id] ?? null]));
    }
    if (relacoesSujas) mudanca.relacoes = dados.relacoes;
    if (resumoSujo) mudanca.resumo = dados.resumo;
    if (exemplosSujos) mudanca.exemplosDeFala = dados.exemplosDeFala;
    if (inspiradoSujo) mudanca.inspiradoEmMim = dados.inspiradoEmMim;
    if (nestaSuja && dados.nestaHistoria) mudanca.nestaHistoria = dados.nestaHistoria;
    try {
      await this.gravar(mudanca);
      const pendente =
        this.camposSujos.size > 0 ||
        this.relacoesSujas ||
        this.resumoSujo ||
        this.exemplosSujos ||
        this.inspiradoSujo ||
        this.nestaSuja;
      this.publicar({ estado: pendente ? 'pendente' : 'salvo' });
    } catch {
      // Devolve o que não foi gravado e tenta de novo daqui a pouco.
      for (const id of campos) this.camposSujos.add(id);
      this.relacoesSujas ||= relacoesSujas;
      this.resumoSujo ||= resumoSujo;
      this.exemplosSujos ||= exemplosSujos;
      this.inspiradoSujo ||= inspiradoSujo;
      this.nestaSuja ||= nestaSuja;
      this.publicar({ estado: 'erro' });
      clearTimeout(this.temporizador);
      this.temporizador = setTimeout(() => void this.salvarAgora(), ESPERA_DE_NOVA_TENTATIVA_EM_MS);
    }
  }

  /** O personagem saiu da galeria ou da história: o que estava pendente não vale mais. */
  abandonar(): void {
    this.abandonado = true;
    clearTimeout(this.temporizador);
  }

  parar(): void {
    clearTimeout(this.temporizador);
  }
}

export function useFicha(
  inicial: Personagem,
  gravar: (mudanca: MudancaDePersonagem) => Promise<unknown>,
) {
  const [controlador] = useState(() => new ControladorDaFicha(inicial, gravar));
  const retrato = useSyncExternalStore(controlador.assinar, controlador.obter);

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

  return { ...retrato, controlador };
}

export type ControleDaFicha = ReturnType<typeof useFicha>;
