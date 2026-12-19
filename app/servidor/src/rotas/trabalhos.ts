import type { FastifyInstance } from 'fastify';
import {
  PedidoDeCancelamento,
  PedidoDeDecisao,
  PedidoDeTarefa,
  TAREFAS,
  type RespostaDeTarefa,
  type RetratoDoTrabalho,
} from '@gc/compartilhado';
import { ErroHttp } from '../erros.ts';
import { ErroHistoriaNaoEncontrada, lerHistoria } from '../dominio/historias.ts';
import {
  ErroPersonagemNaoEncontrado,
  nomesDaGaleria,
  personagemDaTarefa,
} from '../dominio/personagens.ts';
import { tarefaTemModelo } from '../pedidos/montador.ts';
import type { Contexto } from '../servidor.ts';
import { ErroDeEstado } from '../trabalhos/fila.ts';
import {
  ErroDePedidoDeTarefa,
  TAREFAS_DO_PLANEJAMENTO,
  prepararTarefaEstruturada,
} from '../trabalhos/receitas/tarefasEstruturadas.ts';

/** Traduz um pedido que não cabe no estado do trabalho (409) ou que não existe (404). */
async function comTraducao<T>(acao: () => Promise<T>): Promise<T> {
  try {
    return await acao();
  } catch (erro) {
    if (erro instanceof ErroDeEstado) {
      throw erro.naoEncontrado
        ? new ErroHttp(404, 'NAO_ENCONTRADO', erro.message)
        : new ErroHttp(409, 'ESTADO_INVALIDO', erro.message);
    }
    throw erro;
  }
}

export function rotasDeTrabalhos(app: FastifyInstance, contexto: Contexto): void {
  const { fila, ia } = contexto;

  /** Toda ação de IA vira um trabalho na fila (02_arquitetura.md, seção 6). */
  app.post('/api/tarefas', async (requisicao, resposta) => {
    const pedido = PedidoDeTarefa.safeParse(requisicao.body);
    if (!pedido.success)
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido de tarefa não é válido.');
    const { tarefa, historiaId, capitulo, parametros } = pedido.data;

    // Cada tarefa chega com o marco dela; antes disso não há modelo de pedido.
    const dePedidoDireto = tarefa === 'testar_ia' || TAREFAS_DO_PLANEJAMENTO.includes(tarefa);
    if (!tarefaTemModelo(tarefa) || !dePedidoDireto) {
      throw new ErroHttp(400, 'TAREFA_INDISPONIVEL', 'Essa tarefa ainda não está disponível.');
    }
    const modelo = parametros.modelo;
    if (
      modelo !== undefined &&
      (typeof modelo !== 'string' || !ia.modelosDisponiveis().includes(modelo))
    ) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Essa IA não existe nesta versão do app.');
    }

    // A história precisa existir, e a tarefa confere o que pediu antes de entrar na fila.
    const historia = historiaId
      ? await lerHistoria(contexto.caminhos, historiaId).catch((erro: unknown) => {
          if (erro instanceof ErroHistoriaNaoEncontrada) {
            throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
          }
          throw erro;
        })
      : undefined;
    const personagem = await personagemDaTarefa(contexto.caminhos, parametros, historiaId).catch(
      (erro: unknown) => {
        if (erro instanceof ErroPersonagemNaoEncontrado) {
          throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
        }
        throw erro;
      },
    );
    const nomesExistentes =
      tarefa === 'criar_personagem' ? await nomesDaGaleria(contexto.caminhos) : [];
    try {
      prepararTarefaEstruturada(tarefa, parametros, historia, { personagem, nomesExistentes });
    } catch (erro) {
      if (erro instanceof ErroDePedidoDeTarefa) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', erro.message);
      }
      throw erro;
    }
    // A IA escolhida para esta história vale no lugar da padrão do grupo.
    const daHistoria = historia?.ia?.[TAREFAS[tarefa].grupo];
    const dosParametros = modelo === undefined && daHistoria ? { modelo: daHistoria } : {};

    const trabalho = await fila.criar({
      receita: 'tarefa_rapida',
      faixa: TAREFAS[tarefa].faixa,
      ...(historiaId ? { historiaId } : {}),
      ...(capitulo !== undefined ? { capitulo } : {}),
      parametros: { ...parametros, ...dosParametros, tarefa },
    });
    const corpo: RespostaDeTarefa = { trabalhoId: trabalho.id };
    return resposta.status(201).send(corpo);
  });

  app.get('/api/trabalhos', () => fila.listar());

  app.get<{ Params: { id: string } }>('/api/trabalhos/:id', async (requisicao) => {
    const trabalho = fila.obter(requisicao.params.id);
    if (!trabalho) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Não encontrei esse trabalho.');
    const retrato: RetratoDoTrabalho = { trabalho, textos: await fila.textosDe(trabalho.id) };
    return retrato;
  });

  /** Canal de um trabalho (SSE): `retrato`, `passo`, `trecho`, `pensando`, `passo-concluido`... */
  app.get<{ Params: { id: string } }>(
    '/api/trabalhos/:id/eventos',
    async (requisicao, resposta) => {
      if (!fila.obter(requisicao.params.id)) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Não encontrei esse trabalho.');
      }
      resposta.hijack();
      await fila.assinar(requisicao.params.id, resposta.raw);
    },
  );

  app.post<{ Params: { id: string } }>('/api/trabalhos/:id/pausar', (requisicao) =>
    comTraducao(() => fila.pausar(requisicao.params.id)),
  );

  app.post<{ Params: { id: string } }>('/api/trabalhos/:id/continuar', (requisicao) =>
    comTraducao(() => fila.continuar(requisicao.params.id)),
  );

  app.post<{ Params: { id: string } }>('/api/trabalhos/:id/cancelar', (requisicao) => {
    const pedido = PedidoDeCancelamento.safeParse(requisicao.body ?? {});
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    return comTraducao(() => fila.cancelar(requisicao.params.id, pedido.data.guardarTexto));
  });

  app.post<{ Params: { id: string } }>('/api/trabalhos/:id/decidir', (requisicao) => {
    const pedido = PedidoDeDecisao.safeParse(requisicao.body);
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    return comTraducao(() => fila.decidir(requisicao.params.id, pedido.data.opcao));
  });
}
