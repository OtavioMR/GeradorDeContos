import { spawn } from 'node:child_process';
import type { FastifyInstance } from 'fastify';
import { fazerCopia, listarCopias } from '../backup/copias.ts';
import { lerConfig } from '../dominio/config.ts';
import { esvaziarLixeira, listarLixeira, restaurarDaLixeira } from '../dominio/lixeira.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

export function abrirNoExplorador(pasta: string): void {
  spawn('explorer.exe', [pasta], { shell: false, detached: true, stdio: 'ignore' })
    .on('error', () => undefined)
    .unref();
}

/** Configurações › Dados: a pasta, as cópias de segurança e a lixeira. */
export function rotasDeDados(
  app: FastifyInstance,
  contexto: Contexto,
  abrirPasta: (pasta: string) => void = abrirNoExplorador,
): void {
  const { caminhos } = contexto;

  app.get('/api/dados', async () => ({
    pasta: caminhos.raiz,
    versao: contexto.versao,
    copias: await listarCopias(caminhos),
    lixeira: await listarLixeira(caminhos),
  }));

  app.post('/api/dados/copias', async () => {
    const config = await lerConfig(caminhos);
    await fazerCopia(caminhos, config.dados.manterBackups);
    return { copias: await listarCopias(caminhos) };
  });

  app.post('/api/dados/abrir', () => {
    abrirPasta(caminhos.raiz);
    return {};
  });

  app.post<{ Params: { id: string } }>('/api/lixeira/:id/restaurar', async (requisicao) => {
    if (!(await restaurarDaLixeira(caminhos, requisicao.params.id))) {
      throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esse item não está mais na lixeira.');
    }
    contexto.eventos.emitir('dados-alterados', { tipo: 'historias' });
    contexto.eventos.emitir('dados-alterados', { tipo: 'personagens' });
    contexto.eventos.emitir('dados-alterados', { tipo: 'gosto' });
    return {};
  });

  app.delete('/api/lixeira', async (_requisicao) => {
    await esvaziarLixeira(caminhos);
    return {};
  });
}
