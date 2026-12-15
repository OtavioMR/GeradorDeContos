import type { FastifyInstance } from 'fastify';
import { PedidoDeTesteDeIA } from '@gc/compartilhado';
import { z } from 'zod';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

const PedidoDeCota = z.object({ provedor: z.enum(['claude', 'agy']).optional() });

export function rotasDeIA(app: FastifyInstance, contexto: Contexto): void {
  app.get('/api/ia', () => contexto.ia.estado());

  /** Testar IAs: uma chamada mínima a cada IA, mostrando cota e a origem do acesso. */
  app.post('/api/ia/testar', async (requisicao) => {
    const pedido = PedidoDeTesteDeIA.safeParse(requisicao.body ?? {});
    if (!pedido.success)
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido de teste não é válido.');
    return contexto.ia.testar(pedido.data.modelo);
  });

  /** Atualizar a cota. A do `agy` é de graça; a do Claude faz uma chamada mínima ao Haiku. */
  app.post('/api/ia/cota/atualizar', async (requisicao) => {
    const pedido = PedidoDeCota.safeParse(requisicao.body ?? {});
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    const { provedor } = pedido.data;
    if (provedor !== 'claude') await contexto.ia.atualizarCotaDoAgy();
    if (provedor !== 'agy') await contexto.ia.testar('claude-haiku');
    return contexto.ia.estado();
  });
}
