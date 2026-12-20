import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { CapituloPlanejadoDaIA } from '@gc/compartilhado';
import { prepararPasta } from '../armazem/pasta.ts';
import { atualizarHistoria, criarHistoria, lerHistoria } from './historias.ts';
import {
  aplicarCapituloRefeito,
  dividirCapituloDoMapa,
  editarCapituloDoMapa,
  juntarCapitulosDoMapa,
  listarVersoesDoMapa,
  reordenarMapa,
  restaurarVersaoDoMapa,
  salvarNovoMapaDaIA,
} from './mapa.ts';

const pastas: string[] = [];

async function prepararSerie(capitulos = 4) {
  const dir = await fs.mkdtemp(join(tmpdir(), 'gc-dominio-mapa-'));
  pastas.push(dir);
  const { caminhos } = await prepararPasta(dir);
  const historia = await criarHistoria(caminhos, {
    tipo: 'serie',
    titulo: 'Hotel das Cartas',
    capitulosPlanejados: capitulos,
  });
  await atualizarHistoria(caminhos, historia.id, (h) => ({
    ...h,
    serie: {
      capitulosPlanejados: capitulos,
      tamanhoPorCapitulo: { '3': { tipo: 'gigante' } },
    },
    acontecimentos: [
      { id: 'accomeco', descricao: 'Chegada ao hotel', momento: 'comeco', origem: 'eu' },
      { id: 'accap003', descricao: 'Cofre no porão', momento: { capitulo: 3 }, origem: 'eu' },
      { id: 'acfim001', descricao: 'Carta final revelada', momento: 'fim', origem: 'eu' },
    ],
  }));
  return { caminhos, historiaId: historia.id };
}

const capIA = (
  numero: number,
  extras: Partial<CapituloPlanejadoDaIA> = {},
): CapituloPlanejadoDaIA => ({
  tituloProvisorio: `Capítulo ${numero}`,
  objetivo: `Objetivo ${numero}.`,
  cenasPrincipais: [`Cena ${numero}A`, `Cena ${numero}B`, `Cena ${numero}C`],
  avancoEmocional: `Avanço ${numero}.`,
  conflito: `Conflito ${numero}.`,
  final: { tipo: 'calmo', descricao: `Final ${numero}.` },
  acontecimentos: [],
  ...extras,
});

afterEach(async () => {
  await Promise.all(pastas.splice(0).map((p) => fs.rm(p, { recursive: true, force: true })));
});

describe('domínio do mapa de capítulos', () => {
  it('reconcilia acontecimentos inválidos, duplicados e por capítulo específico', async () => {
    const { caminhos, historiaId } = await prepararSerie(4);
    const mapa = await salvarNovoMapaDaIA(caminhos, historiaId, [
      capIA(1, { acontecimentos: ['id-falso', 'accap003'] }),
      capIA(2, { acontecimentos: ['accomeco'] }),
      capIA(3),
      capIA(4, { acontecimentos: ['accomeco'] }),
    ]);

    expect(mapa.capitulos[0]?.acontecimentos).toEqual([]);
    expect(mapa.capitulos[1]?.acontecimentos).toEqual(['accomeco']);
    expect(mapa.capitulos[2]?.acontecimentos).toEqual(['accap003']);
    expect(mapa.capitulos[2]?.tamanho).toEqual({ tipo: 'gigante' });
    expect(mapa.capitulos[3]?.acontecimentos).toEqual(['acfim001']);
  });

  it('reordena mantendo acontecimentos e exceções de tamanho no capítulo certo', async () => {
    const { caminhos, historiaId } = await prepararSerie(4);
    await salvarNovoMapaDaIA(caminhos, historiaId, [capIA(1), capIA(2), capIA(3), capIA(4)]);

    const reordenado = await reordenarMapa(caminhos, historiaId, [1, 3, 2, 4], 1);
    expect(reordenado.capitulos.map((c) => c.tituloProvisorio)).toEqual([
      'Capítulo 1',
      'Capítulo 3',
      'Capítulo 2',
      'Capítulo 4',
    ]);
    expect(reordenado.capitulos[1]?.numero).toBe(2);
    expect(reordenado.capitulos[1]?.acontecimentos).toEqual(['accap003']);
    expect(reordenado.capitulos[1]?.tamanho).toEqual({ tipo: 'gigante' });

    const historia = await lerHistoria(caminhos, historiaId);
    expect(historia.serie?.tamanhoPorCapitulo).toEqual({ '2': { tipo: 'gigante' } });
    expect(historia.acontecimentos.find((a) => a.id === 'accap003')?.momento).toEqual({
      capitulo: 2,
    });
    expect(historia.acontecimentos.find((a) => a.id === 'accomeco')?.momento).toBe('comeco');
  });

  it('divide mantendo cada acontecimento na parte escolhida e desloca tamanhos', async () => {
    const { caminhos, historiaId } = await prepararSerie(4);
    await atualizarHistoria(caminhos, historiaId, (h) => ({
      ...h,
      acontecimentos: [
        ...h.acontecimentos,
        { id: 'acextra1', descricao: 'Discussão na chuva', momento: { capitulo: 3 }, origem: 'eu' },
      ],
      serie: {
        capitulosPlanejados: 4,
        tamanhoPorCapitulo: { '4': { tipo: 'longo' } },
      },
    }));
    await salvarNovoMapaDaIA(caminhos, historiaId, [capIA(1), capIA(2), capIA(3), capIA(4)]);

    const dividido = await dividirCapituloDoMapa(caminhos, historiaId, 3, {
      corteCenas: 2,
      tituloParte2: 'Depois da tempestade',
      acontecimentosParte2: ['acextra1'],
      versaoEsperada: 1,
    });

    expect(dividido.capitulos).toHaveLength(5);
    expect(dividido.capitulos[2]?.cenasPrincipais).toEqual(['Cena 3A', 'Cena 3B']);
    expect(dividido.capitulos[2]?.acontecimentos).toEqual(['accap003']);
    expect(dividido.capitulos[3]?.tituloProvisorio).toBe('Depois da tempestade');
    expect(dividido.capitulos[3]?.cenasPrincipais).toEqual(['Cena 3C']);
    expect(dividido.capitulos[3]?.acontecimentos).toEqual(['acextra1']);
    expect(dividido.capitulos[4]?.tamanho).toEqual({ tipo: 'longo' });

    const historia = await lerHistoria(caminhos, historiaId);
    expect(historia.serie?.capitulosPlanejados).toBe(5);
    expect(historia.serie?.tamanhoPorCapitulo).toEqual({ '5': { tipo: 'longo' } });
    expect(historia.acontecimentos.find((a) => a.id === 'accap003')?.momento).toEqual({
      capitulo: 3,
    });
    expect(historia.acontecimentos.find((a) => a.id === 'acextra1')?.momento).toEqual({
      capitulo: 4,
    });
  });

  it('junta dois capítulos combinando acontecimentos sem duplicar e restaura versões', async () => {
    const { caminhos, historiaId } = await prepararSerie(4);
    await salvarNovoMapaDaIA(caminhos, historiaId, [capIA(1), capIA(2), capIA(3), capIA(4)]);
    const juntado = await juntarCapitulosDoMapa(caminhos, historiaId, 2, 1);

    expect(juntado.capitulos).toHaveLength(3);
    expect(juntado.capitulos[1]?.cenasPrincipais).toHaveLength(6);
    expect(juntado.capitulos[1]?.acontecimentos).toEqual(['accap003']);
    expect(juntado.capitulos[1]?.tamanho).toEqual({ tipo: 'gigante' });

    const restaurado = await restaurarVersaoDoMapa(caminhos, historiaId, 1);
    expect(restaurado.versao).toBe(3);
    expect(restaurado.capitulos).toHaveLength(4);
    expect(restaurado.capitulos[2]?.acontecimentos).toEqual(['accap003']);
    expect((await listarVersoesDoMapa(caminhos, historiaId)).map((v) => v.versao)).toEqual([
      3, 2, 1,
    ]);
  });

  it('preserva capítulos travados ao gerar de novo e preserva acontecimentos ao refazer capítulo', async () => {
    const { caminhos, historiaId } = await prepararSerie(4);
    await salvarNovoMapaDaIA(caminhos, historiaId, [capIA(1), capIA(2), capIA(3), capIA(4)]);

    const travado = await editarCapituloDoMapa(caminhos, historiaId, 1, { travado: true });
    expect(travado.versao).toBe(1);

    const regerado = await salvarNovoMapaDaIA(caminhos, historiaId, [
      capIA(1, { tituloProvisorio: 'Outro 1' }),
      capIA(2, { tituloProvisorio: 'Outro 2' }),
      capIA(3, { tituloProvisorio: 'Outro 3' }),
      capIA(4, { tituloProvisorio: 'Outro 4' }),
    ]);
    expect(regerado.capitulos[0]?.tituloProvisorio).toBe('Capítulo 1');
    expect(regerado.capitulos[0]?.travado).toBe(true);
    expect(regerado.capitulos[1]?.tituloProvisorio).toBe('Outro 2');

    const refeito = await aplicarCapituloRefeito(
      caminhos,
      historiaId,
      3,
      capIA(3, { tituloProvisorio: 'Cofre aberto', acontecimentos: [] }),
    );
    expect(refeito.capitulos[2]?.tituloProvisorio).toBe('Cofre aberto');
    expect(refeito.capitulos[2]?.acontecimentos).toEqual(['accap003']);
    expect(refeito.capitulos[2]?.tamanho).toEqual({ tipo: 'gigante' });

    await expect(reordenarMapa(caminhos, historiaId, [2, 1, 3, 4])).rejects.toThrow(
      /travado ou já foi escrito/,
    );
  });
});
