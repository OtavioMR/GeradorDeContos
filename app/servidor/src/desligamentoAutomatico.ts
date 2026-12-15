export interface OpcoesDoDesligamento {
  /** Quanto esperar sem nenhuma janela e sem geração rodando. Padrão: 5 minutos. */
  esperaMs: number;
  janelasAbertas: () => number;
  /** Há geração rodando ou na fila? Enquanto houver, o servidor não conta o tempo. */
  trabalhando: () => boolean;
  aoDesligar: () => void;
}

export const CINCO_MINUTOS_EM_MS = 5 * 60_000;

/**
 * Sem nenhuma janela e sem geração rodando, espera 5 minutos e desliga (02_arquitetura.md, 4.3).
 * Com geração rodando, espera ela terminar e só então conta os 5 minutos.
 * Chame `reavaliar()` quando uma janela entrar ou sair e quando um trabalho mudar de estado.
 */
export class DesligamentoAutomatico {
  private cronometro: NodeJS.Timeout | undefined;

  constructor(private readonly opcoes: OpcoesDoDesligamento) {}

  reavaliar(): void {
    const ocioso = this.opcoes.janelasAbertas() === 0 && !this.opcoes.trabalhando();
    if (!ocioso) {
      this.parar();
      return;
    }
    if (this.cronometro) return;
    this.cronometro = setTimeout(() => {
      this.cronometro = undefined;
      // Confere de novo: algo pode ter mudado sem avisar.
      if (this.opcoes.janelasAbertas() === 0 && !this.opcoes.trabalhando()) {
        this.opcoes.aoDesligar();
      } else {
        this.reavaliar();
      }
    }, this.opcoes.esperaMs);
    this.cronometro.unref();
  }

  parar(): void {
    if (this.cronometro) clearTimeout(this.cronometro);
    this.cronometro = undefined;
  }

  get contando(): boolean {
    return this.cronometro !== undefined;
  }
}
