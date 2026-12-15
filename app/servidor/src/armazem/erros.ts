/** Um arquivo existe, mas o conteúdo não bate com o esquema esperado. */
export class ErroDeDados extends Error {
  constructor(
    public readonly caminho: string,
    mensagem: string,
  ) {
    super(`${mensagem} (${caminho})`);
    this.name = 'ErroDeDados';
  }
}

/** O arquivo foi gravado por uma versão mais nova do app: não gravamos nada por cima. */
export class ErroDeFormatoMaisNovo extends Error {
  constructor(
    public readonly caminho: string,
    public readonly formatoDoArquivo: number,
    public readonly formatoDoApp: number,
  ) {
    super(
      `O arquivo foi criado por uma versão mais nova do app (formato ${formatoDoArquivo}, este app entende até ${formatoDoApp}): ${caminho}`,
    );
    this.name = 'ErroDeFormatoMaisNovo';
  }
}

/** Outro servidor vivo já usa a mesma pasta de dados. */
export class ErroDePastaOcupada extends Error {
  constructor(
    public readonly pasta: string,
    public readonly pid: number,
  ) {
    super(`Já existe um servidor usando a pasta de dados (processo ${pid}): ${pasta}`);
    this.name = 'ErroDePastaOcupada';
  }
}

/** A pasta de dados real foi pedida fora do app publicado. */
export class ErroDePastaProtegida extends Error {
  constructor(public readonly pasta: string) {
    super(
      `No desenvolvimento não se usa a pasta de histórias real (${pasta}). Use .dados-dev ou defina GC_DADOS com outra pasta.`,
    );
    this.name = 'ErroDePastaProtegida';
  }
}
