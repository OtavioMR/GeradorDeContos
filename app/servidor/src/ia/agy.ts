import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Cota, DiagnosticoDoProvedor, ModeloDoAgy } from '@gc/compartilhado';
import { ambienteSemChaveDeApi, localizarPrograma } from './ambiente.ts';
import {
  LeitorDoAgy,
  PADRAO_DE_ID_DE_CONVERSA,
  lerCotaDoAgy,
  lerModelosDoAgy,
} from './leitorDoAgy.ts';
import { rodarComandoCurto, rodarProcesso, ultimaLinha } from './processo.ts';
import {
  ErroDeIA,
  agoraIso,
  type Chamada,
  type Ouvinte,
  type ProvedorDeIA,
  type Resposta,
} from './provedor.ts';

export interface OpcoesDoAgy {
  pastaDeTrabalho: string;
  caminho: () => string | undefined;
  /** Apagar a conversa que o programa guardou depois de cada chamada bem-sucedida. */
  apagarConversas: () => boolean;
  /** Chamado se o programa deixou arquivos na pasta da chamada (ele tem ferramentas, mesmo com --sandbox). */
  aoEncontrarArquivos?: (nomes: string[]) => void;
}

/** Os argumentos do `agy` (04_ia.md, seção 4.1). `-p=` sempre por último e com `=`. */
export function argumentosDoAgy(chamada: Chamada): string[] {
  const argumentos = [
    '--model',
    chamada.modelo,
    '--sandbox',
    '--disable-slash-commands',
    '--output-format',
    'stream-json',
    '--input-format',
    'stream-json',
  ];
  if (chamada.esquema) argumentos.push('--json-schema', JSON.stringify(chamada.esquema));
  argumentos.push('-p=');
  return argumentos;
}

/** O `agy` não tem instrução de sistema própria: as camadas fixas vão no começo da mensagem. */
export function mensagemDoAgy(chamada: Chamada): string {
  const instrucoes = chamada.sistema.trim();
  return instrucoes
    ? `<instrucoes>\n${instrucoes}\n</instrucoes>\n\n${chamada.mensagem}`
    : chamada.mensagem;
}

/** A linha única que o `agy` lê na entrada. */
export function entradaDoAgy(chamada: Chamada): string {
  return `${JSON.stringify({
    event: 'user',
    message: { role: 'user', content: mensagemDoAgy(chamada) },
  })}\n`;
}

export class ProvedorAgy implements ProvedorDeIA {
  readonly id = 'agy' as const;

  constructor(private readonly opcoes: OpcoesDoAgy) {}

  private executavel(): string | undefined {
    return localizarPrograma('agy', this.opcoes.caminho());
  }

  async diagnosticar(): Promise<DiagnosticoDoProvedor> {
    const caminho = this.executavel();
    const base = { provedor: 'agy' as const, verificadoEm: agoraIso() };
    if (!caminho) {
      return {
        ...base,
        encontrado: false,
        login: 'desconhecido',
        usaPlano: 'desconhecido',
        problema: 'Não encontrei o programa agy. Instale o Antigravity ou informe o caminho.',
      };
    }
    const env = ambienteSemChaveDeApi();
    const [versao, cota] = await Promise.all([
      rodarComandoCurto(caminho, ['--version'], {
        cwd: this.opcoes.pastaDeTrabalho,
        env,
        tempoMs: 20_000,
      }).catch(() => undefined),
      this.consultarCota().catch(() => null),
    ]);
    const numeroDaVersao = versao?.texto.match(/\d+\.\d+\.\d+/)?.[0];
    return {
      ...base,
      encontrado: true,
      caminho,
      ...(numeroDaVersao ? { versao: numeroDaVersao } : {}),
      // `agy usage` só responde com a conta ligada.
      login: cota ? 'ok' : 'desconhecido',
      usaPlano: cota ? 'sim' : 'desconhecido',
      ...(cota ? {} : { problema: 'Não consegui ler a cota do Antigravity. Confira o login.' }),
    };
  }

  async listarModelos(): Promise<ModeloDoAgy[]> {
    const caminho = this.executavel();
    if (!caminho) return [];
    const saida = await rodarComandoCurto(caminho, ['models'], {
      cwd: this.opcoes.pastaDeTrabalho,
      env: ambienteSemChaveDeApi(),
    });
    return lerModelosDoAgy(saida.texto);
  }

  /** `agy usage` não gasta cota. */
  async consultarCota(): Promise<Cota | null> {
    const caminho = this.executavel();
    if (!caminho) return null;
    const saida = await rodarComandoCurto(caminho, ['usage'], {
      cwd: this.opcoes.pastaDeTrabalho,
      env: ambienteSemChaveDeApi(),
    });
    return lerCotaDoAgy(saida.texto);
  }

  async executar(chamada: Chamada, ouvinte: Ouvinte, sinal: AbortSignal): Promise<Resposta> {
    const caminho = this.executavel();
    if (!caminho) throw new ErroDeIA('PROGRAMA_NAO_ENCONTRADO', 'Não encontrei o programa agy.');

    // O `agy -p --sandbox` ainda usa ferramentas (escrever arquivos, rodar comandos) sem pedir
    // permissão. Cada chamada ganha uma pasta vazia só dela, apagada no fim (decisão 07).
    mkdirSync(this.opcoes.pastaDeTrabalho, { recursive: true });
    const pastaDaChamada = mkdtempSync(join(this.opcoes.pastaDeTrabalho, 'chamada-'));
    const leitor = new LeitorDoAgy(ouvinte);
    const inicio = Date.now();
    let falhou = true;
    try {
      const resultado = await rodarProcesso({
        executavel: caminho,
        argumentos: argumentosDoAgy(chamada),
        entrada: entradaDoAgy(chamada),
        cwd: pastaDaChamada,
        env: ambienteSemChaveDeApi(),
        limites: chamada.limites,
        sinal,
        aoLinha: (linha) => leitor.alimentar(linha),
      });

      if (resultado.motivo === 'cancelado') {
        throw new ErroDeIA('CANCELADO', 'A chamada foi cancelada.', {
          textoParcial: leitor.textoAoVivo,
        });
      }
      if (resultado.motivo !== 'fim' && !leitor.terminou) {
        throw new ErroDeIA('TEMPO_ESGOTADO', 'O Antigravity demorou demais para responder.', {
          textoParcial: leitor.textoAoVivo,
        });
      }
      if (!leitor.terminou && resultado.codigo !== 0 && resultado.codigo !== null) {
        throw new ErroDeIA(
          'DESCONHECIDO',
          `O Antigravity parou com um erro: ${ultimaLinha(resultado.stderr)}`,
        );
      }
      const resposta = leitor.concluir((Date.now() - inicio) / 1000);
      falhou = false;
      return resposta;
    } finally {
      try {
        const sobras = readdirSync(pastaDaChamada);
        if (sobras.length > 0) this.opcoes.aoEncontrarArquivos?.(sobras);
      } catch {
        // pasta já sumiu
      }
      rmSync(pastaDaChamada, { recursive: true, force: true });
      // Só a conversa que este app criou, pelo id. As outras conversas do Antigravity são do usuário.
      if (!falhou && this.opcoes.apagarConversas()) {
        await this.apagarConversa(caminho, leitor.idDaConversa).catch(() => undefined);
      }
      void this.consultarCota()
        .then((cota) => cota && ouvinte.aoAtualizarCota(cota))
        .catch(() => undefined);
    }
  }

  /** `agy conversations clean <id> --yes`, só com um id que parece mesmo um id de conversa. */
  async apagarConversa(caminho: string, id: string | undefined): Promise<void> {
    if (!id || !PADRAO_DE_ID_DE_CONVERSA.test(id)) return;
    await rodarComandoCurto(caminho, ['conversations', 'clean', id, '--yes'], {
      cwd: this.opcoes.pastaDeTrabalho,
      env: ambienteSemChaveDeApi(),
    });
  }
}
