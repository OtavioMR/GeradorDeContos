import type { FastifyInstance } from 'fastify';
import { PedidoParaConcluirBoasVindas } from '@gc/compartilhado';
import { concluirBoasVindas, situacaoDasBoasVindas } from '../dominio/boasVindas.ts';
import { lerConfig } from '../dominio/config.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

/** Primeira execução (05_interface.md, seção 6.1). */
export function rotasDeBoasVindas(app: FastifyInstance, contexto: Contexto): void {
  const { caminhos } = contexto;

  app.get('/api/boas-vindas', async () =>
    situacaoDasBoasVindas(caminhos, await lerConfig(caminhos), contexto.guiaInicial),
  );

  app.post('/api/boas-vindas/concluir', async (requisicao) => {
    const pedido = PedidoParaConcluirBoasVindas.safeParse(requisicao.body);
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    const config = await concluirBoasVindas(caminhos, contexto.guiaInicial, pedido.data.usarGuia);
    contexto.eventos.emitir('dados-alterados', { tipo: 'config' });
    contexto.eventos.emitir('dados-alterados', { tipo: 'gosto' });
    return config;
  });
}
