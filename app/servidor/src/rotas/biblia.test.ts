import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { CABECALHO_DA_CHAVE, RespostaDaBiblia, type Trabalho } from '@gc/compartilhado';
import { prepararPasta } from '../armazem/pasta.ts';
import { ProvedorFalso } from '../ia/falso.ts';
import { criarServidor } from '../servidor.ts';

const CHAVE = 'chave-de-teste-biblia';
const HEADERS = { [CABECALHO_DA_CHAVE]: CHAVE, host: '127.0.0.1:4399' };
const pastas: string[] = [];

async function subir() {
  const dir = await fs.mkdtemp(join(tmpdir(), 'gc-rotas-biblia-'));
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

describe('rotas da bíblia', () => {
  it('gera, trava, refaz seção preservando travado, aprova e condensa', async () => {
    const { app } = await subir();
    try {
      const h = (
        await app.inject({
          method: 'POST',
          url: '/api/historias',
          headers: HEADERS,
          payload: { titulo: 'História da Bíblia' },
        })
      ).json<{ id: string }>();

      // Antes de gerar: biblia null
      const vazia = RespostaDaBiblia.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${h.id}/biblia`,
            headers: HEADERS,
          })
        ).json(),
      );
      expect(vazia.biblia).toBeNull();

      // Gerar com provedor falso
      const gerarResp = await app.inject({
        method: 'POST',
        url: `/api/historias/${h.id}/biblia/gerar`,
        headers: HEADERS,
        payload: { modelo: 'falso' },
      });
      expect(gerarResp.statusCode).toBe(201);
      const { trabalhoId: idGerar } = gerarResp.json<{ trabalhoId: string }>();
      expect((await esperarTrabalho(app, idGerar)).estado).toBe('concluido');

      const aposGerar = RespostaDaBiblia.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${h.id}/biblia`,
            headers: HEADERS,
          })
        ).json(),
      );
      expect(aposGerar.biblia?.secoes).toHaveLength(5);
      const itemId = aposGerar.biblia!.secoes[0]!.itens[0]!.id;

      // Editar e travar o item
      await app.inject({
        method: 'PATCH',
        url: `/api/historias/${h.id}/biblia/itens/${itemId}`,
        headers: HEADERS,
        payload: { texto: 'Fato fixo travado', travado: true },
      });

      // Refazer seção identidade
      const refazerResp = await app.inject({
        method: 'POST',
        url: `/api/historias/${h.id}/biblia/secoes/identidade/refazer`,
        headers: HEADERS,
        payload: { instrucao: 'Mais sombria', modelo: 'falso' },
      });
      expect(refazerResp.statusCode).toBe(201);
      const { trabalhoId: idRefazer } = refazerResp.json<{ trabalhoId: string }>();
      expect((await esperarTrabalho(app, idRefazer)).estado).toBe('concluido');

      const aposRefazer = RespostaDaBiblia.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${h.id}/biblia`,
            headers: HEADERS,
          })
        ).json(),
      );
      const identidade = aposRefazer.biblia!.secoes.find((s) => s.id === 'identidade')!;
      expect(identidade.itens[0]?.texto).toBe('Fato fixo travado');
      expect(identidade.itens[0]?.travado).toBe(true);
      expect(identidade.itens.length).toBeGreaterThanOrEqual(2);

      // A história usa a IA de teste também para o grupo leves (condensar_biblia ao aprovar)
      await app.inject({
        method: 'PATCH',
        url: `/api/historias/${h.id}`,
        headers: HEADERS,
        payload: { ia: { leves: 'falso', planejamento: 'falso' } },
      });

      // Aprovar (também dispara condensar_biblia)
      const aprovarResp = await app.inject({
        method: 'POST',
        url: `/api/historias/${h.id}/biblia/aprovar`,
        headers: HEADERS,
      });
      expect(aprovarResp.statusCode).toBe(200);
      const { trabalhoId: idCondensar } = aprovarResp.json<{ trabalhoId: string }>();
      expect((await esperarTrabalho(app, idCondensar)).estado).toBe('concluido');

      const aposAprovar = RespostaDaBiblia.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${h.id}/biblia`,
            headers: HEADERS,
          })
        ).json(),
      );
      expect(aposAprovar.versaoAprovada).toBe(aposAprovar.biblia?.versao);
      expect(aposAprovar.mudouDesdeAprovacao).toBe(false);
      expect(aposAprovar.biblia?.resumoParaPedidos).toBeTruthy();
    } finally {
      await app.close();
    }
  });
});
