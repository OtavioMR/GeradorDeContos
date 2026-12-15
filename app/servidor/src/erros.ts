import type { CodigoDeErro, ErroDaApi } from '@gc/compartilhado';

/** Um erro que vira uma resposta no formato padrão da API. */
export class ErroHttp extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: CodigoDeErro | (string & {}),
    mensagem: string,
    public readonly acoes?: string[],
  ) {
    super(mensagem);
    this.name = 'ErroHttp';
  }

  paraCorpo(): ErroDaApi {
    return {
      erro: {
        codigo: this.codigo,
        mensagem: this.message,
        ...(this.acoes ? { acoes: this.acoes } : {}),
      },
    };
  }
}
