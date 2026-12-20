import type { FastifyInstance } from 'fastify';
import {
  MudancaDeFatoManual,
  PedidoDeConfirmarDesatualizados,
  PedidoDeGerarContinuidade,
  PedidoDeNovoFatoManual,
  PedidoParaSalvarRegistro,
  type Historia,
  type RespostaDaContinuidade,
  type RespostaDeEstado,
  type RespostaDeFatoManual,
  type RespostaDeSalvarRegistro,
  type RespostaDeTarefa,
} from '@gc/compartilhado';
import { lerTextoDoCapitulo } from '../dominio/capitulos.ts';
import {
  adicionarFatoManual,
  atualizarFatoManual,
  lerRegistroDeContinuidade,
  limparDesatualizados,
  obterEstadoDaHistoria,
  removerFatoManual,
  salvarRegistroEditado,
} from '../dominio/continuidade.ts';
import { ErroHistoriaNaoEncontrada, lerHistoria } from '../dominio/historias.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

const ESTADOS_ATIVOS = new Set(['na_fila', 'rodando', 'aguardando_decisao', 'pausado']);

/** Rotas de continuidade (02_arquitetura.md, seção 6.1). */
export function rotasDeContinuidade(app: FastifyInstance, contexto: Contexto): void {
  const { caminhos, fila, ia } = contexto;
  const avisar = (id: string) =>
    contexto.eventos.emitir('dados-alterados', { tipo: 'continuidade', id });

  const historiaOuErro = async (id: string): Promise<Historia> => {
    try {
      return await lerHistoria(caminhos, id);
    } catch (erro) {
      if (erro instanceof ErroHistoriaNaoEncontrada) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
      }
      throw erro;
    }
  };

  const numeroOuErro = (bruto: string): number => {
    const numero = Number(bruto);
    if (!Number.isInteger(numero) || numero < 1) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O número do capítulo não é válido.');
    }
    return numero;
  };

  const trabalhoAtivo = (historiaId: string): string | null => {
    const achado = fila
      .listar()
      .find(
        (trabalho) =>
          trabalho.historiaId === historiaId &&
          trabalho.receita === 'registrar_continuidade' &&
          ESTADOS_ATIVOS.has(trabalho.estado),
      );
    return achado?.id ?? null;
  };

  app.get<{ Params: { id: string } }>('/api/historias/:id/continuidade', async (requisicao) => {
    const historia = await historiaOuErro(requisicao.params.id);
    const { registros, fatosManuais, estado } = await obterEstadoDaHistoria(caminhos, historia.id);
    const corpo: RespostaDaContinuidade = {
      registros,
      fatosManuais,
      estado,
      trabalhoId: trabalhoAtivo(historia.id),
    };
    return corpo;
  });

  app.get<{ Params: { id: string }; Querystring: { ateCapitulo?: string } }>(
    '/api/historias/:id/continuidade/estado',
    async (requisicao) => {
      const historia = await historiaOuErro(requisicao.params.id);
      const bruto = requisicao.query.ateCapitulo;
      const ateCapitulo = bruto !== undefined ? Number(bruto) : undefined;
      if (ateCapitulo !== undefined && (!Number.isInteger(ateCapitulo) || ateCapitulo < 1)) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O parâmetro ateCapitulo não é válido.');
      }
      const { estado } = await obterEstadoDaHistoria(caminhos, historia.id, ateCapitulo);
      const corpo: RespostaDeEstado = { estado };
      return corpo;
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/historias/:id/continuidade/desatualizados/confirmar',
    async (requisicao) => {
      const pedido = PedidoDeConfirmarDesatualizados.safeParse(requisicao.body ?? {});
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
      const historia = await historiaOuErro(requisicao.params.id);
      await limparDesatualizados(caminhos, historia.id, pedido.data.capitulos);
      avisar(historia.id);
      const { registros, fatosManuais, estado } = await obterEstadoDaHistoria(
        caminhos,
        historia.id,
      );
      const corpo: RespostaDaContinuidade = {
        registros,
        fatosManuais,
        estado,
        trabalhoId: trabalhoAtivo(historia.id),
      };
      return corpo;
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/historias/:id/continuidade/fatos-manuais',
    async (requisicao, resp) => {
      const pedido = PedidoDeNovoFatoManual.safeParse(requisicao.body);
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O fato não é válido.');
      const historia = await historiaOuErro(requisicao.params.id);
      const fato = await adicionarFatoManual(caminhos, historia.id, pedido.data);
      const { estado } = await obterEstadoDaHistoria(caminhos, historia.id);
      avisar(historia.id);
      const corpo: RespostaDeFatoManual = { fato, estado };
      return resp.status(201).send(corpo);
    },
  );

  app.patch<{ Params: { id: string; fatoId: string } }>(
    '/api/historias/:id/continuidade/fatos-manuais/:fatoId',
    async (requisicao) => {
      const pedido = MudancaDeFatoManual.safeParse(requisicao.body);
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A mudança não é válida.');
      const historia = await historiaOuErro(requisicao.params.id);
      const fato = await atualizarFatoManual(
        caminhos,
        historia.id,
        requisicao.params.fatoId,
        pedido.data,
      );
      if (!fato) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Não encontrei esse fato fixo.');
      const { estado } = await obterEstadoDaHistoria(caminhos, historia.id);
      avisar(historia.id);
      const corpo: RespostaDeFatoManual = { fato, estado };
      return corpo;
    },
  );

  app.delete<{ Params: { id: string; fatoId: string } }>(
    '/api/historias/:id/continuidade/fatos-manuais/:fatoId',
    async (requisicao) => {
      const historia = await historiaOuErro(requisicao.params.id);
      const removido = await removerFatoManual(caminhos, historia.id, requisicao.params.fatoId);
      if (!removido) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Não encontrei esse fato fixo.');
      const { estado } = await obterEstadoDaHistoria(caminhos, historia.id);
      avisar(historia.id);
      const corpo: RespostaDeEstado = { estado };
      return corpo;
    },
  );

  app.get<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/continuidade/:n',
    async (requisicao) => {
      const historia = await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n);
      const registro = await lerRegistroDeContinuidade(caminhos, historia.id, numero);
      if (!registro) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Este capítulo ainda não tem registro.');
      }
      return registro;
    },
  );

  app.put<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/continuidade/:n',
    async (requisicao) => {
      const pedido = PedidoParaSalvarRegistro.safeParse(requisicao.body);
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O registro não é válido.');
      const historia = await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n);
      const registro = await salvarRegistroEditado(caminhos, historia.id, numero, pedido.data);
      const { estado } = await obterEstadoDaHistoria(caminhos, historia.id);
      avisar(historia.id);
      const corpo: RespostaDeSalvarRegistro = { registro, estado };
      return corpo;
    },
  );

  app.post<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/continuidade/:n/gerar',
    async (requisicao, resp) => {
      const pedido = PedidoDeGerarContinuidade.safeParse(requisicao.body ?? {});
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
      const historia = await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n);
      const texto = await lerTextoDoCapitulo(caminhos, historia.id, numero);
      if (!texto || texto.corpo.trim() === '') {
        throw new ErroHttp(
          409,
          'ESTADO_INVALIDO',
          'Escreva o capítulo antes de registrar a continuidade.',
        );
      }
      const modelo = pedido.data.modelo;
      if (modelo !== undefined && !ia.modelosDisponiveis().includes(modelo)) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Essa IA não existe nesta versão do app.');
      }
      const escolhido = modelo ?? historia.ia?.continuidade;
      const trabalho = await fila.criar({
        receita: 'registrar_continuidade',
        faixa: 'longa',
        historiaId: historia.id,
        capitulo: numero,
        parametros: {
          ...(pedido.data.reescrito ? { reescrito: true } : {}),
          ...(escolhido ? { modelo: escolhido } : {}),
        },
      });
      const corpo: RespostaDeTarefa = { trabalhoId: trabalho.id };
      return resp.status(201).send(corpo);
    },
  );
}
