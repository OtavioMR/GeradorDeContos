import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import {
  MapaDeCapitulos,
  RespostaDoMapa,
  type Biblia,
  type Historia,
  type Trabalho,
} from '@gc/compartilhado';
import { lerBiblia, salvarNovaBibliaDaIA } from '../dominio/biblia.ts';
import { salvarCapitulo } from '../dominio/capitulos.ts';
import { lerRegistroDeContinuidade } from '../dominio/continuidade.ts';
import { ProvedorFalso } from '../ia/falso.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste | undefined;

afterEach(async () => {
  await ambiente?.fechar();
  ambiente = undefined;
});

async function subir() {
  ambiente = await criarAmbiente({ provedores: { falso: new ProvedorFalso({ msPorTrecho: 0 }) } });
  return ambiente;
}

const pedir = (
  app: FastifyInstance,
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  payload?: object,
) => app.inject({ method, url, headers: cabecalhosValidos, ...(payload ? { payload } : {}) });

async function concluir(app: FastifyInstance, id: string): Promise<void> {
  for (let i = 0; i < 200; i++) {
    const { trabalho } = (await pedir(app, 'GET', `/api/trabalhos/${id}`)).json<{
      trabalho: Trabalho;
    }>();
    if (trabalho.estado === 'concluido') return;
    if (trabalho.estado === 'falhou') throw new Error(trabalho.erro?.mensagem);
    await new Promise((res) => setTimeout(res, 25));
  }
  throw new Error('Trabalho não terminou a tempo.');
}

const lerMapaDa = async (app: FastifyInstance, id: string) =>
  RespostaDoMapa.parse((await pedir(app, 'GET', `/api/historias/${id}/mapa`)).json());

const escrever = (ambiente: AmbienteDeTeste, id: string, numero: number, corpo: string) =>
  salvarCapitulo(ambiente.contexto.caminhos, id, numero, {
    titulo: `Capítulo ${numero}`,
    corpo,
    situacao: 'pronto',
    trabalho: `trab000${numero}`,
    motivo: 'gerado',
  });

async function criarSerieComMapa(app: FastifyInstance) {
  const serie = (
    await pedir(app, 'POST', '/api/historias', {
      tipo: 'serie',
      titulo: 'Rumo',
      capitulosPlanejados: 10,
    })
  ).json<Historia>();
  await pedir(app, 'PATCH', `/api/historias/${serie.id}`, {
    acontecimentos: [
      { id: 'ac000001', descricao: 'A carta', momento: { capitulo: 2 }, origem: 'eu' },
      { id: 'ac000002', descricao: 'A despedida', momento: { capitulo: 9 }, origem: 'eu' },
    ],
  });
  const gerar = await pedir(app, 'POST', `/api/historias/${serie.id}/mapa/gerar`, {
    modelo: 'falso',
  });
  await concluir(app, gerar.json<{ trabalhoId: string }>().trabalhoId);
  return serie.id;
}

describe('mudar o número de capítulos', () => {
  it('de 10 para 12 altera só os capítulos não escritos, e dá para desfazer', async () => {
    const amb = await subir();
    const { app } = amb;
    const id = await criarSerieComMapa(app);
    await escrever(amb, id, 1, 'Primeiro capítulo, já escrito.');
    await escrever(amb, id, 2, 'Segundo capítulo, já escrito.');
    await pedir(app, 'PATCH', `/api/historias/${id}/mapa/capitulos/4`, {
      tituloProvisorio: 'Travado por mim',
      travado: true,
    });
    const antes = (await lerMapaDa(app, id)).mapa;
    expect(antes).toBeDefined();

    const resposta = await pedir(app, 'POST', `/api/historias/${id}/mapa/total`, {
      total: 12,
      modelo: 'falso',
      versaoEsperada: antes?.versao,
    });
    expect(resposta.statusCode).toBe(201);
    await concluir(app, resposta.json<{ trabalhoId: string }>().trabalhoId);

    const depois = await lerMapaDa(app, id);
    const capitulos = depois.mapa?.capitulos ?? [];
    expect(capitulos.map((c) => c.numero)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    for (const numero of [1, 2, 4]) {
      expect(capitulos[numero - 1]).toEqual(antes?.capitulos[numero - 1]);
    }
    expect(depois.mapa?.mudancaDeTotal).toMatchObject({ de: 10, para: 12, novos: [11, 12] });
    expect(depois.mapa?.mudancaDeTotal?.replanejados).toEqual([3, 5, 6, 7, 8, 9, 10]);
    // Cada acontecimento continua em exatamente um capítulo; o do capítulo 2 não saiu dele.
    expect(capitulos.flatMap((c) => c.acontecimentos).sort()).toEqual(['ac000001', 'ac000002']);
    expect(capitulos[1]?.acontecimentos).toEqual(['ac000001']);
    const historia = (await pedir(app, 'GET', `/api/historias/${id}`)).json<Historia>();
    expect(historia.serie?.capitulosPlanejados).toBe(12);

    const desfazer = await pedir(
      app,
      'POST',
      `/api/historias/${id}/mapa/versoes/${antes?.versao}/restaurar`,
    );
    expect(MapaDeCapitulos.parse(desfazer.json()).capitulos).toHaveLength(10);
  });

  it('não corta capítulo escrito e, só cortando, nem chama a IA', async () => {
    const amb = await subir();
    const { app } = amb;
    const id = await criarSerieComMapa(app);
    for (const numero of [1, 2, 3]) await escrever(amb, id, numero, `Capítulo ${numero}.`);
    const versao = (await lerMapaDa(app, id)).mapa?.versao;

    const recusa = await pedir(app, 'POST', `/api/historias/${id}/mapa/total`, {
      total: 2,
      versaoEsperada: versao,
    });
    expect(recusa.statusCode).toBe(409);

    const corte = await pedir(app, 'POST', `/api/historias/${id}/mapa/total`, {
      total: 3,
      versaoEsperada: versao,
    });
    expect(corte.statusCode).toBe(200);
    expect(corte.json()).toEqual({ trabalhoId: null });
    const depois = await lerMapaDa(app, id);
    expect(depois.mapa?.capitulos).toHaveLength(3);
    expect(depois.capitulosComTexto).toEqual([1, 2, 3]);
  });
});

describe('conto que vira série', () => {
  it('guarda o conto como capítulo 1, amplia a bíblia sem mexer no travado e registra', async () => {
    const amb = await subir();
    const { app } = amb;
    const { caminhos } = amb.contexto;
    const conto = (
      await pedir(app, 'POST', '/api/historias', { tipo: 'conto', titulo: 'A chave' })
    ).json<Historia>();

    const semTexto = await pedir(app, 'POST', `/api/historias/${conto.id}/transformar-em-serie`, {
      capitulos: 5,
      modelo: 'falso',
    });
    expect(semTexto.statusCode).toBe(409);

    await escrever(amb, conto.id, 1, 'Era uma vez uma chave na varanda.');
    await salvarNovaBibliaDaIA(
      caminhos,
      conto.id,
      { premissa: [{ texto: 'Uma chave esquecida.', origem: 'eu' }] },
      ['premissa'],
    );
    const biblia = await lerBiblia(caminhos, conto.id);
    const item = biblia?.secoes[0]?.itens[0];
    await pedir(app, 'PATCH', `/api/historias/${conto.id}/biblia/itens/${item?.id}`, {
      travado: true,
      versaoEsperada: biblia?.versao,
    });

    const resposta = await pedir(app, 'POST', `/api/historias/${conto.id}/transformar-em-serie`, {
      capitulos: 5,
      tamanho: { tipo: 'curto' },
      modelo: 'falso',
    });
    expect(resposta.statusCode).toBe(201);
    await concluir(app, resposta.json<{ trabalhoId: string }>().trabalhoId);

    const historia = (await pedir(app, 'GET', `/api/historias/${conto.id}`)).json<Historia>();
    expect(historia.tipo).toBe('serie');
    expect(historia.serie?.capitulosPlanejados).toBe(5);
    expect(historia.tamanho).toEqual({ tipo: 'curto' });
    expect(historia.progresso.capitulosEscritos).toBe(1);
    expect(historia.situacao).toBe('escrevendo');

    const { mapa } = await lerMapaDa(app, conto.id);
    expect(mapa?.capitulos).toHaveLength(5);
    expect(mapa?.capitulos[0]?.situacao).toBe('escrito');

    const ampliada = (await lerBiblia(caminhos, conto.id)) as Biblia;
    expect(ampliada.secoes).toHaveLength(12);
    expect(ampliada.secoes.find((s) => s.id === 'premissa')?.itens[0]?.texto).toBe(
      'Uma chave esquecida.',
    );
    expect(await lerRegistroDeContinuidade(caminhos, conto.id, 1)).toBeTruthy();
  });
});
