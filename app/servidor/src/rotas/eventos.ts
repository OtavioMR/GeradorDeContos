import type { FastifyInstance } from 'fastify';
import type { EventoOla } from '@gc/compartilhado';
import type { Contexto } from '../servidor.ts';

export function rotasDeEventos(app: FastifyInstance, contexto: Contexto): void {
  app.get('/api/eventos', (_requisicao, resposta) => {
    const ola: EventoOla = {
      versao: contexto.versao,
      trabalhosAtivos: contexto.trabalhosAtivos(),
    };
    resposta.hijack();
    contexto.eventos.adicionar(resposta.raw, ola);
  });
}
