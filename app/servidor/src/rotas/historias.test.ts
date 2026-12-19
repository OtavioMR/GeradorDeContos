import { afterEach, describe, expect, it } from 'vitest';
import {
  CAMPOS,
  Historia,
  AcontecimentosSugeridos,
  IdeiasDePremissa,
  RespostaDeHistorias,
  RespostaDeTarefa,
  RetratoDoTrabalho,
  TitulosSugeridos,
  campoPorId,
  camposDoConto,
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  quantasSugestoes,
  valorValido,
  type EstadoDoTrabalho,
} from '@gc/compartilhado';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
afterEach(async () => {
  await ambiente.fechar();
});

const pedir = (
  metodo: 'GET' | 'POST' | 'PATCH',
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

async function novaHistoria(
  premissa = 'Dois colegas só se falam por causa de um trabalho em dupla.',
) {
  const criada = Historia.parse((await pedir('POST', '/api/historias', {})).json());
  if (premissa) {
    await pedir('PATCH', `/api/historias/${criada.id}`, {
      premissa: { valor: premissa, origem: 'eu' },
    });
  }
  return criada.id;
}

async function ate(id: string, estado: EstadoDoTrabalho, ms = 5000) {
  const limite = Date.now() + ms;
  for (;;) {
    const trabalho = RetratoDoTrabalho.parse((await pedir('GET', `/api/trabalhos/${id}`)).json());
    if (trabalho.trabalho.estado === estado) return trabalho;
    if (Date.now() > limite)
      throw new Error(`Esperava ${estado}, está ${trabalho.trabalho.estado}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** Pede uma tarefa com a IA de teste e devolve o JSON que ela entregou. */
async function tarefa(nome: string, historiaId: string | undefined, parametros: object = {}) {
  const resposta = await pedir('POST', '/api/tarefas', {
    tarefa: nome,
    ...(historiaId ? { historiaId } : {}),
    parametros: { modelo: 'falso', ...parametros },
  });
  expect(resposta.statusCode).toBe(201);
  const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
  const retrato = await ate(trabalhoId, 'concluido');
  return JSON.parse(retrato.textos['1'] ?? 'null') as unknown;
}

describe('/api/historias', () => {
  it('cria, lê, lista e muda uma história', async () => {
    ambiente = await criarAmbiente();
    const resposta = await pedir('POST', '/api/historias', { titulo: 'Chuva' });
    expect(resposta.statusCode).toBe(201);
    const criada = Historia.parse(resposta.json());
    expect(criada.titulo).toBe('Chuva');

    const mudada = Historia.parse(
      (await pedir('PATCH', `/api/historias/${criada.id}`, { tamanho: { tipo: 'longo' } })).json(),
    );
    expect(mudada.tamanho).toEqual({ tipo: 'longo' });
    expect(Historia.parse((await pedir('GET', `/api/historias/${criada.id}`)).json())).toEqual(
      mudada,
    );
    expect(RespostaDeHistorias.parse((await pedir('GET', '/api/historias')).json())).toHaveLength(
      1,
    );
  });

  it('recusa quem não tem a chave e responde 404 para uma história que não existe', async () => {
    ambiente = await criarAmbiente();
    expect(
      (await pedir('GET', '/api/historias', undefined, { host: cabecalhosValidos.host }))
        .statusCode,
    ).toBe(401);
    const resposta = await pedir('GET', '/api/historias/zzzzzzzz');
    expect(resposta.statusCode).toBe(404);
    expect(resposta.json()).toMatchObject({ erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('recusa uma mudança inválida e uma pergunta que o catálogo não tem', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    expect(
      (await pedir('PATCH', `/api/historias/${id}`, { tamanho: { tipo: 'enorme' } })).statusCode,
    ).toBe(400);
    const resposta = await pedir('PATCH', `/api/historias/${id}/escolhas`, {
      inventada: { valor: 'x', origem: 'eu' },
    });
    expect(resposta.statusCode).toBe(400);
  });

  it('as escolhas ficam salvas com a marca certa', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    await pedir('PATCH', `/api/historias/${id}/escolhas`, {
      atmosfera: { valor: 'Melancólica', origem: 'eu' },
      ciume: { livre: true, origem: 'ia' },
      final: { origem: 'aberto' },
      ritmo_romance: { valor: 'Slow burn', origem: 'ia', justificativa: 'Combina.' },
    });
    const lida: unknown = (await pedir('GET', `/api/historias/${id}/escolhas`)).json();
    expect(lida).toEqual({
      atmosfera: { valor: 'Melancólica', origem: 'eu' },
      ciume: { livre: true, origem: 'ia' },
      final: { origem: 'aberto' },
      ritmo_romance: { valor: 'Slow burn', origem: 'ia', justificativa: 'Combina.' },
    });
  });
});

describe('tarefas do planejamento (IA de teste)', () => {
  it('ideias_de_premissa entrega 3 ideias, sem precisar de história', async () => {
    ambiente = await criarAmbiente();
    const ideias = IdeiasDePremissa.parse(
      await tarefa('ideias_de_premissa', undefined, { tema: 'chuva' }),
    );
    expect(ideias.ideias).toHaveLength(3);
    expect(new Set(ideias.ideias.map((ideia) => ideia.titulo)).size).toBe(3);
  });

  it('sugerir_opcoes entrega até 3 opções diferentes e válidas, em todos os campos', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    for (const campo of CAMPOS) {
      const saida = esquemaDeSugestoes(campo).parse(
        await tarefa('sugerir_opcoes', id, { campo: campo.id }),
      );
      expect(new Set(saida.opcoes.map((opcao) => opcao.valor)).size).toBe(quantasSugestoes(campo));
      for (const opcao of saida.opcoes) expect(valorValido(campo, opcao.valor)).toBe(true);
    }
  });

  it('decidir_por_mim decide todos os campos que a IA decide, e só eles', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    await pedir('PATCH', `/api/historias/${id}/escolhas`, {
      atmosfera: { valor: 'Tensa', origem: 'eu' },
      ciume: { livre: true, origem: 'ia' },
    });
    const campos = camposDoConto().filter((c) => !['atmosfera', 'ciume', 'final'].includes(c.id));
    const saida = esquemaDeDecisoes(campos).parse(await tarefa('decidir_por_mim', id)) as {
      decisoes: Record<string, { valor: string | string[]; justificativa: string }>;
    };
    expect(Object.keys(saida.decisoes).sort()).toEqual(campos.map((c) => c.id).sort());
    for (const campo of campos) {
      const valor = saida.decisoes[campo.id]?.valor;
      expect(valorValido(campo, Array.isArray(valor) ? valor.join(', ') : String(valor))).toBe(
        true,
      );
    }
  });

  it('decidir_por_mim aceita uma lista de campos e recusa o que não existe ou não há o que decidir', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    const so = await tarefa('decidir_por_mim', id, { campos: ['ritmo_romance'] });
    expect(Object.keys((so as { decisoes: object }).decisoes)).toEqual(['ritmo_romance']);

    const inexistente = await pedir('POST', '/api/tarefas', {
      tarefa: 'decidir_por_mim',
      historiaId: id,
      parametros: { campos: ['nao_existe'] },
    });
    expect(inexistente.statusCode).toBe(400);

    // Tudo já definido: não há o que decidir.
    const tudo = Object.fromEntries(
      CAMPOS.map((c) => [c.id, { valor: campoPorId(c.id)?.opcoes?.[0] ?? 'x', origem: 'eu' }]),
    );
    await pedir('PATCH', `/api/historias/${id}/escolhas`, tudo);
    const nada = await pedir('POST', '/api/tarefas', { tarefa: 'decidir_por_mim', historiaId: id });
    expect(nada.statusCode).toBe(400);
  });

  it('sugerir_acontecimentos entrega 3 acontecimentos válidos e exige a história', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    const saida = AcontecimentosSugeridos.parse(
      await tarefa('sugerir_acontecimentos', id, { evitar: ['Um velório.'] }),
    );
    expect(saida.acontecimentos).toHaveLength(3);
    const semHistoria = await pedir('POST', '/api/tarefas', {
      tarefa: 'sugerir_acontecimentos',
      parametros: { modelo: 'falso' },
    });
    expect(semHistoria.statusCode).toBe(400);
  });

  it('PATCH grava os acontecimentos (lista inteira) e o ritmo do rascunho', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    const acontecimentos = [
      { id: 'ac000001', descricao: 'Uma briga.', momento: 'meio', origem: 'eu' },
      { id: 'ac000002', descricao: 'Um reencontro.', momento: { capitulo: 2 }, origem: 'ia' },
    ];
    const resposta = await pedir('PATCH', `/api/historias/${id}`, {
      acontecimentos,
      rascunhoDoPassoAPasso: { passo: 'acontecimentos', ritmo: 'completo' },
    });
    expect(resposta.statusCode).toBe(200);
    const lida = Historia.parse((await pedir('GET', `/api/historias/${id}`)).json());
    expect(lida.acontecimentos).toEqual(acontecimentos);
    expect(lida.rascunhoDoPassoAPasso).toEqual({ passo: 'acontecimentos', ritmo: 'completo' });
    // A lista inteira substitui a anterior.
    await pedir('PATCH', `/api/historias/${id}`, { acontecimentos: [] });
    const vazia = Historia.parse((await pedir('GET', `/api/historias/${id}`)).json());
    expect(vazia.acontecimentos).toEqual([]);
  });

  it('sugerir_titulos entrega 5 títulos e exige a premissa', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    const titulos = TitulosSugeridos.parse(await tarefa('sugerir_titulos', id));
    expect(titulos.titulos).toHaveLength(5);

    const semPremissa = await novaHistoria('');
    const recusa = await pedir('POST', '/api/tarefas', {
      tarefa: 'sugerir_titulos',
      historiaId: semPremissa,
    });
    expect(recusa.statusCode).toBe(400);
  });

  it('as tarefas que dependem da história recusam história que não existe ou ausente', async () => {
    ambiente = await criarAmbiente();
    const inexistente = await pedir('POST', '/api/tarefas', {
      tarefa: 'sugerir_opcoes',
      historiaId: 'zzzzzzzz',
      parametros: { campo: 'genero' },
    });
    expect(inexistente.statusCode).toBe(404);
    const semHistoria = await pedir('POST', '/api/tarefas', {
      tarefa: 'sugerir_opcoes',
      parametros: { campo: 'genero' },
    });
    expect(semHistoria.statusCode).toBe(400);
  });

  it('uma resposta fora do formato falha com FORMATO_INVALIDO, depois de tentar de novo', async () => {
    ambiente = await criarAmbiente();
    const resposta = await pedir('POST', '/api/tarefas', {
      tarefa: 'ideias_de_premissa',
      parametros: { modelo: 'falso', tema: '#erro:formato' },
    });
    const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
    const retrato = await ate(trabalhoId, 'falhou');
    expect(retrato.trabalho.erro?.codigo).toBe('FORMATO_INVALIDO');
  });

  it('a IA escolhida para a história vale no lugar da padrão do grupo', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    await pedir('PATCH', `/api/historias/${id}`, { ia: { leves: 'falso' } });
    // Sem `modelo` nos parâmetros: a padrão (claude-haiku) não existe aqui, mas a da história sim.
    const resposta = await pedir('POST', '/api/tarefas', {
      tarefa: 'sugerir_titulos',
      historiaId: id,
    });
    const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
    const retrato = await ate(trabalhoId, 'concluido');
    expect(retrato.trabalho.passos[0]?.modelo).toBe('falso');
  });
});
