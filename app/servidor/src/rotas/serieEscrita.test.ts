import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CABECALHO_DA_CHAVE,
  CapituloInfo,
  Historia,
  MapaDeCapitulos,
  RespostaDeCapitulo,
  RespostaDeTarefa,
  type Trabalho,
} from '@gc/compartilhado';
import { prepararPasta } from '../armazem/pasta.ts';
import { salvarNovoMapaDaIA } from '../dominio/mapa.ts';
import { ProvedorFalso } from '../ia/falso.ts';
import type { Chamada, Ouvinte, ProvedorDeIA, Resposta } from '../ia/provedor.ts';
import { criarServidor } from '../servidor.ts';

const CHAVE = 'chave-de-teste-serie-escrita';
const HEADERS = { [CABECALHO_DA_CHAVE]: CHAVE, host: '127.0.0.1:4398' };

class ProvedorEspiao implements ProvedorDeIA {
  readonly id = 'falso' as const;
  readonly chamadas: Chamada[] = [];
  private readonly base = new ProvedorFalso({ msPorTrecho: 0 });

  diagnosticar() {
    return this.base.diagnosticar();
  }
  listarModelos() {
    return this.base.listarModelos();
  }
  consultarCota() {
    return this.base.consultarCota();
  }
  async executar(chamada: Chamada, ouvinte: Ouvinte, sinal: AbortSignal): Promise<Resposta> {
    this.chamadas.push(chamada);
    return this.base.executar(chamada, ouvinte, sinal);
  }
}

async function esperarTrabalho(app: FastifyInstance, id: string): Promise<Trabalho> {
  for (let i = 0; i < 80; i++) {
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

describe('escrita em série (marco 3.3)', () => {
  const pastas: string[] = [];

  afterEach(async () => {
    await Promise.all(
      pastas.splice(0).map((pasta) => fs.rm(pasta, { recursive: true, force: true })),
    );
  });

  async function subir() {
    const dir = await fs.mkdtemp(join(tmpdir(), 'gc-serie-escrita-'));
    pastas.push(dir);
    const { caminhos } = await prepararPasta(dir);
    const espiao = new ProvedorEspiao();
    const { app } = await criarServidor({
      caminhos,
      chave: CHAVE,
      porta: () => 4398,
      esperaDeDesligamentoMs: false,
      desenvolvimento: true,
      provedores: { falso: espiao },
    });
    await app.ready();
    return { app, caminhos, espiao };
  }

  it('escreve 3 capítulos seguidos respeitando tamanho por capítulo, mapa e capítulo anterior', async () => {
    const { app, caminhos, espiao } = await subir();
    try {
      const criada = await app.inject({
        method: 'POST',
        url: '/api/historias',
        headers: HEADERS,
        payload: {
          tipo: 'serie',
          titulo: 'Série de Teste',
          capitulosPlanejados: 3,
        },
      });
      expect(criada.statusCode).toBe(201);
      const historia = Historia.parse(criada.json());

      // Define tamanho padrão normal e exceção curto no capítulo 2
      await app.inject({
        method: 'PATCH',
        url: `/api/historias/${historia.id}`,
        headers: HEADERS,
        payload: {
          premissa: { valor: 'Dois irmãos investigam um farol.', origem: 'eu' },
          ia: { escrita: 'falso' },
          tamanho: { tipo: 'normal' },
          serie: {
            capitulosPlanejados: 3,
            tamanhoPorCapitulo: { '2': { tipo: 'curto' } },
          },
          acontecimentos: [
            {
              id: 'ac000001',
              descricao: 'Encontro no cais',
              momento: { capitulo: 1 },
              origem: 'eu',
            },
          ],
        },
      });

      // Salva um mapa de capítulos com títulos e acontecimentos
      await salvarNovoMapaDaIA(caminhos, historia.id, [
        {
          tituloProvisorio: 'O retorno',
          objetivo: 'Chegar à vila.',
          cenasPrincipais: ['Desembarque'],
          avancoEmocional: 'Estranhamento.',
          conflito: 'Ninguém quer falar.',
          final: { tipo: 'gancho', descricao: 'Um bilhete na porta.' },
          acontecimentos: ['ac000001'],
        },
        {
          tituloProvisorio: 'A pista',
          objetivo: 'Seguir o bilhete.',
          cenasPrincipais: ['Leitura no café'],
          avancoEmocional: 'Curiosidade.',
          conflito: 'Aviso anônimo.',
          final: { tipo: 'revelacao', descricao: 'A assinatura é da mãe.' },
          acontecimentos: [],
        },
        {
          tituloProvisorio: 'O farol',
          objetivo: 'Subir a escada do farol.',
          cenasPrincipais: ['Abertura da porta'],
          avancoEmocional: 'Alívio tenso.',
          conflito: 'O passado volta.',
          final: { tipo: 'decisao', descricao: 'Entrar ou ir embora.' },
          acontecimentos: [],
        },
      ]);

      // Capítulo 4 deve dar 404
      const inexistente = await app.inject({
        method: 'GET',
        url: `/api/historias/${historia.id}/capitulos/4`,
        headers: HEADERS,
      });
      expect(inexistente.statusCode).toBe(404);

      // Escreve capítulo 1 (normal)
      const esc1 = await app.inject({
        method: 'POST',
        url: `/api/historias/${historia.id}/capitulos/1/escrever`,
        headers: HEADERS,
        payload: { modelo: 'falso' },
      });
      expect(esc1.statusCode).toBe(201);
      const t1 = await esperarTrabalho(app, RespostaDeTarefa.parse(esc1.json()).trabalhoId);
      expect(t1.estado).toBe('concluido');

      const plano1 = espiao.chamadas.find((c) => c.mensagem.includes('Planeje o capítulo 1'));
      expect(plano1?.mensagem).toContain('O retorno');
      expect(plano1?.mensagem).toContain('Encontro no cais');
      expect(plano1?.mensagem).not.toContain('<capitulo_anterior>');

      // Escreve capítulo 2 (exceção: curto)
      const espiaoAntesCap2 = espiao.chamadas.length;
      const esc2 = await app.inject({
        method: 'POST',
        url: `/api/historias/${historia.id}/capitulos/2/escrever`,
        headers: HEADERS,
        payload: { modelo: 'falso' },
      });
      expect(esc2.statusCode).toBe(201);
      const t2 = await esperarTrabalho(app, RespostaDeTarefa.parse(esc2.json()).trabalhoId);
      expect(t2.estado).toBe('concluido');

      const chamadasCap2 = espiao.chamadas
        .slice(espiaoAntesCap2)
        .filter((c) => !c.mensagem.includes('Registre a continuidade factual'));
      expect(chamadasCap2.length).toBeGreaterThan(0);
      expect(chamadasCap2.every((c) => c.mensagem.includes('<capitulo_anterior>'))).toBe(true);
      const cap2 = RespostaDeCapitulo.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${historia.id}/capitulos/2`,
            headers: HEADERS,
          })
        ).json(),
      );
      expect(cap2.capitulo?.tamanho).toEqual({ tipo: 'curto' });

      // Verifica que tamanho padrão da série não mudou
      const historiaMeio = Historia.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${historia.id}`,
            headers: HEADERS,
          })
        ).json(),
      );
      expect(historiaMeio.tamanho).toEqual({ tipo: 'normal' });
      expect(historiaMeio.situacao).toBe('escrevendo');
      expect(historiaMeio.progresso.capitulosEscritos).toBe(2);

      // Escreve capítulo 3 (normal)
      const esc3 = await app.inject({
        method: 'POST',
        url: `/api/historias/${historia.id}/capitulos/3/escrever`,
        headers: HEADERS,
        payload: { modelo: 'falso' },
      });
      expect(esc3.statusCode).toBe(201);
      const t3 = await esperarTrabalho(app, RespostaDeTarefa.parse(esc3.json()).trabalhoId);
      expect(t3.estado).toBe('concluido');

      // Confere progresso somado, situação concluída e mapa marcado como escrito
      const historiaFinal = Historia.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${historia.id}`,
            headers: HEADERS,
          })
        ).json(),
      );
      const lista = (
        await app.inject({
          method: 'GET',
          url: `/api/historias/${historia.id}/capitulos`,
          headers: HEADERS,
        })
      )
        .json<unknown[]>()
        .map((item) => CapituloInfo.parse(item));

      const somaPalavras = lista.reduce((s, c) => s + c.palavras, 0);
      expect(lista).toHaveLength(3);
      expect(historiaFinal.progresso.capitulosEscritos).toBe(3);
      expect(historiaFinal.progresso.palavras).toBe(somaPalavras);
      expect(historiaFinal.situacao).toBe('concluida');

      const mapaFinal = MapaDeCapitulos.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/api/historias/${historia.id}/mapa`,
            headers: HEADERS,
          })
        ).json<{ mapa: unknown }>().mapa,
      );
      expect(mapaFinal.capitulos.every((c) => c.situacao === 'escrito')).toBe(true);
    } finally {
      await app.close();
    }
  });
});
