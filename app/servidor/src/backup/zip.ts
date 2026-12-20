import { crc32, deflateRawSync } from 'node:zlib';

/** Um `.zip` simples (deflate, nomes em UTF-8), que o Explorador do Windows abre. Sem dependências. */

export interface EntradaDoZip {
  /** Caminho dentro do zip, com `/`. */
  nome: string;
  conteudo: Buffer;
  modificadoEm: Date;
  /** Guardar sem comprimir (o `mimetype` de um e-book precisa ser assim). */
  guardar?: boolean;
}

const UTF8 = 0x0800;
const DEFLATE = 8;
const GUARDADO = 0;
const VERSAO = 20;

function dataDoDos(data: Date): { hora: number; dia: number } {
  return {
    hora: (data.getHours() << 11) | (data.getMinutes() << 5) | (data.getSeconds() >> 1),
    dia:
      (Math.max(0, data.getFullYear() - 1980) << 9) | ((data.getMonth() + 1) << 5) | data.getDate(),
  };
}

export function montarZip(entradas: EntradaDoZip[]): Buffer {
  const partes: Buffer[] = [];
  const indice: Buffer[] = [];
  let posicao = 0;

  for (const entrada of entradas) {
    const nome = Buffer.from(entrada.nome, 'utf8');
    const comprimido = entrada.guardar ? entrada.conteudo : deflateRawSync(entrada.conteudo);
    const { hora, dia } = dataDoDos(entrada.modificadoEm);

    // Os campos comuns aos dois cabeçalhos, a partir de "versão necessária".
    const comum = Buffer.alloc(26);
    comum.writeUInt16LE(VERSAO, 0);
    comum.writeUInt16LE(UTF8, 2);
    comum.writeUInt16LE(entrada.guardar ? GUARDADO : DEFLATE, 4);
    comum.writeUInt16LE(hora, 6);
    comum.writeUInt16LE(dia, 8);
    comum.writeUInt32LE(crc32(entrada.conteudo), 10);
    comum.writeUInt32LE(comprimido.length, 14);
    comum.writeUInt32LE(entrada.conteudo.length, 18);
    comum.writeUInt16LE(nome.length, 22);

    const local = Buffer.alloc(4);
    local.writeUInt32LE(0x04034b50);
    partes.push(local, comum, nome, comprimido);

    const central = Buffer.alloc(6);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(VERSAO, 4);
    const resto = Buffer.alloc(14);
    resto.writeUInt32LE(posicao, 10);
    indice.push(central, comum, resto, nome);

    posicao += 4 + comum.length + nome.length + comprimido.length;
  }

  const tamanhoDoIndice = indice.reduce((soma, parte) => soma + parte.length, 0);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(entradas.length, 8);
  fim.writeUInt16LE(entradas.length, 10);
  fim.writeUInt32LE(tamanhoDoIndice, 12);
  fim.writeUInt32LE(posicao, 16);
  return Buffer.concat([...partes, ...indice, fim]);
}
