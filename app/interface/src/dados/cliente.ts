import { CABECALHO_DA_CHAVE, ErroDaApi, META_DA_CHAVE } from '@gc/compartilhado';
import type { z } from 'zod';
import { textos } from '../textos/pt-BR.ts';

/** Um erro da API, já no formato padrão: o que aconteceu e o que fazer. */
export class ErroDeApi extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensagem: string,
    public readonly acoes: string[] = [],
  ) {
    super(mensagem);
    this.name = 'ErroDeApi';
  }
}

/** A chave de segurança que o servidor escreveu na página ao enviá-la. */
export function lerChave(): string {
  const meta = document.querySelector<HTMLMetaElement>(`meta[name="${META_DA_CHAVE}"]`);
  return meta?.content ?? '';
}

export interface OpcoesDoPedido<T> {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  /** Confere a resposta: todo dado que chega passa pelo zod. */
  esquema?: z.ZodType<T>;
  sinal?: AbortSignal;
  /** O pedido continua mesmo se a janela fechar (para não perder o último texto digitado). */
  keepalive?: boolean;
}

/** Faz um pedido à API do servidor, com a chave de segurança, e confere a resposta. */
export async function chamar<T>(caminho: string, opcoes: OpcoesDoPedido<T> = {}): Promise<T> {
  const cabecalhos: Record<string, string> = { [CABECALHO_DA_CHAVE]: lerChave() };
  if (opcoes.corpo !== undefined) cabecalhos['content-type'] = 'application/json';

  let resposta: Response;
  try {
    resposta = await fetch(caminho, {
      method: opcoes.metodo ?? 'GET',
      headers: cabecalhos,
      ...(opcoes.corpo === undefined ? {} : { body: JSON.stringify(opcoes.corpo) }),
      ...(opcoes.sinal ? { signal: opcoes.sinal } : {}),
      ...(opcoes.keepalive ? { keepalive: true } : {}),
    });
  } catch (erro) {
    if (erro instanceof DOMException && erro.name === 'AbortError') throw erro;
    throw new ErroDeApi(0, 'SEM_CONEXAO', textos.erros.semConexao);
  }

  if (!resposta.ok) {
    const corpo = ErroDaApi.safeParse(await resposta.json().catch(() => undefined));
    if (corpo.success) {
      const { codigo, mensagem, acoes } = corpo.data.erro;
      throw new ErroDeApi(resposta.status, codigo, mensagem, acoes);
    }
    throw new ErroDeApi(resposta.status, 'ERRO_DESCONHECIDO', textos.erros.generico);
  }

  const dados: unknown = await resposta.json();
  if (!opcoes.esquema) return dados as T;
  const conferido = opcoes.esquema.safeParse(dados);
  if (!conferido.success) {
    throw new ErroDeApi(resposta.status, 'RESPOSTA_INVALIDA', textos.erros.generico);
  }
  return conferido.data;
}
