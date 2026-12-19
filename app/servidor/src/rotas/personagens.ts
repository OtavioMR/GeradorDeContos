import type { FastifyInstance } from 'fastify';
import {
  MudancaDePersonagem,
  PedidoDeElenco,
  PedidoDeNovoPersonagem,
  type PersonagemDaGaleria,
} from '@gc/compartilhado';
import { ErroHttp } from '../erros.ts';
import { ErroHistoriaNaoEncontrada } from '../dominio/historias.ts';
import { moverCopiaParaALixeira, moverPersonagemParaALixeira } from '../dominio/lixeira.ts';
import {
  ErroDeCampoDaFicha,
  ErroPersonagemJaNaHistoria,
  ErroPersonagemNaoEncontrado,
  comHistorias,
  copiarParaOElenco,
  criarPersonagem,
  historiasPorPersonagem,
  lerCopia,
  lerPersonagemDaGaleria,
  listarElenco,
  listarPersonagens,
  mudarCopia,
  mudarPersonagem,
} from '../dominio/personagens.ts';
import type { Contexto } from '../servidor.ts';
import { MENSAGEM_INSPIRADO_EM_MIM } from '../trabalhos/receitas/tarefasEstruturadas.ts';

/** Galeria de personagens e elenco das histórias (01_produto.md, seção 4). */
export function rotasDePersonagens(app: FastifyInstance, contexto: Contexto): void {
  const { caminhos } = contexto;
  const avisarGaleria = () => contexto.eventos.emitir('dados-alterados', { tipo: 'personagens' });
  // O elenco também muda a história (`historia.elenco`) e a lista de histórias do personagem.
  const avisarElenco = () => {
    avisarGaleria();
    contexto.eventos.emitir('dados-alterados', { tipo: 'historias' });
  };

  /** Troca os erros do domínio por respostas no formato padrão. */
  const comTraducao = async <T>(acao: () => Promise<T>): Promise<T> => {
    try {
      return await acao();
    } catch (erro) {
      if (
        erro instanceof ErroPersonagemNaoEncontrado ||
        erro instanceof ErroHistoriaNaoEncontrada
      ) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
      }
      if (erro instanceof ErroPersonagemJaNaHistoria) {
        throw new ErroHttp(409, 'CONFLITO', erro.message);
      }
      if (erro instanceof ErroDeCampoDaFicha) {
        throw new ErroHttp(400, 'PEDIDO_INVALIDO', erro.message);
      }
      throw erro;
    }
  };

  const lerMudanca = (corpo: unknown): MudancaDePersonagem => {
    const mudanca = MudancaDePersonagem.safeParse(corpo);
    if (!mudanca.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'A mudança não é válida.');
    return mudanca.data;
  };

  app.get('/api/personagens', async () => {
    const [personagens, mapa] = await Promise.all([
      listarPersonagens(caminhos, (mensagem, dados) => app.log.warn(dados, mensagem)),
      historiasPorPersonagem(caminhos),
    ]);
    return personagens.map((personagem) => comHistorias(personagem, mapa));
  });

  app.post('/api/personagens', async (requisicao, resposta) => {
    const pedido = PedidoDeNovoPersonagem.safeParse(requisicao.body ?? {});
    if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
    if (pedido.data.inspiradoEmMim && pedido.data.jeitoDeCriar !== 'eu_preencho') {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', MENSAGEM_INSPIRADO_EM_MIM);
    }
    const criado = await comTraducao(() => criarPersonagem(caminhos, pedido.data));
    avisarGaleria();
    const corpo: PersonagemDaGaleria = { ...criado, historias: [] };
    return resposta.status(201).send(corpo);
  });

  app.get<{ Params: { id: string } }>('/api/personagens/:id', (requisicao) =>
    comTraducao(() => lerPersonagemDaGaleria(caminhos, requisicao.params.id)),
  );

  app.patch<{ Params: { id: string } }>('/api/personagens/:id', async (requisicao) => {
    const mudanca = lerMudanca(requisicao.body);
    if (mudanca.nestaHistoria !== undefined) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Isso só vale para o personagem de uma história.');
    }
    const { id } = requisicao.params;
    await comTraducao(() => mudarPersonagem(caminhos, id, mudanca));
    avisarGaleria();
    return comTraducao(() => lerPersonagemDaGaleria(caminhos, id));
  });

  app.delete<{ Params: { id: string } }>('/api/personagens/:id', async (requisicao) => {
    const id = await comTraducao(() => moverPersonagemParaALixeira(caminhos, requisicao.params.id));
    avisarGaleria();
    return { id };
  });

  // ------------------------------------------------------------------ elenco

  app.get<{ Params: { id: string } }>('/api/historias/:id/elenco', (requisicao) =>
    comTraducao(() =>
      listarElenco(caminhos, requisicao.params.id, (mensagem, dados) =>
        app.log.warn(dados, mensagem),
      ),
    ),
  );

  app.post<{ Params: { id: string } }>(
    '/api/historias/:id/elenco',
    async (requisicao, resposta) => {
      const pedido = PedidoDeElenco.safeParse(requisicao.body);
      if (!pedido.success) throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'O pedido não é válido.');
      const copia = await comTraducao(() =>
        copiarParaOElenco(caminhos, requisicao.params.id, pedido.data.personagemId),
      );
      avisarElenco();
      return resposta.status(201).send(copia);
    },
  );

  app.get<{ Params: { id: string; personagemId: string } }>(
    '/api/historias/:id/elenco/:personagemId',
    (requisicao) =>
      comTraducao(() => lerCopia(caminhos, requisicao.params.id, requisicao.params.personagemId)),
  );

  app.patch<{ Params: { id: string; personagemId: string } }>(
    '/api/historias/:id/elenco/:personagemId',
    async (requisicao) => {
      const mudanca = lerMudanca(requisicao.body);
      const copia = await comTraducao(() =>
        mudarCopia(caminhos, requisicao.params.id, requisicao.params.personagemId, mudanca),
      );
      avisarElenco();
      return copia;
    },
  );

  app.delete<{ Params: { id: string; personagemId: string } }>(
    '/api/historias/:id/elenco/:personagemId',
    async (requisicao) => {
      const id = await comTraducao(() =>
        moverCopiaParaALixeira(caminhos, requisicao.params.id, requisicao.params.personagemId),
      );
      avisarElenco();
      return { id };
    },
  );
}
