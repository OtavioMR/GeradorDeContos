import type { ServerResponse } from 'node:http';
import { CABECALHOS_DE_SEGURANCA } from './seguranca.ts';

/**
 * Canal geral de eventos ao vivo (SSE). Cada janela aberta mantém uma conexão; é assim que o
 * servidor sabe que há alguém usando (02_arquitetura.md, seções 4.3 e 7).
 */
export class CanalDeEventos {
  private readonly conexoes = new Set<ServerResponse>();
  private readonly ouvintes = new Set<() => void>();
  private pulso: NodeJS.Timeout | undefined;

  get quantidade(): number {
    return this.conexoes.size;
  }

  /** Avisa quando alguém entra ou sai. */
  aoMudarPresenca(ouvinte: () => void): void {
    this.ouvintes.add(ouvinte);
  }

  adicionar(resposta: ServerResponse, ola: unknown): void {
    resposta.writeHead(200, {
      ...CABECALHOS_DE_SEGURANCA,
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    resposta.write('retry: 2000\n\n');
    this.escrever(resposta, 'ola', ola);
    this.conexoes.add(resposta);

    this.pulso ??= setInterval(() => {
      for (const conexao of this.conexoes) conexao.write(': ainda aqui\n\n');
    }, 25_000);
    this.pulso.unref();

    const sair = () => {
      if (!this.conexoes.delete(resposta)) return;
      if (this.conexoes.size === 0 && this.pulso) {
        clearInterval(this.pulso);
        this.pulso = undefined;
      }
      this.avisarPresenca();
    };
    resposta.on('close', sair);
    this.avisarPresenca();
  }

  emitir(evento: string, dados: unknown): void {
    for (const conexao of this.conexoes) this.escrever(conexao, evento, dados);
  }

  /** Fecha todas as conexões (ao desligar o servidor). */
  encerrar(): void {
    for (const conexao of this.conexoes) conexao.end();
    this.conexoes.clear();
    if (this.pulso) clearInterval(this.pulso);
    this.pulso = undefined;
  }

  private escrever(resposta: ServerResponse, evento: string, dados: unknown): void {
    resposta.write(`event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`);
  }

  private avisarPresenca(): void {
    for (const ouvinte of this.ouvintes) ouvinte();
  }
}
