import type { FastifyInstance } from 'fastify';
import {
  EdicaoDoPlano,
  PedidoDeEscrita,
  PedidoDePlano,
  PedidoParaContinuar,
  type Historia,
  type RespostaDeCapitulo,
  type RespostaDeTarefa,
  type Trabalho,
} from '@gc/compartilhado';
import { cenasDoTamanho } from '@gc/compartilhado';
import {
  contarCenas,
  editarPlano,
  gravarPlano,
  lerInfoDoCapitulo,
  lerPlano,
  lerTextoDoCapitulo,
  listarCapitulos,
} from '../dominio/capitulos.ts';
import { ErroHistoriaNaoEncontrada, atualizarHistoria, lerHistoria } from '../dominio/historias.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';
import { ErroDeEstado } from '../trabalhos/fila.ts';

const RECEITAS_DO_CAPITULO = new Set(['gerar_capitulo', 'continuar_capitulo']);
const ESTADOS_PARADOS = new Set([
  'pausado',
  'interrompido',
  'falhou',
  'cancelado',
  'aguardando_decisao',
]);
const ESTADOS_ATIVOS = new Set(['na_fila', 'rodando', 'aguardando_decisao', 'pausado']);

/** Escrever um capítulo (04_ia.md, seção 11.2) e ler o que já foi escrito. */
export function rotasDeCapitulos(app: FastifyInstance, contexto: Contexto): void {
  const { caminhos, fila, ia } = contexto;
  const avisar = (id: string) =>
    contexto.eventos.emitir('dados-alterados', { tipo: 'historias', id });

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

  /** Por enquanto só existem contos, e um conto tem um capítulo só. */
  const numeroOuErro = (bruto: string): number => {
    const numero = Number(bruto);
    if (!Number.isInteger(numero) || numero < 1) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O número do capítulo não é válido.');
    }
    if (numero !== 1) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esse capítulo não existe.');
    return numero;
  };

  const trabalhosDo = (historiaId: string, capitulo: number): Trabalho[] =>
    fila
      .listar()
      .filter(
        (trabalho) =>
          trabalho.historiaId === historiaId &&
          trabalho.capitulo === capitulo &&
          RECEITAS_DO_CAPITULO.has(trabalho.receita),
      );

  const modeloOuErro = (modelo: string | undefined, historia: Historia): string | undefined => {
    if (modelo !== undefined && !ia.modelosDisponiveis().includes(modelo)) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Essa IA não existe nesta versão do app.');
    }
    return modelo ?? historia.ia?.escrita;
  };

  const exigirLivre = (historiaId: string, capitulo: number) => {
    if (trabalhosDo(historiaId, capitulo).some((trabalho) => ESTADOS_ATIVOS.has(trabalho.estado))) {
      throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Este capítulo já está sendo escrito.');
    }
  };

  const resposta = (trabalhoId: string): RespostaDeTarefa => ({ trabalhoId });

  app.get<{ Params: { id: string } }>('/api/historias/:id/capitulos', async (requisicao) => {
    await historiaOuErro(requisicao.params.id);
    return listarCapitulos(caminhos, requisicao.params.id);
  });

  app.get<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/capitulos/:n',
    async (requisicao) => {
      const { id } = requisicao.params;
      await historiaOuErro(id);
      const numero = numeroOuErro(requisicao.params.n);
      const [info, texto, plano] = await Promise.all([
        lerInfoDoCapitulo(caminhos, id, numero),
        lerTextoDoCapitulo(caminhos, id, numero),
        lerPlano(caminhos, id, numero),
      ]);
      const corpo: RespostaDeCapitulo = {
        capitulo: info ?? null,
        texto: texto?.corpo ?? '',
        plano: plano ?? null,
        trabalhoId: trabalhosDo(id, numero)[0]?.id ?? null,
      };
      return corpo;
    },
  );

  /** Só o plano de cenas, para eu ver e ajustar antes de escrever. */
  app.post<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/capitulos/:n/plano',
    async (requisicao, resp) => {
      const pedido = PedidoDePlano.safeParse(requisicao.body ?? {});
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
      const historia = await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n);
      exigirLivre(historia.id, numero);
      if (await lerInfoDoCapitulo(caminhos, historia.id, numero)) {
        throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Este capítulo já tem texto.');
      }
      const tamanho = pedido.data.tamanho ?? historia.tamanho;
      const modelo = modeloOuErro(pedido.data.modelo, historia);
      const trabalho = await fila.criar({
        receita: 'gerar_capitulo',
        faixa: 'longa',
        historiaId: historia.id,
        capitulo: numero,
        parametros: {
          tamanho,
          soPlano: true,
          fazerPlano: true,
          ...(modelo ? { modelo } : {}),
        },
      });
      if (pedido.data.tamanho) {
        await atualizarHistoria(caminhos, historia.id, (atual) => ({ ...atual, tamanho }));
        avisar(historia.id);
      }
      return resp.status(201).send(resposta(trabalho.id));
    },
  );

  app.put<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/capitulos/:n/plano',
    async (requisicao) => {
      const edicao = EdicaoDoPlano.safeParse(requisicao.body);
      if (!edicao.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O plano não é válido.');
      await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n);
      const plano = await editarPlano(caminhos, requisicao.params.id, numero, edicao.data);
      if (!plano) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Este capítulo ainda não tem plano.');
      return plano;
    },
  );

  app.post<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/capitulos/:n/escrever',
    async (requisicao, resp) => {
      const pedido = PedidoDeEscrita.safeParse(requisicao.body ?? {});
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
      const historia = await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n);
      exigirLivre(historia.id, numero);
      const info = await lerInfoDoCapitulo(caminhos, historia.id, numero);
      if (info) {
        throw new ErroHttp(
          409,
          'ESTADO_INVALIDO',
          info.situacao === 'incompleto'
            ? 'Este capítulo parou no meio: use Continuar.'
            : 'Este capítulo já está escrito.',
        );
      }

      const tamanho = pedido.data.tamanho ?? historia.tamanho;
      const modelo = modeloOuErro(pedido.data.modelo, historia);
      const plano = await lerPlano(caminhos, historia.id, numero);
      const planoServe = plano !== undefined && plano.cenas.length === cenasDoTamanho(tamanho);
      if (plano && planoServe)
        await gravarPlano(caminhos, historia.id, { ...plano, aprovado: true });

      const trabalho = await fila.criar({
        receita: 'gerar_capitulo',
        faixa: 'longa',
        historiaId: historia.id,
        capitulo: numero,
        parametros: {
          tamanho,
          fazerPlano: !planoServe,
          ...(pedido.data.pedido ? { pedido: pedido.data.pedido } : {}),
          ...(modelo ? { modelo } : {}),
        },
      });

      // O planejamento acabou: a história passa a ser uma história em escrita.
      await atualizarHistoria(caminhos, historia.id, (atual) => {
        const nova: Historia = { ...atual, tamanho, situacao: 'escrevendo' };
        delete nova.rascunhoDoPassoAPasso;
        return nova;
      });
      avisar(historia.id);
      return resp.status(201).send(resposta(trabalho.id));
    },
  );

  /**
   * Retoma um capítulo incompleto. Se o trabalho que o escrevia ainda existe, ele continua do
   * ponto exato; senão um trabalho novo escreve as cenas que faltam. Com `cenaExtra`, acrescenta
   * uma cena a um capítulo que ficou abaixo do tamanho.
   */
  app.post<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/capitulos/:n/continuar',
    async (requisicao, resp) => {
      const pedido = PedidoParaContinuar.safeParse(requisicao.body ?? {});
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
      const historia = await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n);
      const info = await lerInfoDoCapitulo(caminhos, historia.id, numero);
      const modelo = modeloOuErro(pedido.data.modelo, historia);

      const paradoAinda = trabalhosDo(historia.id, numero).find(
        (trabalho) =>
          ESTADOS_PARADOS.has(trabalho.estado) &&
          trabalho.passos.some((p) => p.estado !== 'concluido'),
      );
      if (info?.situacao === 'incompleto' && paradoAinda) {
        try {
          await fila.continuar(paradoAinda.id);
        } catch (erro) {
          if (erro instanceof ErroDeEstado)
            throw new ErroHttp(409, 'ESTADO_INVALIDO', erro.message);
          throw erro;
        }
        return resp.status(201).send(resposta(paradoAinda.id));
      }

      exigirLivre(historia.id, numero);
      const texto = await lerTextoDoCapitulo(caminhos, historia.id, numero);
      if (!info || !texto)
        throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Este capítulo ainda não tem texto.');
      const tamanho = info.tamanho ?? historia.tamanho;
      const plano = await lerPlano(caminhos, historia.id, numero);
      if (!plano)
        throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Este capítulo não tem plano de cenas.');

      const cenasEscritas = contarCenas(texto.corpo);
      const completo = info.situacao !== 'incompleto';
      if (completo && (tamanho.tipo === 'curto' || cenasEscritas < 1)) {
        throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Este capítulo não precisa de mais uma cena.');
      }
      const trabalho = await fila.criar({
        receita: 'continuar_capitulo',
        faixa: 'longa',
        historiaId: historia.id,
        capitulo: numero,
        parametros: {
          tamanho,
          textoInicial: texto.corpo,
          ...(completo ? { cenaExtra: true } : {}),
          ...(info.ultimoPedido ? { pedido: info.ultimoPedido } : {}),
          ...(modelo ? { modelo } : {}),
        },
      });
      return resp.status(201).send(resposta(trabalho.id));
    },
  );
}
