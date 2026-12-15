import type { FastifyInstance } from 'fastify';
import { MudancaDeConfig } from '@gc/compartilhado';
import { lerConfig, mudarConfig } from '../dominio/config.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

export function rotasDeConfig(app: FastifyInstance, contexto: Contexto): void {
  app.get('/api/config', () => lerConfig(contexto.caminhos));

  app.patch('/api/config', async (requisicao) => {
    const mudanca = MudancaDeConfig.safeParse(requisicao.body);
    if (!mudanca.success) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A mudança de configuração não é válida.');
    }
    const nova = await mudarConfig(contexto.caminhos, mudanca.data);
    contexto.eventos.emitir('dados-alterados', { tipo: 'config' });
    return nova;
  });
}
