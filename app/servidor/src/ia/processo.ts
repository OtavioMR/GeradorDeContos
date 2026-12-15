import { spawn } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { ErroDeIA } from './provedor.ts';

const TAMANHO_DO_STDERR = 4096;

export interface OpcoesDoProcesso {
  executavel: string;
  argumentos: string[];
  /** Vai pela entrada do programa, em UTF-8, e a entrada é fechada em seguida. */
  entrada?: string;
  cwd: string;
  env: NodeJS.ProcessEnv;
  limites?: { totalMs: number; semSaidaMs: number };
  sinal?: AbortSignal;
  /** Cada linha da saída, sem a quebra. */
  aoLinha?: (linha: string) => void;
}

export type MotivoDoFim = 'fim' | 'tempo_total' | 'sem_saida' | 'cancelado';

export interface ResultadoDoProcesso {
  codigo: number | null;
  motivo: MotivoDoFim;
  /** Os últimos 4 KB do stderr, para diagnóstico. */
  stderr: string;
}

/** Encerra o programa e tudo o que ele ligou (`taskkill /T /F` no Windows). */
export function encerrarArvore(pid: number): void {
  if (process.platform === 'win32') {
    const matador = spawn('taskkill', ['/PID', String(pid), '/T', '/F'], {
      windowsHide: true,
      shell: false,
      stdio: 'ignore',
    });
    matador.on('error', () => undefined);
  } else {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // já tinha terminado
    }
  }
}

/**
 * Roda um programa sem passar pelo terminal (`shell: false`, sempre). A saída é lida com
 * `StringDecoder`, que não quebra letra acentuada dividida entre dois pedaços (04_ia.md, seção 7).
 */
export function rodarProcesso(opcoes: OpcoesDoProcesso): Promise<ResultadoDoProcesso> {
  return new Promise((resolver, rejeitar) => {
    if (opcoes.sinal?.aborted) {
      resolver({ codigo: null, motivo: 'cancelado', stderr: '' });
      return;
    }

    const filho = spawn(opcoes.executavel, opcoes.argumentos, {
      cwd: opcoes.cwd,
      env: opcoes.env,
      windowsHide: true,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let motivo: MotivoDoFim = 'fim';
    let terminou = false;
    let pendente = '';
    let stderr = '';
    const decodificador = new StringDecoder('utf8');
    const decodificadorDoErro = new StringDecoder('utf8');

    let cronometroTotal: NodeJS.Timeout | undefined;
    let cronometroSemSaida: NodeJS.Timeout | undefined;

    const parar = (porque: MotivoDoFim) => {
      if (terminou || motivo !== 'fim') return;
      motivo = porque;
      if (filho.pid !== undefined) encerrarArvore(filho.pid);
    };

    const rearmarSemSaida = () => {
      if (!opcoes.limites) return;
      if (cronometroSemSaida) clearTimeout(cronometroSemSaida);
      cronometroSemSaida = setTimeout(() => parar('sem_saida'), opcoes.limites.semSaidaMs);
    };

    const entregar = (linha: string) => {
      const limpa = linha.endsWith('\r') ? linha.slice(0, -1) : linha;
      if (limpa.length > 0) opcoes.aoLinha?.(limpa);
    };

    const aoSinal = () => parar('cancelado');
    opcoes.sinal?.addEventListener('abort', aoSinal, { once: true });

    const limpar = () => {
      if (cronometroTotal) clearTimeout(cronometroTotal);
      if (cronometroSemSaida) clearTimeout(cronometroSemSaida);
      opcoes.sinal?.removeEventListener('abort', aoSinal);
    };

    if (opcoes.limites) {
      cronometroTotal = setTimeout(() => parar('tempo_total'), opcoes.limites.totalMs);
      rearmarSemSaida();
    }

    filho.stdout.on('data', (pedaco: Buffer) => {
      rearmarSemSaida();
      pendente += decodificador.write(pedaco);
      let indice = pendente.indexOf('\n');
      while (indice >= 0) {
        entregar(pendente.slice(0, indice));
        pendente = pendente.slice(indice + 1);
        indice = pendente.indexOf('\n');
      }
    });

    filho.stderr.on('data', (pedaco: Buffer) => {
      stderr = (stderr + decodificadorDoErro.write(pedaco)).slice(-TAMANHO_DO_STDERR);
    });

    filho.on('error', (erro: NodeJS.ErrnoException) => {
      terminou = true;
      limpar();
      if (erro.code === 'ENOENT') {
        rejeitar(
          new ErroDeIA('PROGRAMA_NAO_ENCONTRADO', `Não encontrei o programa ${opcoes.executavel}.`),
        );
      } else {
        rejeitar(erro);
      }
    });

    filho.on('close', (codigo) => {
      terminou = true;
      limpar();
      pendente += decodificador.end();
      if (pendente.length > 0) entregar(pendente);
      resolver({ codigo, motivo, stderr: stderr + decodificadorDoErro.end() });
    });

    // Se o programa fechar a entrada antes de ler tudo (EPIPE), o resultado vem do `close`.
    filho.stdin.on('error', () => undefined);
    if (opcoes.entrada !== undefined) filho.stdin.write(Buffer.from(opcoes.entrada, 'utf8'));
    filho.stdin.end();
  });
}

export interface SaidaCurta {
  codigo: number | null;
  texto: string;
  stderr: string;
  motivo: MotivoDoFim;
}

/** Roda um comando curto (`--version`, `usage`, `models`) e junta tudo o que ele escreveu. */
export async function rodarComandoCurto(
  executavel: string,
  argumentos: string[],
  opcoes: { cwd: string; env: NodeJS.ProcessEnv; tempoMs?: number; sinal?: AbortSignal },
): Promise<SaidaCurta> {
  const linhas: string[] = [];
  const tempo = opcoes.tempoMs ?? 30_000;
  const resultado = await rodarProcesso({
    executavel,
    argumentos,
    cwd: opcoes.cwd,
    env: opcoes.env,
    limites: { totalMs: tempo, semSaidaMs: tempo },
    ...(opcoes.sinal ? { sinal: opcoes.sinal } : {}),
    aoLinha: (linha) => linhas.push(linha),
  });
  return {
    codigo: resultado.codigo,
    texto: linhas.join('\n'),
    stderr: resultado.stderr,
    motivo: resultado.motivo,
  };
}

/** A última linha não vazia de um texto: onde os programas costumam dizer o que deu errado. */
export function ultimaLinha(texto: string): string {
  return texto.trim().split(/\r?\n/).filter(Boolean).at(-1)?.slice(0, 300) ?? 'sem detalhes';
}
