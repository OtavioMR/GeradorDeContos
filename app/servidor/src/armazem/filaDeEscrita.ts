/**
 * Uma fila por arquivo: duas gravações no mesmo arquivo nunca acontecem ao mesmo tempo
 * e acontecem na ordem em que foram pedidas. Arquivos diferentes não esperam um pelo outro.
 */
export class FilaDeEscrita {
  private readonly filas = new Map<string, Promise<unknown>>();

  executar<T>(chave: string, tarefa: () => Promise<T>): Promise<T> {
    const anterior = this.filas.get(chave) ?? Promise.resolve();
    // Um erro na tarefa anterior não trava as seguintes.
    const atual = anterior.then(tarefa, tarefa);
    const marcador = atual.catch(() => undefined);
    this.filas.set(chave, marcador);
    void marcador.then(() => {
      if (this.filas.get(chave) === marcador) this.filas.delete(chave);
    });
    return atual;
  }

  get tamanho(): number {
    return this.filas.size;
  }
}

export const filaGlobal = new FilaDeEscrita();
