import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import type { Cota, DiagnosticoDoProvedor, ModeloDoAgy } from '@gc/compartilhado';
import { ambienteSemChaveDeApi, localizarPrograma } from './ambiente.ts';
import { LeitorDoClaude } from './leitorDoClaude.ts';
import { rodarComandoCurto, rodarProcesso, ultimaLinha } from './processo.ts';
import {
  ESFORCO_DO_CLAUDE,
  ErroDeIA,
  agoraIso,
  type Chamada,
  type Ouvinte,
  type ProvedorDeIA,
  type Resposta,
} from './provedor.ts';

export interface OpcoesDoClaude {
  /** Pasta vazia onde o programa roda (`<dados>/.ia`). */
  pastaDeTrabalho: string;
  /** Caminho das Configurações, se houver. */
  caminho: () => string | undefined;
}

/** Os argumentos do `claude` (04_ia.md, seção 3.1). Nunca `--bare`: esse modo só aceita chave de API. */
export function argumentosDoClaude(chamada: Chamada, arquivoDeSistema: string): string[] {
  const argumentos = [
    '-p',
    '--safe-mode',
    '--model',
    chamada.modelo,
    '--tools',
    '',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--permission-prompts',
    'none',
    '--output-format',
    'stream-json',
    '--include-partial-messages',
    '--verbose',
    '--system-prompt-file',
    arquivoDeSistema,
  ];
  if (chamada.esquema) argumentos.push('--json-schema', JSON.stringify(chamada.esquema));
  if (chamada.esforco) argumentos.push('--effort', ESFORCO_DO_CLAUDE[chamada.esforco]);
  return argumentos;
}

export class ProvedorClaude implements ProvedorDeIA {
  readonly id = 'claude' as const;

  constructor(private readonly opcoes: OpcoesDoClaude) {}

  private executavel(): string | undefined {
    return localizarPrograma('claude', this.opcoes.caminho());
  }

  async diagnosticar(): Promise<DiagnosticoDoProvedor> {
    const caminho = this.executavel();
    const base = { provedor: 'claude' as const, verificadoEm: agoraIso() };
    if (!caminho) {
      return {
        ...base,
        encontrado: false,
        login: 'desconhecido',
        usaPlano: 'desconhecido',
        problema: 'Não encontrei o programa claude. Instale o Claude Code ou informe o caminho.',
      };
    }
    const saida = await rodarComandoCurto(caminho, ['--version'], {
      cwd: this.opcoes.pastaDeTrabalho,
      env: ambienteSemChaveDeApi(),
      tempoMs: 20_000,
    }).catch(() => undefined);
    const versao = saida?.texto.match(/\d+\.\d+\.\d+/)?.[0];
    return {
      ...base,
      encontrado: true,
      caminho,
      ...(versao ? { versao } : {}),
      // O login e a origem do acesso só se confirmam numa chamada de verdade (Testar IAs).
      login: 'desconhecido',
      usaPlano: 'desconhecido',
    };
  }

  listarModelos(): Promise<ModeloDoAgy[]> {
    return Promise.resolve([]);
  }

  /** O Claude só informa a cota dentro de uma chamada (`rate_limit_event`). */
  consultarCota(): Promise<Cota | null> {
    return Promise.resolve(null);
  }

  async executar(chamada: Chamada, ouvinte: Ouvinte, sinal: AbortSignal): Promise<Resposta> {
    const caminho = this.executavel();
    if (!caminho) {
      throw new ErroDeIA('PROGRAMA_NAO_ENCONTRADO', 'Não encontrei o programa claude.');
    }
    await fs.mkdir(chamada.pastaDoTrabalho, { recursive: true });
    // Em arquivo, e não na linha de comando: o guia passa de 30 mil caracteres e o Windows
    // limita a linha de comando a cerca de 32 mil.
    const arquivoDeSistema = join(chamada.pastaDoTrabalho, 'sistema.txt');
    await fs.writeFile(arquivoDeSistema, chamada.sistema, 'utf8');

    const leitor = new LeitorDoClaude(ouvinte);
    const inicio = Date.now();
    let cancelarPorChave = false;
    const controle = new AbortController();
    const aoCancelar = () => controle.abort();
    sinal.addEventListener('abort', aoCancelar, { once: true });
    if (sinal.aborted) controle.abort();

    try {
      const resultado = await rodarProcesso({
        executavel: caminho,
        argumentos: argumentosDoClaude(chamada, arquivoDeSistema),
        entrada: chamada.mensagem,
        cwd: this.opcoes.pastaDeTrabalho,
        env: ambienteSemChaveDeApi(),
        limites: chamada.limites,
        sinal: controle.signal,
        aoLinha: (linha) => {
          leitor.alimentar(linha);
          // Se o programa avisar que usa chave de API, para antes de gastar (cobrança à parte).
          if (
            !cancelarPorChave &&
            leitor.origemDaChave !== undefined &&
            leitor.origemDaChave !== 'none'
          ) {
            cancelarPorChave = true;
            controle.abort();
          }
        },
      });

      if (cancelarPorChave) {
        throw new ErroDeIA(
          'USANDO_CHAVE_DE_API',
          'O Claude está usando uma chave de API, e isso seria cobrado à parte.',
        );
      }
      if (resultado.motivo === 'cancelado') {
        throw new ErroDeIA('CANCELADO', 'A chamada foi cancelada.', {
          textoParcial: leitor.textoAoVivo,
        });
      }
      if (resultado.motivo !== 'fim' && !leitor.terminou) {
        throw new ErroDeIA('TEMPO_ESGOTADO', 'O Claude demorou demais para responder.', {
          textoParcial: leitor.textoAoVivo,
        });
      }
      if (!leitor.terminou && /login|authenticat|sign in/i.test(resultado.stderr)) {
        throw new ErroDeIA('SEM_LOGIN', 'O Claude não está com a sua conta ligada.');
      }
      if (!leitor.terminou && resultado.codigo !== 0 && resultado.codigo !== null) {
        // O programa recusou o pedido antes de começar (esquema inválido, argumento desconhecido...).
        throw new ErroDeIA(
          'DESCONHECIDO',
          `O Claude parou com um erro: ${ultimaLinha(resultado.stderr)}`,
        );
      }
      return leitor.concluir((Date.now() - inicio) / 1000);
    } finally {
      sinal.removeEventListener('abort', aoCancelar);
    }
  }
}
