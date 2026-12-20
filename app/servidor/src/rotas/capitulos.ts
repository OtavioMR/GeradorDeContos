import type { FastifyInstance } from 'fastify';
import {
  AJUSTES_RAPIDOS,
  MAX_PALAVRAS_DO_TRECHO,
  EdicaoDoPlano,
  PedidoDeAplicarRevisao,
  PedidoDeAvaliacao,
  PedidoDeEdicao,
  PedidoDeMudanca,
  PedidoDeRevisarCapitulo,
  PedidoDeTrecho,
  PedidoParaRefazer,
  PedidoDeEscrita,
  PedidoDePlano,
  PedidoParaContinuar,
  cenasDoTamanho,
  tamanhoDoCapitulo,
  type Historia,
  type RespostaDeAplicarRevisao,
  type RespostaDeCapitulo,
  type RespostaDeIgnorarAviso,
  type RespostaDeRaioX,
  type RespostaDeTarefa,
  type Tamanho,
  type Trabalho,
} from '@gc/compartilhado';
import { analisarRaioX } from '../analise/raioX.ts';
import { localizarTrecho } from '../analise/trecho.ts';
import { contarPalavras } from '../ia/posprocessamento.ts';
import {
  aplicarAvisosDeRevisao,
  avaliarCapitulo,
  contarCenas,
  editarPlano,
  editarTexto,
  enriquecerAvisosDeRevisao,
  ignorarAvisoDeRevisao,
  lerVersao,
  recalcularProgressoDaHistoria,
  salvarCapitulo,
  gravarPlano,
  lerInfoDoCapitulo,
  lerPlano,
  lerTextoDoCapitulo,
  listarCapitulos,
} from '../dominio/capitulos.ts';
import { lerConfig } from '../dominio/config.ts';
import { lerRegras } from '../dominio/gosto.ts';
import { ErroHistoriaNaoEncontrada, atualizarHistoria, lerHistoria } from '../dominio/historias.ts';
import { atualizarTamanhoNoMapa } from '../dominio/mapa.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';
import { ErroDeEstado, novoIdDeTrabalho } from '../trabalhos/fila.ts';
import { nomesConhecidosDaHistoria } from '../trabalhos/receitas/revisao.ts';

const RECEITAS_DO_CAPITULO = new Set([
  'gerar_capitulo',
  'continuar_capitulo',
  'refazer_capitulo',
  'mudar_algo',
  'ajuste_rapido',
  'revisar_capitulo',
  'reescrever_trecho',
]);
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

  /** Um conto aceita só o capítulo 1; uma série aceita de 1 até `capitulosPlanejados`. */
  const numeroOuErro = (bruto: string, historia: Historia): number => {
    const numero = Number(bruto);
    if (!Number.isInteger(numero) || numero < 1) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O número do capítulo não é válido.');
    }
    const limite =
      historia.tipo === 'serie' && historia.serie ? historia.serie.capitulosPlanejados : 1;
    if (numero > limite) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esse capítulo não existe.');
    return numero;
  };

  const mesmoTamanho = (a: Tamanho, b: Tamanho): boolean => {
    if (a.tipo !== b.tipo) return false;
    if (a.tipo === 'personalizado' && b.tipo === 'personalizado') {
      return a.palavras === b.palavras && a.cenas === b.cenas;
    }
    return true;
  };

  /**
   * Em conto, muda `historia.tamanho`. Em série, grava ou remove só a exceção do capítulo em
   * `serie.tamanhoPorCapitulo` (e no mapa), preservando o tamanho padrão da série.
   */
  const aplicarTamanhoEscolhido = async (
    historia: Historia,
    numero: number,
    tamanho: Tamanho,
    opcoes?: { iniciarEscrita?: boolean },
  ): Promise<void> => {
    if (historia.tipo === 'serie' && historia.serie) {
      const ehPadrao = mesmoTamanho(tamanho, historia.tamanho);
      await atualizarHistoria(caminhos, historia.id, (atual) => {
        const serie = atual.serie;
        const mapaDeTamanhos: Record<string, Tamanho> = { ...(serie?.tamanhoPorCapitulo ?? {}) };
        if (ehPadrao) delete mapaDeTamanhos[String(numero)];
        else mapaDeTamanhos[String(numero)] = tamanho;
        const nova: Historia = {
          ...atual,
          ...(opcoes?.iniciarEscrita ? { situacao: 'escrevendo' } : {}),
          ...(serie
            ? {
                serie: {
                  capitulosPlanejados: serie.capitulosPlanejados,
                  ...(Object.keys(mapaDeTamanhos).length > 0
                    ? { tamanhoPorCapitulo: mapaDeTamanhos }
                    : {}),
                },
              }
            : {}),
        };
        if (opcoes?.iniciarEscrita) delete nova.rascunhoDoPassoAPasso;
        return nova;
      });
      await atualizarTamanhoNoMapa(caminhos, historia.id, numero, ehPadrao ? null : tamanho);
    } else {
      await atualizarHistoria(caminhos, historia.id, (atual) => {
        const nova: Historia = {
          ...atual,
          tamanho,
          ...(opcoes?.iniciarEscrita ? { situacao: 'escrevendo' } : {}),
        };
        if (opcoes?.iniciarEscrita) delete nova.rascunhoDoPassoAPasso;
        return nova;
      });
    }
    avisar(historia.id);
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
      const historia = await historiaOuErro(id);
      const numero = numeroOuErro(requisicao.params.n, historia);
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
        ...(info?.revisao
          ? { revisaoAvisos: enriquecerAvisosDeRevisao(info.revisao, texto?.corpo ?? '') }
          : {}),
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
      const numero = numeroOuErro(requisicao.params.n, historia);
      exigirLivre(historia.id, numero);
      if (await lerInfoDoCapitulo(caminhos, historia.id, numero)) {
        throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Este capítulo já tem texto.');
      }
      const tamanho = pedido.data.tamanho ?? tamanhoDoCapitulo(historia, numero);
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
        await aplicarTamanhoEscolhido(historia, numero, tamanho);
      }
      return resp.status(201).send(resposta(trabalho.id));
    },
  );

  app.put<{ Params: { id: string; n: string } }>(
    '/api/historias/:id/capitulos/:n/plano',
    async (requisicao) => {
      const edicao = EdicaoDoPlano.safeParse(requisicao.body);
      if (!edicao.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O plano não é válido.');
      const historia = await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n, historia);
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
      const numero = numeroOuErro(requisicao.params.n, historia);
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

      const tamanho = pedido.data.tamanho ?? tamanhoDoCapitulo(historia, numero);
      const modelo = modeloOuErro(pedido.data.modelo, historia);
      const [plano, config] = await Promise.all([
        lerPlano(caminhos, historia.id, numero),
        lerConfig(caminhos),
      ]);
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
          ...(historia.tipo === 'serie' ? { registrarContinuidade: true } : {}),
          ...(config.escrita.revisaoAutomatica ? { revisarCapitulo: true } : {}),
          ...(pedido.data.pedido ? { pedido: pedido.data.pedido } : {}),
          ...(modelo ? { modelo } : {}),
        },
      });

      // O planejamento acabou: a história passa a ser uma história em escrita.
      if (pedido.data.tamanho) {
        await aplicarTamanhoEscolhido(historia, numero, tamanho, { iniciarEscrita: true });
      } else {
        await atualizarHistoria(caminhos, historia.id, (atual) => {
          const nova: Historia = { ...atual, situacao: 'escrevendo' };
          delete nova.rascunhoDoPassoAPasso;
          return nova;
        });
        avisar(historia.id);
      }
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
      const numero = numeroOuErro(requisicao.params.n, historia);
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
      const tamanho = info.tamanho ?? tamanhoDoCapitulo(historia, numero);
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
          ...(historia.tipo === 'serie' ? { registrarContinuidade: true } : {}),
          ...(info.ultimoPedido ? { pedido: info.ultimoPedido } : {}),
          ...(modelo ? { modelo } : {}),
        },
      });
      return resp.status(201).send(resposta(trabalho.id));
    },
  );

  /** O capítulo com texto e nada andando sobre ele: o ponto de partida de um ajuste. */
  const prontoOuErro = async (bruto: { id: string; n: string }) => {
    const historia = await historiaOuErro(bruto.id);
    const numero = numeroOuErro(bruto.n, historia);
    exigirLivre(historia.id, numero);
    const info = await lerInfoDoCapitulo(caminhos, historia.id, numero);
    const texto = await lerTextoDoCapitulo(caminhos, historia.id, numero);
    if (!info || !texto) {
      throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Este capítulo ainda não tem texto.');
    }
    return { historia, numero, info, texto };
  };

  const guardarPalavras = async (historiaId: string) => {
    await recalcularProgressoDaHistoria(caminhos, historiaId);
    avisar(historiaId);
  };

  type DoCapitulo = { Params: { id: string; n: string } };

  app.post<DoCapitulo>('/api/historias/:id/capitulos/:n/refazer', async (requisicao, resp) => {
    const pedido = PedidoParaRefazer.safeParse(requisicao.body ?? {});
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    const { historia, numero, info } = await prontoOuErro(requisicao.params);
    const tamanho = info.tamanho ?? historia.tamanho;
    const modelo = modeloOuErro(pedido.data.modelo, historia);
    const plano = await lerPlano(caminhos, historia.id, numero);
    const planoServe = plano !== undefined && plano.cenas.length === cenasDoTamanho(tamanho);
    const trabalho = await fila.criar({
      receita: 'refazer_capitulo',
      faixa: 'longa',
      historiaId: historia.id,
      capitulo: numero,
      parametros: {
        tamanho,
        refazer: true,
        fazerPlano: pedido.data.planoNovo === true || !planoServe,
        ...(historia.tipo === 'serie' ? { registrarContinuidade: true } : {}),
        ...(pedido.data.instrucao ? { instrucao: pedido.data.instrucao } : {}),
        ...(info.ultimoPedido ? { pedido: info.ultimoPedido } : {}),
        ...(modelo ? { modelo } : {}),
      },
    });
    return resp.status(201).send(resposta(trabalho.id));
  });

  app.post<DoCapitulo>('/api/historias/:id/capitulos/:n/mudar', async (requisicao, resp) => {
    const pedido = PedidoDeMudanca.safeParse(requisicao.body ?? {});
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    const { historia, numero, info, texto } = await prontoOuErro(requisicao.params);
    if (info.situacao === 'incompleto') {
      throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Termine o capítulo antes de mudar algo.');
    }
    const { ajuste } = pedido.data;
    const modelo = modeloOuErro(pedido.data.modelo, historia);
    const trabalho = await fila.criar({
      receita: ajuste ? 'ajuste_rapido' : 'mudar_algo',
      faixa: 'longa',
      historiaId: historia.id,
      capitulo: numero,
      parametros: {
        textoInicial: texto.corpo,
        instrucao: ajuste ? AJUSTES_RAPIDOS[ajuste].instrucao : pedido.data.pedido,
        fator: ajuste ? AJUSTES_RAPIDOS[ajuste].fator : 1,
        ...(historia.tipo === 'serie' ? { registrarContinuidade: true } : {}),
        ...(modelo ? { modelo } : {}),
      },
    });
    return resp.status(201).send(resposta(trabalho.id));
  });

  /**
   * Menu de seleção: reescreve, alonga, encurta ou muda o tom ou a fala de um trecho. É um
   * trabalho rápido; o trecho novo entra numa versão nova quando ele termina.
   */
  app.post<DoCapitulo>('/api/historias/:id/capitulos/:n/trecho', async (requisicao, resp) => {
    const pedido = PedidoDeTrecho.safeParse(requisicao.body);
    if (!pedido.success) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Diga como o trecho deve ficar.');
    }
    const { historia, numero, info, texto } = await prontoOuErro(requisicao.params);
    if (info.situacao === 'incompleto') {
      throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Termine o capítulo antes de ajustar um trecho.');
    }
    const lugar = localizarTrecho(texto.corpo, pedido.data.trecho);
    if (!lugar.achou) {
      const mensagens = {
        nao_achou: 'Não encontrei esse trecho no texto. Selecione de novo.',
        varias_vezes: 'Esse trecho aparece mais de uma vez. Selecione um pedaço maior.',
        atravessa_cena: 'O trecho atravessa uma mudança de cena. Selecione dentro de uma cena só.',
      } as const;
      throw new ErroHttp(422, 'PEDIDO_INVALIDO', mensagens[lugar.motivo]);
    }
    if (contarPalavras(lugar.texto) > MAX_PALAVRAS_DO_TRECHO) {
      throw new ErroHttp(
        400,
        'PEDIDO_INVALIDO',
        `Esse trecho é grande demais. Selecione até ${MAX_PALAVRAS_DO_TRECHO} palavras.`,
      );
    }
    const modelo = modeloOuErro(pedido.data.modelo, historia);
    const { acao, instrucao } = pedido.data;
    const trabalho = await fila.criar({
      receita: 'reescrever_trecho',
      faixa: 'rapida',
      historiaId: historia.id,
      capitulo: numero,
      parametros: {
        acao,
        original: lugar.texto,
        antes: texto.corpo.slice(Math.max(0, lugar.inicio - 1200), lugar.inicio).trim(),
        depois: texto.corpo.slice(lugar.fim, lugar.fim + 600).trim(),
        versaoBase: info.versaoAtual,
        ...(instrucao ? { instrucao } : {}),
        ...(modelo ? { modelo } : {}),
      },
    });
    return resp.status(201).send(resposta(trabalho.id));
  });

  app.put<DoCapitulo>('/api/historias/:id/capitulos/:n/texto', async (requisicao) => {
    const pedido = PedidoDeEdicao.safeParse(requisicao.body);
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O texto não é válido.');
    const { historia, numero, texto } = await prontoOuErro(requisicao.params);
    if (texto.corpo !== pedido.data.anterior.trim()) {
      throw new ErroHttp(409, 'CONFLITO', 'Este capítulo mudou em outra janela.');
    }
    const info = await editarTexto(caminhos, historia.id, numero, pedido.data.texto);
    if (!info) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esse capítulo não existe.');
    await guardarPalavras(historia.id);
    return info;
  });

  app.get<{ Params: { id: string; n: string; v: string } }>(
    '/api/historias/:id/capitulos/:n/versoes/:v',
    async (requisicao) => {
      const { id, v } = requisicao.params;
      const historia = await historiaOuErro(id);
      const versao = await lerVersao(
        caminhos,
        id,
        numeroOuErro(requisicao.params.n, historia),
        Number(v),
      );
      if (!versao) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Essa versão não existe.');
      return { titulo: versao.titulo, texto: versao.corpo };
    },
  );

  /** Restaurar cria uma versão nova com o texto daquela; nada é sobrescrito. */
  app.post<{ Params: { id: string; n: string; v: string } }>(
    '/api/historias/:id/capitulos/:n/versoes/:v/usar',
    async (requisicao) => {
      const { historia, numero, info } = await prontoOuErro(requisicao.params);
      const escolhida = Number(requisicao.params.v);
      const versao = await lerVersao(caminhos, historia.id, numero, escolhida);
      if (!versao) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Essa versão não existe.');
      if (escolhida === info.versaoAtual) return info;
      const nova = await salvarCapitulo(caminhos, historia.id, numero, {
        titulo: versao.titulo,
        corpo: versao.corpo,
        situacao: 'pronto',
        trabalho: novoIdDeTrabalho(),
        motivo: 'restaurado',
        instrucao: `Versão ${escolhida}`,
      });
      await guardarPalavras(historia.id);
      return nova;
    },
  );

  app.put<DoCapitulo>('/api/historias/:id/capitulos/:n/avaliacao', async (requisicao) => {
    const pedido = PedidoDeAvaliacao.safeParse(requisicao.body);
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A avaliação não é válida.');
    const historia = await historiaOuErro(requisicao.params.id);
    const numero = numeroOuErro(requisicao.params.n, historia);
    const { nota, comentario } = pedido.data;
    const info = await avaliarCapitulo(caminhos, historia.id, numero, nota, comentario);
    if (!info) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esse capítulo não existe.');
    avisar(historia.id);
    return info;
  });

  /** Raio-x local do texto, na hora e sem IA (04_ia.md, seção 12.3). */
  app.get<DoCapitulo>('/api/historias/:id/capitulos/:n/raio-x', async (requisicao) => {
    const historia = await historiaOuErro(requisicao.params.id);
    const numero = numeroOuErro(requisicao.params.n, historia);
    const [texto, textoAnterior, regras, nomes] = await Promise.all([
      lerTextoDoCapitulo(caminhos, historia.id, numero),
      numero > 1 ? lerTextoDoCapitulo(caminhos, historia.id, numero - 1) : undefined,
      lerRegras(caminhos),
      nomesConhecidosDaHistoria(caminhos, historia.id),
    ]);
    if (!texto || texto.corpo.trim() === '') {
      throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Este capítulo ainda não tem texto.');
    }
    const corpo: RespostaDeRaioX = {
      raioX: analisarRaioX({
        corpo: texto.corpo,
        textoAnterior: textoAnterior?.corpo,
        regras,
        nomesConhecidos: nomes,
      }),
    };
    return corpo;
  });

  /** Dispara a revisão por IA (`revisar_capitulo`) sobre um capítulo pronto. */
  app.post<DoCapitulo>('/api/historias/:id/capitulos/:n/revisar', async (requisicao, resp) => {
    const pedido = PedidoDeRevisarCapitulo.safeParse(requisicao.body ?? {});
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    const { historia, numero, info } = await prontoOuErro(requisicao.params);
    if (info.situacao === 'incompleto') {
      throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Termine o capítulo antes de revisar.');
    }
    if (pedido.data.modelo !== undefined && !ia.modelosDisponiveis().includes(pedido.data.modelo)) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Essa IA não existe nesta versão do app.');
    }
    const modelo = pedido.data.modelo ?? historia.ia?.revisao;
    const trabalho = await fila.criar({
      receita: 'revisar_capitulo',
      faixa: 'longa',
      historiaId: historia.id,
      capitulo: numero,
      parametros: {
        ...(modelo ? { modelo } : {}),
      },
    });
    return resp.status(201).send(resposta(trabalho.id));
  });

  /** Aplica 1 ou vários avisos abertos da revisão, criando uma única versão `revisao_aplicada`. */
  app.post<DoCapitulo>('/api/historias/:id/capitulos/:n/revisao/aplicar', async (requisicao) => {
    const pedido = PedidoDeAplicarRevisao.safeParse(requisicao.body);
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    const { historia, numero, info } = await prontoOuErro(requisicao.params);
    if (!info.revisao) {
      throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Este capítulo ainda não tem revisão.');
    }
    const resultado = await aplicarAvisosDeRevisao(
      caminhos,
      historia.id,
      numero,
      pedido.data.avisoIds,
      novoIdDeTrabalho(),
    );
    if (!resultado) {
      throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Não encontrei a revisão deste capítulo.');
    }
    if (resultado.aplicados === 0) {
      throw new ErroHttp(
        409,
        'ESTADO_INVALIDO',
        'Nenhum aviso pôde ser aplicado porque o trecho não aparece exatamente uma vez.',
      );
    }
    await guardarPalavras(historia.id);
    const corpo: RespostaDeAplicarRevisao = resultado;
    return corpo;
  });

  /** Ignora um aviso da revisão para que ele não volte em revisões futuras. */
  app.post<{ Params: { id: string; n: string; avisoId: string } }>(
    '/api/historias/:id/capitulos/:n/revisao/:avisoId/ignorar',
    async (requisicao) => {
      const historia = await historiaOuErro(requisicao.params.id);
      const numero = numeroOuErro(requisicao.params.n, historia);
      const texto = await lerTextoDoCapitulo(caminhos, historia.id, numero);
      const info = await ignorarAvisoDeRevisao(
        caminhos,
        historia.id,
        numero,
        requisicao.params.avisoId,
      );
      if (!info) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esse aviso não existe.');
      avisar(historia.id);
      const corpo: RespostaDeIgnorarAviso = {
        capitulo: info,
        revisaoAvisos: enriquecerAvisosDeRevisao(info.revisao, texto?.corpo ?? ''),
      };
      return corpo;
    },
  );
}
