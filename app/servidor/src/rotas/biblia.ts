import type { FastifyInstance } from 'fastify';
import {
  IdDaSecaoDaBiblia,
  MudancaDeItemDaBiblia,
  PedidoDeGerarBiblia,
  PedidoDeNovoItemDaBiblia,
  PedidoDeRefazerSecaoDaBiblia,
  PedidoParaGravarBiblia,
  type RespostaDaBiblia,
  type RespostaDeAprovarBiblia,
  type RespostaDeTarefa,
} from '@gc/compartilhado';
import {
  ErroDeBiblia,
  adicionarItemDaBiblia,
  aprovarBiblia,
  editarItemDaBiblia,
  gravarBibliaCompleta,
  lerBiblia,
  lerVersaoDaBiblia,
  listarVersoesDaBiblia,
  removerItemDaBiblia,
  restaurarVersaoDaBiblia,
} from '../dominio/biblia.ts';
import { ErroHistoriaNaoEncontrada, lerHistoria } from '../dominio/historias.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

async function comErro<T>(acao: () => Promise<T>): Promise<T> {
  try {
    return await acao();
  } catch (erro) {
    if (erro instanceof ErroHistoriaNaoEncontrada) {
      throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
    }
    if (erro instanceof ErroDeBiblia) {
      if (erro.codigo === 'CONFLITO') throw new ErroHttp(409, 'CONFLITO', erro.message);
      if (erro.codigo === 'ITEM_TRAVADO') throw new ErroHttp(409, 'ESTADO_INVALIDO', erro.message);
      throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
    }
    throw erro;
  }
}

export function rotasDeBiblia(app: FastifyInstance, contexto: Contexto): void {
  const { caminhos, eventos, fila, ia } = contexto;

  const avisarMudanca = (historiaId: string, comHistoria = false) => {
    eventos.emitir('dados-alterados', { tipo: 'biblia', id: historiaId });
    if (comHistoria) {
      eventos.emitir('dados-alterados', { tipo: 'historia', id: historiaId });
      eventos.emitir('dados-alterados', { tipo: 'historias' });
    }
  };

  const conferirModelo = (modelo: string | undefined) => {
    if (modelo !== undefined && !ia.modelosDisponiveis().includes(modelo)) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Essa IA não existe nesta versão do app.');
    }
  };

  const ultimoTrabalhoDaBiblia = (historiaId: string): string | null => {
    const daBiblia = fila
      .listar()
      .filter(
        (t) =>
          t.historiaId === historiaId &&
          (t.receita === 'gerar_biblia' || t.receita === 'refazer_secao_biblia'),
      )
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    const ativo = daBiblia.find(
      (t) => t.estado === 'rodando' || t.estado === 'na_fila' || t.estado === 'aguardando_decisao',
    );
    return (ativo ?? daBiblia[0])?.id ?? null;
  };

  app.get<{ Params: { id: string } }>('/api/historias/:id/biblia', (requisicao) =>
    comErro(async (): Promise<RespostaDaBiblia> => {
      const historia = await lerHistoria(caminhos, requisicao.params.id);
      const [biblia, versoes] = await Promise.all([
        lerBiblia(caminhos, historia.id),
        listarVersoesDaBiblia(caminhos, historia.id),
      ]);
      const versaoAprovada = historia.biblia.aprovada
        ? (historia.biblia.versaoAprovada ?? null)
        : null;
      const mudouDesdeAprovacao =
        biblia !== null && versaoAprovada !== null && biblia.versao !== versaoAprovada;
      return {
        biblia,
        versaoAprovada,
        mudouDesdeAprovacao,
        trabalhoId: ultimoTrabalhoDaBiblia(historia.id),
        versoes,
      };
    }),
  );

  app.put<{ Params: { id: string } }>('/api/historias/:id/biblia', (requisicao) =>
    comErro(async () => {
      const pedido = PedidoParaGravarBiblia.safeParse(requisicao.body);
      if (!pedido.success) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Os dados da bíblia não são válidos.');
      }
      const salva = await gravarBibliaCompleta(
        caminhos,
        requisicao.params.id,
        pedido.data.biblia,
        pedido.data.versaoEsperada,
      );
      avisarMudanca(requisicao.params.id);
      return salva;
    }),
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/biblia/itens', (requisicao, resposta) =>
    comErro(async () => {
      const pedido = PedidoDeNovoItemDaBiblia.safeParse(requisicao.body);
      if (!pedido.success) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido de novo item não é válido.');
      }
      const criado = await adicionarItemDaBiblia(
        caminhos,
        requisicao.params.id,
        pedido.data.secaoId,
        pedido.data.texto,
        pedido.data.origem,
      );
      avisarMudanca(requisicao.params.id);
      return resposta.status(201).send(criado);
    }),
  );

  app.patch<{ Params: { id: string; item: string } }>(
    '/api/historias/:id/biblia/itens/:item',
    (requisicao) =>
      comErro(async () => {
        const pedido = MudancaDeItemDaBiblia.safeParse(requisicao.body);
        if (!pedido.success) {
          throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A mudança do item não é válida.');
        }
        const salva = await editarItemDaBiblia(
          caminhos,
          requisicao.params.id,
          requisicao.params.item,
          pedido.data,
        );
        avisarMudanca(requisicao.params.id);
        return salva;
      }),
  );

  app.delete<{ Params: { id: string; item: string } }>(
    '/api/historias/:id/biblia/itens/:item',
    (requisicao) =>
      comErro(async () => {
        const salva = await removerItemDaBiblia(
          caminhos,
          requisicao.params.id,
          requisicao.params.item,
        );
        avisarMudanca(requisicao.params.id);
        return salva;
      }),
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/biblia/aprovar', (requisicao) =>
    comErro(async (): Promise<RespostaDeAprovarBiblia> => {
      const historia = await lerHistoria(caminhos, requisicao.params.id);
      const aprovada = await aprovarBiblia(caminhos, historia.id);
      avisarMudanca(historia.id, true);

      const modeloLeve = historia.ia?.leves;
      const trabalho = await fila.criar({
        receita: 'condensar_biblia',
        faixa: 'rapida',
        historiaId: historia.id,
        parametros: {
          versao: aprovada.versao,
          ...(modeloLeve ? { modelo: modeloLeve } : {}),
        },
      });
      return { biblia: aprovada, trabalhoId: trabalho.id };
    }),
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/biblia/gerar', (requisicao, resposta) =>
    comErro(async () => {
      const pedido = PedidoDeGerarBiblia.safeParse(requisicao.body ?? {});
      if (!pedido.success) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido para gerar a bíblia não é válido.');
      }
      conferirModelo(pedido.data.modelo);
      const historia = await lerHistoria(caminhos, requisicao.params.id);
      const modelo = pedido.data.modelo ?? historia.ia?.planejamento;
      const trabalho = await fila.criar({
        receita: 'gerar_biblia',
        faixa: 'longa',
        historiaId: historia.id,
        parametros: { ...(modelo ? { modelo } : {}) },
      });
      const corpo: RespostaDeTarefa = { trabalhoId: trabalho.id };
      return resposta.status(201).send(corpo);
    }),
  );

  app.post<{ Params: { id: string; secao: string } }>(
    '/api/historias/:id/biblia/secoes/:secao/refazer',
    (requisicao, resposta) =>
      comErro(async () => {
        const secao = IdDaSecaoDaBiblia.safeParse(requisicao.params.secao);
        if (!secao.success) {
          throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Essa seção da bíblia não existe.');
        }
        const pedido = PedidoDeRefazerSecaoDaBiblia.safeParse(requisicao.body ?? {});
        if (!pedido.success) {
          throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido para refazer a seção não é válido.');
        }
        conferirModelo(pedido.data.modelo);
        const historia = await lerHistoria(caminhos, requisicao.params.id);
        const biblia = await lerBiblia(caminhos, historia.id);
        if (!biblia) {
          throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esta história ainda não tem bíblia.');
        }
        const modelo = pedido.data.modelo ?? historia.ia?.planejamento;
        const trabalho = await fila.criar({
          receita: 'refazer_secao_biblia',
          faixa: 'longa',
          historiaId: historia.id,
          parametros: {
            secaoId: secao.data,
            ...(pedido.data.instrucao ? { instrucao: pedido.data.instrucao } : {}),
            ...(modelo ? { modelo } : {}),
          },
        });
        const corpo: RespostaDeTarefa = { trabalhoId: trabalho.id };
        return resposta.status(201).send(corpo);
      }),
  );

  app.get<{ Params: { id: string } }>('/api/historias/:id/biblia/versoes', (requisicao) =>
    comErro(() => listarVersoesDaBiblia(caminhos, requisicao.params.id)),
  );

  app.get<{ Params: { id: string; v: string } }>(
    '/api/historias/:id/biblia/versoes/:v',
    (requisicao) =>
      comErro(async () => {
        const numero = Number.parseInt(requisicao.params.v, 10);
        if (!Number.isInteger(numero) || numero < 1) {
          throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Número de versão inválido.');
        }
        const versao = await lerVersaoDaBiblia(caminhos, requisicao.params.id, numero);
        if (!versao) {
          throw new ErroHttp(404, 'NAO_ENCONTRADO', `Não achei a versão ${numero} da bíblia.`);
        }
        return versao;
      }),
  );

  app.post<{ Params: { id: string; v: string } }>(
    '/api/historias/:id/biblia/versoes/:v/restaurar',
    (requisicao) =>
      comErro(async () => {
        const numero = Number.parseInt(requisicao.params.v, 10);
        if (!Number.isInteger(numero) || numero < 1) {
          throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Número de versão inválido.');
        }
        const salva = await restaurarVersaoDaBiblia(caminhos, requisicao.params.id, numero);
        avisarMudanca(requisicao.params.id);
        return salva;
      }),
  );
}
