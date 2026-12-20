import type { FastifyInstance } from 'fastify';
import {
  MudancaDeCapituloDoMapa,
  PedidoDeGerarMapa,
  PedidoDeRefazerCapituloDoMapa,
  PedidoParaDividirCapitulo,
  PedidoParaGravarMapa,
  PedidoParaJuntarCapitulos,
  PedidoParaMudarTotal,
  PedidoParaTransformarEmSerie,
  planoDaMudancaDeTotal,
  type RespostaDeMudarTotal,
  PedidoParaReordenarMapa,
  type RespostaDeTarefa,
  type RespostaDoMapa,
} from '@gc/compartilhado';
import { lerTextoDoCapitulo } from '../dominio/capitulos.ts';
import { ErroHistoriaNaoEncontrada, lerHistoria } from '../dominio/historias.ts';
import {
  ErroDoMapa,
  aplicarMudancaDeTotal,
  capitulosComTexto,
  dividirCapituloDoMapa,
  editarCapituloDoMapa,
  gravarMapaCompleto,
  juntarCapitulosDoMapa,
  lerMapa,
  lerVersaoDoMapa,
  listarVersoesDoMapa,
  reordenarMapa,
  restaurarVersaoDoMapa,
} from '../dominio/mapa.ts';
import { ErroHttp } from '../erros.ts';
import type { Contexto } from '../servidor.ts';

async function comErro<T>(acao: () => Promise<T>): Promise<T> {
  try {
    return await acao();
  } catch (erro) {
    if (erro instanceof ErroHistoriaNaoEncontrada) {
      throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
    }
    if (erro instanceof ErroDoMapa) {
      if (erro.codigo === 'CONFLITO') throw new ErroHttp(409, 'CONFLITO', erro.message);
      if (erro.codigo === 'ESTADO_INVALIDO') {
        throw new ErroHttp(409, 'ESTADO_INVALIDO', erro.message);
      }
      if (erro.codigo === 'PEDIDO_INVALIDO') {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', erro.message);
      }
      throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
    }
    throw erro;
  }
}

const lerNumero = (valor: string): number => {
  if (!/^[1-9]\d*$/.test(valor)) {
    throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Número inválido.');
  }
  return Number.parseInt(valor, 10);
};

export function rotasDeMapa(app: FastifyInstance, contexto: Contexto): void {
  const { caminhos, eventos, fila, ia } = contexto;

  const avisarMudanca = (historiaId: string, comHistoria = false) => {
    eventos.emitir('dados-alterados', { tipo: 'mapa', id: historiaId });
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

  /** Mudar o rumo com algo escrevendo ou planejando a mesma história misturaria as versões. */
  const exigirHistoriaParada = (historiaId: string) => {
    const ocupada = fila
      .listar()
      .some(
        (t) =>
          t.historiaId === historiaId &&
          t.faixa === 'longa' &&
          (t.estado === 'rodando' ||
            t.estado === 'na_fila' ||
            t.estado === 'pausado' ||
            t.estado === 'aguardando_decisao'),
      );
    if (ocupada) {
      throw new ErroHttp(
        409,
        'ESTADO_INVALIDO',
        'Há um trabalho em andamento nesta história. Espere terminar ou cancele em Atividade.',
      );
    }
  };

  const ultimoTrabalhoDoMapa = (historiaId: string): string | null => {
    const doMapa = fila
      .listar()
      .filter(
        (t) =>
          t.historiaId === historiaId &&
          (t.receita === 'gerar_mapa' ||
            t.receita === 'replanejar_capitulo' ||
            t.receita === 'replanejar_restante'),
      )
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    const ativo = doMapa.find(
      (t) => t.estado === 'rodando' || t.estado === 'na_fila' || t.estado === 'aguardando_decisao',
    );
    return (ativo ?? doMapa[0])?.id ?? null;
  };

  app.get<{ Params: { id: string } }>('/api/historias/:id/mapa', (requisicao) =>
    comErro(async (): Promise<RespostaDoMapa> => {
      const historia = await lerHistoria(caminhos, requisicao.params.id);
      const [mapa, versoes] = await Promise.all([
        lerMapa(caminhos, historia.id),
        listarVersoesDoMapa(caminhos, historia.id),
      ]);
      const acontecimentos = historia.acontecimentos.filter(
        (ac) => ac.oculto !== true && ac.descricao.trim() !== '',
      );
      return {
        mapa,
        capitulosComTexto: await capitulosComTexto(caminhos, historia.id),
        acontecimentos,
        versoes,
        trabalhoId: ultimoTrabalhoDoMapa(historia.id),
      };
    }),
  );

  app.put<{ Params: { id: string } }>('/api/historias/:id/mapa', (requisicao) =>
    comErro(async () => {
      const pedido = PedidoParaGravarMapa.safeParse(requisicao.body);
      if (!pedido.success) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Os dados do mapa não são válidos.');
      }
      const salvo = await gravarMapaCompleto(
        caminhos,
        requisicao.params.id,
        pedido.data.mapa,
        pedido.data.versaoEsperada,
      );
      avisarMudanca(requisicao.params.id, true);
      return salvo;
    }),
  );

  app.patch<{ Params: { id: string; numero: string } }>(
    '/api/historias/:id/mapa/capitulos/:numero',
    (requisicao) =>
      comErro(async () => {
        const numero = lerNumero(requisicao.params.numero);
        const pedido = MudancaDeCapituloDoMapa.safeParse(requisicao.body);
        if (!pedido.success) {
          throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A mudança do capítulo não é válida.');
        }
        const salvo = await editarCapituloDoMapa(
          caminhos,
          requisicao.params.id,
          numero,
          pedido.data,
        );
        avisarMudanca(
          requisicao.params.id,
          pedido.data.tamanho !== undefined || pedido.data.acontecimentos !== undefined,
        );
        return salvo;
      }),
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/mapa/gerar', (requisicao, resposta) =>
    comErro(async () => {
      const pedido = PedidoDeGerarMapa.safeParse(requisicao.body ?? {});
      if (!pedido.success) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido para gerar o mapa não é válido.');
      }
      conferirModelo(pedido.data.modelo);
      const historia = await lerHistoria(caminhos, requisicao.params.id);
      if (historia.tipo !== 'serie' || !historia.serie) {
        throw new ErroHttp(409, 'ESTADO_INVALIDO', 'O mapa de capítulos só existe em séries.');
      }
      const modelo = pedido.data.modelo ?? historia.ia?.planejamento;
      const trabalho = await fila.criar({
        receita: 'gerar_mapa',
        faixa: 'longa',
        historiaId: historia.id,
        parametros: { ...(modelo ? { modelo } : {}) },
      });
      const corpo: RespostaDeTarefa = { trabalhoId: trabalho.id };
      return resposta.status(201).send(corpo);
    }),
  );

  app.post<{ Params: { id: string; numero: string } }>(
    '/api/historias/:id/mapa/capitulos/:numero/refazer',
    (requisicao, resposta) =>
      comErro(async () => {
        const numero = lerNumero(requisicao.params.numero);
        const pedido = PedidoDeRefazerCapituloDoMapa.safeParse(requisicao.body ?? {});
        if (!pedido.success) {
          throw new ErroHttp(
            400,
            'PEDIDO_INVALIDO',
            'O pedido para refazer o capítulo não é válido.',
          );
        }
        conferirModelo(pedido.data.modelo);
        const historia = await lerHistoria(caminhos, requisicao.params.id);
        const mapa = await lerMapa(caminhos, historia.id);
        if (!mapa) {
          throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
        }
        const alvo = mapa.capitulos.find((c) => c.numero === numero);
        if (!alvo) {
          throw new ErroHttp(404, 'NAO_ENCONTRADO', `Não achei o capítulo ${numero}.`);
        }
        if (alvo.travado || alvo.situacao !== 'planejado') {
          throw new ErroHttp(
            409,
            'ESTADO_INVALIDO',
            'Não dá para refazer um capítulo travado ou já escrito.',
          );
        }
        const modelo = pedido.data.modelo ?? historia.ia?.planejamento;
        const trabalho = await fila.criar({
          receita: 'replanejar_capitulo',
          faixa: 'rapida',
          historiaId: historia.id,
          capitulo: numero,
          parametros: {
            numero,
            ...(pedido.data.instrucao ? { instrucao: pedido.data.instrucao } : {}),
            ...(modelo ? { modelo } : {}),
          },
        });
        const corpo: RespostaDeTarefa = { trabalhoId: trabalho.id };
        return resposta.status(201).send(corpo);
      }),
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/mapa/reordenar', (requisicao) =>
    comErro(async () => {
      const pedido = PedidoParaReordenarMapa.safeParse(requisicao.body);
      if (!pedido.success) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A nova ordem dos capítulos não é válida.');
      }
      const salvo = await reordenarMapa(
        caminhos,
        requisicao.params.id,
        pedido.data.ordem,
        pedido.data.versaoEsperada,
      );
      avisarMudanca(requisicao.params.id, true);
      return salvo;
    }),
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/mapa/juntar', (requisicao) =>
    comErro(async () => {
      const pedido = PedidoParaJuntarCapitulos.safeParse(requisicao.body);
      if (!pedido.success) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido para juntar capítulos não é válido.');
      }
      const salvo = await juntarCapitulosDoMapa(
        caminhos,
        requisicao.params.id,
        pedido.data.numero,
        pedido.data.versaoEsperada,
      );
      avisarMudanca(requisicao.params.id, true);
      return salvo;
    }),
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/mapa/dividir', (requisicao) =>
    comErro(async () => {
      const pedido = PedidoParaDividirCapitulo.safeParse(requisicao.body);
      if (!pedido.success) {
        throw new ErroHttp(
          400,
          'PEDIDO_INVALIDO',
          'O pedido para dividir o capítulo não é válido.',
        );
      }
      const salvo = await dividirCapituloDoMapa(
        caminhos,
        requisicao.params.id,
        pedido.data.numero,
        pedido.data,
      );
      avisarMudanca(requisicao.params.id, true);
      return salvo;
    }),
  );

  app.get<{ Params: { id: string } }>('/api/historias/:id/mapa/versoes', (requisicao) =>
    comErro(() => listarVersoesDoMapa(caminhos, requisicao.params.id)),
  );

  app.get<{ Params: { id: string; v: string } }>(
    '/api/historias/:id/mapa/versoes/:v',
    (requisicao) =>
      comErro(async () => {
        const numero = lerNumero(requisicao.params.v);
        const versao = await lerVersaoDoMapa(caminhos, requisicao.params.id, numero);
        if (!versao) {
          throw new ErroHttp(404, 'NAO_ENCONTRADO', `Não achei a versão ${numero} do mapa.`);
        }
        return versao;
      }),
  );

  app.post<{ Params: { id: string; v: string } }>(
    '/api/historias/:id/mapa/versoes/:v/restaurar',
    (requisicao) =>
      comErro(async () => {
        const numero = lerNumero(requisicao.params.v);
        const salvo = await restaurarVersaoDoMapa(caminhos, requisicao.params.id, numero);
        avisarMudanca(requisicao.params.id, true);
        return salvo;
      }),
  );

  app.post<{ Params: { id: string } }>('/api/historias/:id/mapa/total', (requisicao, resposta) =>
    comErro(async () => {
      const pedido = PedidoParaMudarTotal.safeParse(requisicao.body);
      if (!pedido.success) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Esse número de capítulos não é válido.');
      }
      const { total, instrucao, versaoEsperada } = pedido.data;
      conferirModelo(pedido.data.modelo);
      const historia = await lerHistoria(caminhos, requisicao.params.id);
      const mapa = await lerMapa(caminhos, historia.id);
      if (!mapa) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Esta série ainda não tem mapa de capítulos.');
      }
      if (mapa.versao !== versaoEsperada) {
        throw new ErroHttp(409, 'CONFLITO', 'O mapa mudou em outra janela. Recarregue antes.');
      }
      if (total === mapa.capitulos.length) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A série já tem esse número de capítulos.');
      }
      exigirHistoriaParada(historia.id);
      const comTexto = await capitulosComTexto(caminhos, historia.id);
      const plano = planoDaMudancaDeTotal(mapa.capitulos, total, comTexto);
      if (total < plano.minimo) {
        throw new ErroHttp(
          409,
          'ESTADO_INVALIDO',
          `A série não pode ter menos de ${plano.minimo} capítulos: há capítulos escritos ou travados.`,
        );
      }
      const numeros = [...plano.replanejados, ...plano.novos];
      if (numeros.length === 0) {
        // Só há capítulos a cortar: não precisa gastar IA.
        await aplicarMudancaDeTotal(caminhos, historia.id, total, [], []);
        avisarMudanca(historia.id, true);
        const direto: RespostaDeMudarTotal = { trabalhoId: null };
        return resposta.status(200).send(direto);
      }
      const modelo = pedido.data.modelo ?? historia.ia?.planejamento;
      const trabalho = await fila.criar({
        receita: 'replanejar_restante',
        faixa: 'longa',
        historiaId: historia.id,
        parametros: {
          total,
          numeros,
          ...(instrucao?.trim() ? { instrucao } : {}),
          ...(modelo ? { modelo } : {}),
        },
      });
      const corpo: RespostaDeMudarTotal = { trabalhoId: trabalho.id };
      return resposta.status(201).send(corpo);
    }),
  );

  app.post<{ Params: { id: string } }>(
    '/api/historias/:id/transformar-em-serie',
    (requisicao, resposta) =>
      comErro(async () => {
        const pedido = PedidoParaTransformarEmSerie.safeParse(requisicao.body);
        if (!pedido.success) {
          throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido para virar série não é válido.');
        }
        conferirModelo(pedido.data.modelo);
        const historia = await lerHistoria(caminhos, requisicao.params.id);
        if (historia.tipo !== 'conto') {
          throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Esta história já é uma série.');
        }
        const texto = await lerTextoDoCapitulo(caminhos, historia.id, 1);
        if (!texto || texto.corpo.trim() === '') {
          throw new ErroHttp(409, 'ESTADO_INVALIDO', 'Escreva o conto antes de virar série.');
        }
        exigirHistoriaParada(historia.id);
        const { capitulos, tamanho, instrucao } = pedido.data;
        const modelo = pedido.data.modelo ?? historia.ia?.planejamento;
        const trabalho = await fila.criar({
          receita: 'transformar_em_serie',
          faixa: 'longa',
          historiaId: historia.id,
          parametros: {
            capitulos,
            ...(tamanho ? { tamanho } : {}),
            ...(instrucao?.trim() ? { instrucao } : {}),
            ...(modelo ? { modelo } : {}),
          },
        });
        const corpo: RespostaDeTarefa = { trabalhoId: trabalho.id };
        return resposta.status(201).send(corpo);
      }),
  );
}
