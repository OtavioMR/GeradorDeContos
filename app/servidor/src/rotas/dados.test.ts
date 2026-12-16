import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copiaDiaria, fazerCopia, listarCopias } from '../backup/copias.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
const abertas: string[] = [];

beforeEach(async () => {
  ambiente = await criarAmbiente({ abrirPasta: (pasta) => abertas.push(pasta) });
});
afterEach(async () => {
  await ambiente.fechar();
});

const pedir = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
  ambiente.app.inject({
    method,
    url,
    headers: cabecalhosValidos,
    ...(payload ? { payload } : {}),
  });

const criar = async (titulo: string) =>
  (await pedir('POST', '/api/historias', { titulo })).json<{ id: string }>().id;
const titulos = async () =>
  (await pedir('GET', '/api/historias')).json<{ titulo: string }[]>().map((h) => h.titulo);
const pastas = () => fs.readdir(ambiente.contexto.caminhos.historias);

/** Os nomes e textos de um zip, lendo os cabeçalhos locais. */
function lerZip(zip: Buffer): Record<string, string> {
  const arquivos: Record<string, string> = {};
  let i = 0;
  while (zip.readUInt32LE(i) === 0x04034b50) {
    const comprimido = zip.readUInt32LE(i + 18);
    const nome = zip.readUInt16LE(i + 26);
    const inicio = i + 30 + nome;
    arquivos[zip.toString('utf8', i + 30, inicio)] = inflateRawSync(
      zip.subarray(inicio, inicio + comprimido),
    ).toString('utf8');
    i = inicio + comprimido;
  }
  return arquivos;
}

describe('biblioteca', () => {
  it('renomeia a história e a pasta, duplica e arquiva', async () => {
    const id = await criar('O farol');
    await pedir('POST', `/api/historias/${id}/renomear`, { titulo: 'A névoa' });
    expect(await pastas()).toEqual([`a-nevoa--${id}`]);

    const copia = (await pedir('POST', `/api/historias/${id}/duplicar`)).json<{ id: string }>();
    expect(copia.id).not.toBe(id);
    expect(await titulos()).toContain('A névoa (cópia)');

    const mudada = await pedir('PATCH', `/api/historias/${id}`, {
      arquivada: true,
      capa: { cor: 'musgo' },
    });
    expect(mudada.json()).toMatchObject({ arquivada: true, capa: { cor: 'musgo' } });
  });

  it('manda para a lixeira, restaura e só apaga de vez ao esvaziar', async () => {
    const id = await criar('O farol');
    const { id: naLixeira } = (await pedir('POST', `/api/historias/${id}/lixeira`)).json<{
      id: string;
    }>();
    expect(await titulos()).toEqual([]);
    const dados = (await pedir('GET', '/api/dados')).json<{ lixeira: { titulo: string }[] }>();
    expect(dados.lixeira).toMatchObject([{ id: naLixeira, tipo: 'historia', titulo: 'O farol' }]);

    expect((await pedir('POST', `/api/lixeira/${naLixeira}/restaurar`)).statusCode).toBe(200);
    expect(await titulos()).toEqual(['O farol']);

    await pedir('POST', `/api/historias/${id}/lixeira`);
    await pedir('DELETE', '/api/lixeira');
    expect(await fs.readdir(ambiente.contexto.caminhos.lixeira)).toEqual([]);
  });

  it('não aceita um id que saia da lixeira', async () => {
    const resposta = await pedir('POST', '/api/lixeira/..%2F..%2Fx/restaurar');
    expect(resposta.statusCode).toBe(404);
  });

  it('abre a pasta de dados no Explorador', async () => {
    await pedir('POST', '/api/dados/abrir');
    expect(abertas.at(-1)).toBe(ambiente.contexto.caminhos.raiz);
  });
});

describe('cópias de segurança', () => {
  it('não copia uma pasta ainda sem nada meu', async () => {
    expect(await copiaDiaria(ambiente.contexto.caminhos, 10)).toBeUndefined();
  });

  it('faz uma por dia, sem registros, e guarda só as mais recentes', async () => {
    const { caminhos } = ambiente.contexto;
    await criar('Coração');
    await fs.writeFile(join(caminhos.registros, 'servidor-2026-01-01.log'), 'x');

    const nome = await copiaDiaria(caminhos, 10);
    expect(nome).toMatch(/^\d{4}-\d{2}-\d{2}\.zip$/);
    expect(await copiaDiaria(caminhos, 10)).toBeUndefined();
    const arquivos = lerZip(await fs.readFile(join(caminhos.backups, nome!)));
    const historia = Object.keys(arquivos).find((a) => a.endsWith('historia.json'))!;
    expect(arquivos[historia]).toContain('Coração');
    expect(Object.keys(arquivos).some((a) => a.startsWith('registros/'))).toBe(false);

    await fazerCopia(caminhos, 2, new Date(2030, 0, 1));
    await fazerCopia(caminhos, 2, new Date(2030, 0, 2));
    expect((await listarCopias(caminhos)).map((c) => c.nome)).toEqual([
      '2030-01-02.zip',
      '2030-01-01.zip',
    ]);
  });
});
