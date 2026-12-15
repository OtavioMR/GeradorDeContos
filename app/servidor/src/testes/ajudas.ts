import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CABECALHO_DA_CHAVE } from '@gc/compartilhado';
import { prepararPasta } from '../armazem/pasta.ts';
import { criarServidor, type OpcoesDoServidor, type ServidorCriado } from '../servidor.ts';

export const CHAVE_DE_TESTE = 'chave-de-teste-123';
export const PORTA_DE_TESTE = 4317;
export const HOST_DE_TESTE = `127.0.0.1:${PORTA_DE_TESTE}`;

/** Uma pasta de dados temporária, que some no fim do teste. */
export async function pastaTemporaria(prefixo = 'gc-teste-'): Promise<string> {
  return fs.mkdtemp(join(tmpdir(), prefixo));
}

export async function removerPasta(pasta: string): Promise<void> {
  await fs.rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
}

export interface AmbienteDeTeste extends ServidorCriado {
  pasta: string;
  fechar(): Promise<void>;
}

/** Servidor completo, com uma pasta de dados temporária, para usar com `app.inject`. */
export async function criarAmbiente(
  opcoes: Partial<OpcoesDoServidor> = {},
): Promise<AmbienteDeTeste> {
  const pasta = await pastaTemporaria();
  const { caminhos } = await prepararPasta(pasta);
  const servidor = await criarServidor({
    caminhos,
    chave: CHAVE_DE_TESTE,
    porta: () => PORTA_DE_TESTE,
    esperaDeDesligamentoMs: false,
    desenvolvimento: true,
    ...opcoes,
  });
  await servidor.app.ready();
  return {
    ...servidor,
    pasta,
    async fechar() {
      servidor.contexto.eventos.encerrar();
      await servidor.contexto.fila.encerrar();
      servidor.contexto.ia.parar();
      await servidor.app.close();
      await removerPasta(pasta);
    },
  };
}

/** Cabeçalhos de um pedido legítimo da própria janela do app. */
export const cabecalhosValidos = {
  host: HOST_DE_TESTE,
  [CABECALHO_DA_CHAVE]: CHAVE_DE_TESTE,
};
