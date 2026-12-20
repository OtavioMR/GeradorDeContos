import type { FastifyInstance } from 'fastify';
import {
  MudancaDeRegra,
  PedidoDeNovaRegra,
  PedidoParaGravarOGuia,
  type RegraRapida,
} from '@gc/compartilhado';
import { listarAvaliacoes } from '../dominio/avaliacoes.ts';
import {
  criarRegra,
  ErroDeConflitoDoGuia,
  gravarGuia,
  lerGuiaComVersao,
  lerRegras,
  mudarRegra,
  removerRegra,
  restaurarRegra,
} from '../dominio/gosto.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

const ID_DA_REGRA = /^[a-z0-9]{8}$/;

function idDaRegra(parametros: unknown): string {
  const id = (parametros as { id?: string }).id ?? '';
  if (!ID_DA_REGRA.test(id)) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Não achei essa regra.');
  return id;
}

/** Meu gosto: o guia (com conferência de versão) e as regras rápidas (02_arquitetura.md, 6.1). */
export function rotasDeGosto(app: FastifyInstance, contexto: Contexto): void {
  const { caminhos } = contexto;
  const avisar = () => contexto.eventos.emitir('dados-alterados', { tipo: 'gosto' });

  app.get('/api/gosto/guia', () => lerGuiaComVersao(caminhos));

  app.put('/api/gosto/guia', async (requisicao) => {
    const pedido = PedidoParaGravarOGuia.safeParse(requisicao.body);
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O guia enviado não é válido.');
    try {
      const gravado = await gravarGuia(caminhos, pedido.data.texto, pedido.data.versao);
      avisar();
      return gravado;
    } catch (erro) {
      if (erro instanceof ErroDeConflitoDoGuia) {
        throw new ErroHttp(409, 'CONFLITO', 'O guia mudou em outra janela.', ['Recarregar']);
      }
      throw erro;
    }
  });

  app.get('/api/gosto/regras', () => lerRegras(caminhos));

  /** Os capítulos que avaliei, de todas as histórias (aba Avaliações). */
  app.get('/api/gosto/avaliacoes', () => listarAvaliacoes(caminhos));

  app.post('/api/gosto/regras', async (requisicao, resposta): Promise<RegraRapida> => {
    const pedido = PedidoDeNovaRegra.safeParse(requisicao.body);
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A regra não é válida.');
    const regra = await criarRegra(caminhos, pedido.data);
    avisar();
    resposta.status(201);
    return regra;
  });

  app.patch('/api/gosto/regras/:id', async (requisicao) => {
    const id = idDaRegra(requisicao.params);
    const mudanca = MudancaDeRegra.safeParse(requisicao.body);
    if (!mudanca.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A mudança não é válida.');
    const regra = await mudarRegra(caminhos, id, mudanca.data);
    if (!regra) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Não achei essa regra.');
    avisar();
    return regra;
  });

  /** Vai para a lixeira, não some: `POST .../restaurar` desfaz. */
  app.delete('/api/gosto/regras/:id', async (requisicao) => {
    const id = idDaRegra(requisicao.params);
    if (!(await removerRegra(caminhos, id))) {
      throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Não achei essa regra.');
    }
    avisar();
    return { ok: true };
  });

  app.post('/api/gosto/regras/:id/restaurar', async (requisicao) => {
    const regra = await restaurarRegra(caminhos, idDaRegra(requisicao.params));
    if (!regra) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Essa regra não está na lixeira.');
    avisar();
    return regra;
  });
}
