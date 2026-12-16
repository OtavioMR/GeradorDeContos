import type { FastifyInstance } from 'fastify';
import {
  MudancaDeEscolhas,
  MudancaDeHistoria,
  PedidoDeNovaHistoria,
  PedidoDeRenomear,
  campoPorId,
} from '@gc/compartilhado';
import {
  ErroHistoriaNaoEncontrada,
  criarHistoria,
  duplicarHistoria,
  lerHistoria,
  renomearHistoria,
  listarHistorias,
  mudarEscolhas,
  mudarHistoria,
} from '../dominio/historias.ts';
import { moverHistoriaParaALixeira } from '../dominio/lixeira.ts';
import { lerConfig } from '../dominio/config.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

/** Histórias e as escolhas do planejamento (02_arquitetura.md, seção 6.1). */
export function rotasDeHistorias(app: FastifyInstance, contexto: Contexto): void {
  const { caminhos } = contexto;
  // Sem o id: a Biblioteca (a lista) e a história aberta se atualizam, porque as chaves da interface
  // de uma história começam pela da lista.
  const avisar = () => contexto.eventos.emitir('dados-alterados', { tipo: 'historias' });

  /** Troca "não achei a pasta" por um 404 no formato padrão. */
  const comTraducao = async <T>(acao: () => Promise<T>): Promise<T> => {
    try {
      return await acao();
    } catch (erro) {
      if (erro instanceof ErroHistoriaNaoEncontrada) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
      }
      throw erro;
    }
  };

  app.get('/api/historias', () =>
    listarHistorias(caminhos, (mensagem, dados) => app.log.warn(dados, mensagem)),
  );

  app.post('/api/historias', async (requisicao, resposta) => {
    const pedido = PedidoDeNovaHistoria.safeParse(requisicao.body ?? {});
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    // A história nasce com o tamanho padrão que escolhi em Configurações › Escrita.
    const config = await lerConfig(caminhos).catch(() => undefined);
    const historia = await criarHistoria(caminhos, {
      ...pedido.data,
      ...(config ? { tamanho: config.escrita.tamanhoPadrao } : {}),
    });
    avisar();
    return resposta.status(201).send(historia);
  });

  app.get<{ Params: { id: string } }>('/api/historias/:id', (requisicao) =>
    comTraducao(() => lerHistoria(caminhos, requisicao.params.id)),
  );

  app.patch<{ Params: { id: string } }>('/api/historias/:id', async (requisicao) => {
    const mudanca = MudancaDeHistoria.safeParse(requisicao.body);
    if (!mudanca.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A mudança não é válida.');
    const historia = await comTraducao(() =>
      mudarHistoria(caminhos, requisicao.params.id, mudanca.data),
    );
    avisar();
    return historia;
  });

  /** Com escrita rodando, na fila ou esperando decisão, a pasta não pode sair do lugar. */
  const emAndamento = (id: string) =>
    contexto.fila
      .listar()
      .some(
        (trabalho) =>
          trabalho.historiaId === id &&
          ['na_fila', 'rodando', 'pausado', 'aguardando_decisao'].includes(trabalho.estado),
      );

  app.post<{ Params: { id: string } }>('/api/historias/:id/renomear', async (requisicao) => {
    const pedido = PedidoDeRenomear.safeParse(requisicao.body);
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O título não é válido.');
    const { id } = requisicao.params;
    const historia = await comTraducao(() =>
      renomearHistoria(caminhos, id, pedido.data.titulo, !emAndamento(id)),
    );
    avisar();
    return historia;
  });

  app.post<{ Params: { id: string } }>(
    '/api/historias/:id/duplicar',
    async (requisicao, resposta) => {
      const historia = await comTraducao(() => duplicarHistoria(caminhos, requisicao.params.id));
      avisar();
      return resposta.status(201).send(historia);
    },
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/lixeira', async (requisicao) => {
    const { id } = requisicao.params;
    if (emAndamento(id)) {
      throw new ErroHttp(
        409,
        'PEDIDO_INVALIDO',
        'Há uma escrita em andamento nesta história. Cancele-a antes.',
      );
    }
    const idNaLixeira = await comTraducao(() => moverHistoriaParaALixeira(caminhos, id));
    avisar();
    return { id: idNaLixeira };
  });

  app.get<{ Params: { id: string } }>('/api/historias/:id/escolhas', async (requisicao) => {
    const historia = await comTraducao(() => lerHistoria(caminhos, requisicao.params.id));
    return historia.escolhas;
  });

  app.patch<{ Params: { id: string } }>('/api/historias/:id/escolhas', async (requisicao) => {
    const mudanca = MudancaDeEscolhas.safeParse(requisicao.body);
    if (!mudanca.success)
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'As escolhas não são válidas.');
    if (Object.keys(mudanca.data).some((id) => campoPorId(id) === undefined)) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Essa pergunta não existe no planejamento.');
    }
    const historia = await comTraducao(() =>
      mudarEscolhas(caminhos, requisicao.params.id, mudanca.data),
    );
    avisar();
    return historia;
  });
}
