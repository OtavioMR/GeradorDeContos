import { afterEach, describe, expect, it } from 'vitest';
import {
  EstadoDasIAs,
  RespostaDeTarefa,
  ResultadoDoTesteDeIA,
  RetratoDoTrabalho,
  Trabalho,
  type EstadoDoTrabalho,
} from '@gc/compartilhado';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
afterEach(async () => {
  await ambiente.fechar();
});

const pedir = (
  metodo: 'GET' | 'POST',
  url: string,
  corpo?: object,
  headers: object = cabecalhosValidos,
) =>
  ambiente.app.inject({
    method: metodo,
    url,
    headers: headers as Record<string, string>,
    ...(corpo ? { payload: corpo } : {}),
  });

const criarTarefa = async (parametros: object = {}) => {
  const resposta = await pedir('POST', '/api/tarefas', {
    tarefa: 'testar_ia',
    parametros: { modelo: 'falso', palavras: 30, ...parametros },
  });
  expect(resposta.statusCode).toBe(201);
  return RespostaDeTarefa.parse(resposta.json()).trabalhoId;
};

async function ate(id: string, estado: EstadoDoTrabalho, ms = 5000) {
  const limite = Date.now() + ms;
  for (;;) {
    const trabalho = RetratoDoTrabalho.parse(
      (await pedir('GET', `/api/trabalhos/${id}`)).json(),
    ).trabalho;
    if (trabalho.estado === estado) return trabalho;
    if (Date.now() > limite) throw new Error(`Esperava ${estado}, está ${trabalho.estado}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

describe('/api/tarefas e /api/trabalhos', () => {
  it('uma tarefa vira um trabalho, roda e entrega o texto', async () => {
    ambiente = await criarAmbiente();
    const id = await criarTarefa();
    const trabalho = await ate(id, 'concluido');
    expect(trabalho).toMatchObject({ receita: 'tarefa_rapida', faixa: 'rapida' });

    const retrato = RetratoDoTrabalho.parse((await pedir('GET', `/api/trabalhos/${id}`)).json());
    expect(retrato.textos['1']?.length).toBe(180);

    const lista = Trabalho.array().parse((await pedir('GET', '/api/trabalhos')).json());
    expect(lista.map((t) => t.id)).toContain(id);
  });

  it('recusa o que não faz sentido', async () => {
    ambiente = await criarAmbiente();
    const tarefa = (corpo: object) => pedir('POST', '/api/tarefas', corpo);
    expect((await tarefa({ tarefa: 'inventada' })).statusCode).toBe(400);
    expect((await tarefa({})).statusCode).toBe(400);
    // Tarefas que ainda não têm modelo de pedido (chegam com os marcos delas) e as internas
    const ainda = await tarefa({ tarefa: 'escrever_cena' });
    expect(ainda.statusCode).toBe(400);
    expect(ainda.json<{ erro: { codigo: string } }>().erro.codigo).toBe('TAREFA_INDISPONIVEL');
    expect((await tarefa({ tarefa: 'continuar' })).statusCode).toBe(400);
    expect(
      (await tarefa({ tarefa: 'testar_ia', parametros: { modelo: 'ia-que-nao-existe' } }))
        .statusCode,
    ).toBe(400);
  });

  it('pedido sem a chave de segurança é recusado em todas as rotas novas', async () => {
    ambiente = await criarAmbiente();
    const semChave = { host: cabecalhosValidos.host };
    for (const [metodo, url] of [
      ['GET', '/api/trabalhos'],
      ['GET', '/api/trabalhos/abcd1234'],
      ['GET', '/api/trabalhos/abcd1234/eventos'],
      ['POST', '/api/tarefas'],
      ['POST', '/api/trabalhos/abcd1234/cancelar'],
      ['GET', '/api/ia'],
      ['POST', '/api/ia/testar'],
    ] as const) {
      const resposta = await pedir(metodo, url, undefined, semChave);
      expect(resposta.statusCode, `${metodo} ${url}`).toBe(401);
    }
  });

  it('um pedido de outro site (Origin de fora) é recusado', async () => {
    ambiente = await criarAmbiente();
    const resposta = await pedir(
      'POST',
      '/api/tarefas',
      { tarefa: 'testar_ia' },
      {
        ...cabecalhosValidos,
        origin: 'https://site-malicioso.example',
      },
    );
    expect(resposta.statusCode).toBe(403);
  });

  it('trabalho que não existe: 404; continuar um que já terminou: 409', async () => {
    ambiente = await criarAmbiente();
    expect((await pedir('GET', '/api/trabalhos/naoexiste')).statusCode).toBe(404);
    expect((await pedir('GET', '/api/trabalhos/naoexiste/eventos')).statusCode).toBe(404);
    expect((await pedir('POST', '/api/trabalhos/naoexiste/pausar')).statusCode).toBe(404);
    expect((await pedir('POST', '/api/trabalhos/naoexiste/continuar')).statusCode).toBe(404);

    const id = await criarTarefa();
    await ate(id, 'concluido');
    const resposta = await pedir('POST', `/api/trabalhos/${id}/continuar`);
    expect(resposta.statusCode).toBe(409);
    expect(resposta.json<{ erro: { codigo: string } }>().erro.codigo).toBe('ESTADO_INVALIDO');
  });

  it('cancelar um trabalho que está escrevendo: guarda o texto por padrão', async () => {
    ambiente = await criarAmbiente({ falso: { msPorTrecho: 3 } });
    const id = await criarTarefa({ palavras: 500 });
    await ate(id, 'rodando');
    await new Promise((r) => setTimeout(r, 120));
    const resposta = await pedir('POST', `/api/trabalhos/${id}/cancelar`, {});
    expect(resposta.statusCode).toBe(200);
    const trabalho = await ate(id, 'cancelado');
    expect(trabalho.estado).toBe('cancelado');
    const retrato = RetratoDoTrabalho.parse((await pedir('GET', `/api/trabalhos/${id}`)).json());
    expect((retrato.textos['1'] ?? '').length).toBeGreaterThan(0);
  });

  it('cota acabou (#erro:cota): pergunta, e as decisões chegam pela API', async () => {
    ambiente = await criarAmbiente();
    const id = await criarTarefa({ pedidoPontual: '#erro:cota' });
    const trabalho = await ate(id, 'aguardando_decisao');
    expect(trabalho.decisao?.opcoes).toContain('parar');

    expect(
      (await pedir('POST', `/api/trabalhos/${id}/decidir`, { opcao: 'inventada' })).statusCode,
    ).toBe(409);
    expect((await pedir('POST', `/api/trabalhos/${id}/decidir`, {})).statusCode).toBe(400);
    expect(
      (await pedir('POST', `/api/trabalhos/${id}/decidir`, { opcao: 'parar' })).statusCode,
    ).toBe(200);
    await ate(id, 'cancelado');
  });

  it('o canal de eventos geral avisa as mudanças dos trabalhos', async () => {
    ambiente = await criarAmbiente();
    const avisos: string[] = [];
    const original = ambiente.contexto.eventos.emitir.bind(ambiente.contexto.eventos);
    ambiente.contexto.eventos.emitir = (evento: string, dados: unknown) => {
      avisos.push(evento);
      original(evento, dados);
    };
    const id = await criarTarefa();
    await ate(id, 'concluido');
    // O aviso de "pronto" sai logo depois de o estado mudar.
    for (let i = 0; i < 200 && !avisos.includes('trabalho-concluido'); i++) {
      await new Promise((r) => setTimeout(r, 5));
    }
    expect(avisos).toEqual(
      expect.arrayContaining(['trabalho-atualizado', 'trabalho-concluido', 'cota-atualizada']),
    );
  });

  it('com trabalho rodando, o servidor conta como ocupado (não se desliga sozinho)', async () => {
    ambiente = await criarAmbiente({ falso: { msPorTrecho: 3 } });
    expect(ambiente.contexto.trabalhosAtivos()).toBe(0);
    const id = await criarTarefa({ palavras: 400 });
    expect(ambiente.contexto.trabalhosAtivos()).toBe(1);
    await pedir('POST', `/api/trabalhos/${id}/cancelar`, {});
    await ate(id, 'cancelado');
    expect(ambiente.contexto.trabalhosAtivos()).toBe(0);
  });
});

describe('/api/ia', () => {
  it('no desenvolvimento a IA de teste aparece; no app publicado, não', async () => {
    ambiente = await criarAmbiente();
    const dev = EstadoDasIAs.parse((await pedir('GET', '/api/ia')).json());
    expect(dev.modelosDisponiveis).toContain('falso');
    expect(dev.modelosDisponiveis).toContain('claude-sonnet');
    await ambiente.fechar();

    ambiente = await criarAmbiente({ desenvolvimento: false });
    const publicado = EstadoDasIAs.parse((await pedir('GET', '/api/ia')).json());
    expect(publicado.modelosDisponiveis).not.toContain('falso');
    // E quem tentar usar a IA de teste no publicado é recusado.
    const resposta = await pedir('POST', '/api/tarefas', {
      tarefa: 'testar_ia',
      parametros: { modelo: 'falso' },
    });
    expect(resposta.statusCode).toBe(400);
  });

  it('Testar IAs com a IA de teste: passa, e a cota aparece', async () => {
    ambiente = await criarAmbiente();
    const resposta = await pedir('POST', '/api/ia/testar', { modelo: 'falso' });
    expect(resposta.statusCode).toBe(200);
    const [resultado] = ResultadoDoTesteDeIA.array().parse(resposta.json());
    expect(resultado).toMatchObject({ provedor: 'falso', modelo: 'falso', ok: true });
    expect(resultado?.resposta?.length).toBeGreaterThan(0);

    const estado = EstadoDasIAs.parse((await pedir('GET', '/api/ia')).json());
    expect(estado.cotas[0]?.provedor).toBe('falso');
  });

  it('Testar IAs com uma IA que não existe: devolve a falha, não derruba o servidor', async () => {
    ambiente = await criarAmbiente();
    const resposta = await pedir('POST', '/api/ia/testar', { modelo: 'nao-existe' });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.json<unknown[]>()[0]).toMatchObject({ ok: false });
  });
});
