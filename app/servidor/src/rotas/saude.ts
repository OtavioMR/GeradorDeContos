import type { FastifyInstance } from 'fastify';
import { NOME_DO_APP, type RespostaDeSaude } from '@gc/compartilhado';
import type { Contexto } from '../servidor.ts';

export function rotasDeSaude(app: FastifyInstance, contexto: Contexto): void {
  // `publicado` separa o app de uso diário de um `npm run dev` ligado na mesma máquina.
  app.get('/api/saude', (): RespostaDeSaude => ({
    app: NOME_DO_APP,
    versao: contexto.versao,
    ...(contexto.publicado ? { publicado: true } : {}),
  }));
}
