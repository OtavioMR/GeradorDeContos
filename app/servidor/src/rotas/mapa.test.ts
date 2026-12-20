import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CABECALHO_DA_CHAVE,
  MapaDeCapitulos,
  RespostaDoMapa,
  type Trabalho,
} from '@gc/compartilhado';
import { prepararPasta } from '../armazem/pasta.ts';
import { ProvedorFalso } from '../ia/falso.ts';
import { criarServidor } from '../servidor.ts';

const CHAVE = 'chave-de-teste-mapa';
const HEADERS = { [CABECALHO_DA_CHAVE]: CHAVE, host: '127.0.0.1:4399' };
const pastas: string[] = [];

async function subir() {
  const dir = await fs.mkdtemp(join(tmpdir(), 'gc-rotas-mapa-'));
  pastas.push(dir);
  const { caminhos } = await prepararPasta(dir);
  const { app } = await criarServidor({
    caminhos,
    chave: CHAVE,
    porta: () => 4399,
    esperaDeDesligamentoMs: false,
    desenvolvimento: true,
    provedores: { falso: new ProvedorFalso({ msPorTrecho: 0 }) },
  });
  await app.ready();
  return { app, caminhos };
}

async function esperarTrabalho(app: FastifyInstance, id: string): Promise<Trabalho> {
  for (let i = 0; i < 60; i++) {
    const r = await app.inject({
      method: 'GET',
      url: `/api/trabalhos/${id}`,
      headers: HEADERS,
    });
    const body = r.json<{ trabalho: Trabalho }>();
    if (['concluido', 'falhou', 'cancelado'].includes(body.trabalho.estado)) {
      return body.trabalho;
    }
    await new Promise((res) => setTimeout(res, 25));
  }
  throw new Error('Trabalho não terminou a tempo.');
}

afterEach(async () => {
  await Promise.all(pastas.splice(0).map((p) => fs.rm(p, { recursive: true, force: true })));
});

describe('rotas do mapa de capítulos', () => {
  it('gera, edita, reordena, divide, junta, refaz um capítulo e recusa conto único', async () => {
    const { app } = await subir();
    try {
      const conto = (
        await app.inject({
          method: 'POST',
          url: '/api/historias',
          headers: HEADERS,
          payload: { tipo: 'conto', titulo: 'Só um conto' },
        })
      ).json<{ id: string }>();

      const recusaConto = await app.inject({
        method: 'POST',
        url: `/api/historias/${conto.id}/mapa/gerar`,
        headers: HEADERS,
        payload: { modelo: 'falso' },
      });
      expect(recusaConto.statusCode).toBe(409);

      const serie = (
        await app.inject({
          method: 'POST',
          url: '/api/historias',
          headers: HEADERS,
          payload: { tipo: 'serie', titulo: 'Série do Mapa', capitulosPlanejados: 4 },
        })
      ).json<{ id: string }>();

      await app.inject({
        method: 'PATCH',
        url: `/api/historias/${serie.id}`,
        headers: HEADERS,
        payload: {
          serie: { capitulosPlanejados: 4, tamanhoPorCapitulo: { '3': { tipo: 'gigante' } } },
          acontecimentos: [
            { id: 'ac000001', descricao: 'Encontro inicial', momento: 'comeco', origem: 'eu' },
            { id: 'ac000003', descricao: 'A revelação', momento: { capitulo: 3 }, origem: 'eu' },
          ],
        },
      });

      const gerar = await app.inject({
        method: 'POST',
        url: `/api/historias/${serie.id}/mapa/gerar`,
        headers: HEADERS,
        payload: { modelo: 'falso' },
      });
      expect(gerar.statusCode).toBe(201);
      const { trabalhoId } = gerar.json<{ trabalhoId: string }>();
      expect((await esperarTrabalho(app, trabalhoId)).estado).toBe('concluido');

      const aposGerar = RespostaDoMapa.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${serie.id}/mapa`,
            headers: HEADERS,
          })
        ).json(),
      );
      expect(aposGerar.mapa?.capitulos).toHaveLength(4);
      expect(aposGerar.mapa?.capitulos[0]?.acontecimentos).toEqual(['ac000001']);
      expect(aposGerar.mapa?.capitulos[2]?.acontecimentos).toEqual(['ac000003']);

      // Editar capítulo 3 com conflito detectado
      const conflito = await app.inject({
        method: 'PATCH',
        url: `/api/historias/${serie.id}/mapa/capitulos/3`,
        headers: HEADERS,
        payload: { tituloProvisorio: 'Erro', versaoEsperada: 99 },
      });
      expect(conflito.statusCode).toBe(409);

      // Reordenar 3 <-> 2
      const reordenado = MapaDeCapitulos.parse(
        (
          await app.inject({
            method: 'POST',
            url: `/api/historias/${serie.id}/mapa/reordenar`,
            headers: HEADERS,
            payload: { ordem: [1, 3, 2, 4], versaoEsperada: 1 },
          })
        ).json(),
      );
      expect(reordenado.capitulos[1]?.acontecimentos).toEqual(['ac000003']);
      expect(reordenado.capitulos[1]?.tamanho).toEqual({ tipo: 'gigante' });

      // Dividir capítulo 2
      const dividido = MapaDeCapitulos.parse(
        (
          await app.inject({
            method: 'POST',
            url: `/api/historias/${serie.id}/mapa/dividir`,
            headers: HEADERS,
            payload: {
              numero: 2,
              corteCenas: 1,
              tituloParte2: 'Parte B',
              acontecimentosParte2: ['ac000003'],
              versaoEsperada: reordenado.versao,
            },
          })
        ).json(),
      );
      expect(dividido.capitulos).toHaveLength(5);
      expect(dividido.capitulos[1]?.acontecimentos).toEqual([]);
      expect(dividido.capitulos[2]?.acontecimentos).toEqual(['ac000003']);

      // Refazer capítulo 3 (preserva acontecimento)
      const refazer = await app.inject({
        method: 'POST',
        url: `/api/historias/${serie.id}/mapa/capitulos/3/refazer`,
        headers: HEADERS,
        payload: { instrucao: 'Mais tensão', modelo: 'falso' },
      });
      expect(refazer.statusCode).toBe(201);
      expect(
        (await esperarTrabalho(app, refazer.json<{ trabalhoId: string }>().trabalhoId)).estado,
      ).toBe('concluido');

      // Juntar capítulos 2 e 3
      const aposRefazer = RespostaDoMapa.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${serie.id}/mapa`,
            headers: HEADERS,
          })
        ).json(),
      );
      expect(aposRefazer.mapa?.capitulos[2]?.acontecimentos).toEqual(['ac000003']);

      const juntado = MapaDeCapitulos.parse(
        (
          await app.inject({
            method: 'POST',
            url: `/api/historias/${serie.id}/mapa/juntar`,
            headers: HEADERS,
            payload: { numero: 2, versaoEsperada: aposRefazer.mapa?.versao },
          })
        ).json(),
      );
      expect(juntado.capitulos).toHaveLength(4);
      expect(juntado.capitulos[1]?.acontecimentos).toEqual(['ac000003']);
    } finally {
      await app.close();
    }
  });
});
