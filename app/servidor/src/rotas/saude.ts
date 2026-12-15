import type { FastifyInstance } from 'fastify';
import { NOME_DO_APP, type RespostaDeSaude } from '@gc/compartilhado';
import type { Contexto } from '../servidor.ts';

export function rotasDeSaude(app: FastifyInstance, contexto: Contexto): void {
  app.get('/api/saude', (): RespostaDeSaude => ({ app: NOME_DO_APP, versao: contexto.versao }));
}
