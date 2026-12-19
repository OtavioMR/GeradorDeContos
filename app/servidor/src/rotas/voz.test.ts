import { afterEach, describe, expect, it } from 'vitest';
import {
  FalasDeTeste,
  Historia,
  PersonagemDaGaleria,
  RespostaDeElenco,
  RespostaDeTarefa,
  ResumoDoPersonagem,
  RetratoDoTrabalho,
  type EstadoDoTrabalho,
} from '@gc/compartilhado';
import { camadaDaHistoria } from '../pedidos/historia.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';
import { receitaTarefaRapida } from '../trabalhos/receitas/tarefaRapida.ts';

let ambiente: AmbienteDeTeste;
afterEach(async () => {
  await ambiente.fechar();
});

const pedir = (metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, corpo?: object) =>
  ambiente.app.inject({
    method: metodo,
    url,
    headers: cabecalhosValidos,
    ...(corpo ? { payload: corpo } : {}),
  });

const eu = (valor: string) => ({ valor, origem: 'eu' as const });

async function novoPersonagem(extra: object = {}) {
  const resposta = await pedir('POST', '/api/personagens', {
    campos: { nome: eu('Isadora'), jeito_de_falar: eu('Seca.') },
    ...extra,
  });
  expect(resposta.statusCode).toBe(201);
  return PersonagemDaGaleria.parse(resposta.json());
}

async function ate(id: string, estado: EstadoDoTrabalho, ms = 5000) {
  const limite = Date.now() + ms;
  for (;;) {
    const retrato = RetratoDoTrabalho.parse((await pedir('GET', `/api/trabalhos/${id}`)).json());
    if (retrato.trabalho.estado === estado) return retrato;
    if (Date.now() > limite) throw new Error(`Esperava ${estado}, está ${retrato.trabalho.estado}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

async function tarefa(nome: string, historiaId: string | undefined, parametros: object) {
  const resposta = await pedir('POST', '/api/tarefas', {
    tarefa: nome,
    ...(historiaId ? { historiaId } : {}),
    parametros: { modelo: 'falso', ...parametros },
  });
  expect(resposta.statusCode).toBe(201);
  const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
  const retrato = await ate(trabalhoId, 'concluido');
  return { retrato, json: JSON.parse(retrato.textos['1'] ?? 'null') as unknown };
}

const exemplos = [
  { id: 'ex000001', situacao: 'Irritado', texto: '— Some daqui.' },
  { id: 'ex000002', situacao: 'Com carinho', texto: '— Fica mais um pouco.' },
];

describe('resumo e exemplos de fala nas rotas', () => {
  it('PATCH grava resumo e exemplos; resumo vazio apaga; mais de 8 exemplos é 400', async () => {
    ambiente = await criarAmbiente();
    const p = await novoPersonagem();
    const gravado = await pedir('PATCH', `/api/personagens/${p.id}`, {
      resumo: '  Violista irônica.  ',
      exemplosDeFala: exemplos,
    });
    expect(gravado.statusCode).toBe(200);
    const lido = PersonagemDaGaleria.parse((await pedir('GET', `/api/personagens/${p.id}`)).json());
    expect(lido.resumo).toBe('Violista irônica.');
    expect(lido.exemplosDeFala).toEqual(exemplos);

    const apagado = await pedir('PATCH', `/api/personagens/${p.id}`, { resumo: '' });
    expect(apagado.statusCode).toBe(200);
    const sem = PersonagemDaGaleria.parse((await pedir('GET', `/api/personagens/${p.id}`)).json());
    expect('resumo' in sem).toBe(false);
    expect(sem.exemplosDeFala).toHaveLength(2);

    const demais = Array.from({ length: 9 }, (_, i) => ({
      id: `ex00000${i}`,
      situacao: 'x',
      texto: 'y',
    }));
    const recusado = await pedir('PATCH', `/api/personagens/${p.id}`, { exemplosDeFala: demais });
    expect(recusado.statusCode).toBe(400);
  });

  it('POST /api/personagens grava o resumo vindo da ficha da IA', async () => {
    ambiente = await criarAmbiente();
    const p = await novoPersonagem({ resumo: 'Uma frase só.' });
    expect(p.resumo).toBe('Uma frase só.');
    const vazio = await novoPersonagem({ resumo: '' });
    expect('resumo' in vazio).toBe(false);
  });

  it('a cópia para o elenco leva resumo e exemplos, e mudar a cópia não muda a galeria', async () => {
    ambiente = await criarAmbiente();
    const p = await novoPersonagem({ resumo: 'Original.' });
    await pedir('PATCH', `/api/personagens/${p.id}`, { exemplosDeFala: exemplos });
    const historia = Historia.parse(
      (await pedir('POST', '/api/historias', { titulo: 'Dueto' })).json(),
    );
    await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: p.id });
    const [copia] = RespostaDeElenco.parse(
      (await pedir('GET', `/api/historias/${historia.id}/elenco`)).json(),
    );
    expect(copia?.resumo).toBe('Original.');
    expect(copia?.exemplosDeFala).toEqual(exemplos);

    const mudada = await pedir('PATCH', `/api/historias/${historia.id}/elenco/${p.id}`, {
      resumo: 'Só na história.',
      exemplosDeFala: [],
    });
    expect(mudada.statusCode).toBe(200);
    const galeria = PersonagemDaGaleria.parse(
      (await pedir('GET', `/api/personagens/${p.id}`)).json(),
    );
    expect(galeria.resumo).toBe('Original.');
    expect(galeria.exemplosDeFala).toEqual(exemplos);
  });
});

describe('testar_voz e resumir_personagem', () => {
  it('testar_voz termina com as três falas e resumir_personagem com o resumo', async () => {
    ambiente = await criarAmbiente();
    const p = await novoPersonagem();
    const voz = await tarefa('testar_voz', undefined, {
      personagemId: p.id,
      evitar: ['— Já ouvi isso.'],
    });
    expect(FalasDeTeste.safeParse(voz.json).success).toBe(true);
    const resumo = await tarefa('resumir_personagem', undefined, { personagemId: p.id });
    expect(ResumoDoPersonagem.safeParse(resumo.json).success).toBe(true);
  });

  it('sem personagem é 400; personagem inexistente é 404; inspirado em mim é 400', async () => {
    ambiente = await criarAmbiente();
    for (const nome of ['testar_voz', 'resumir_personagem']) {
      const sem = await pedir('POST', '/api/tarefas', {
        tarefa: nome,
        parametros: { modelo: 'falso' },
      });
      expect(sem.statusCode).toBe(400);
      expect(sem.json<{ erro: { mensagem: string } }>().erro.mensagem).toBe(
        'Essa tarefa precisa de um personagem.',
      );
      const inexistente = await pedir('POST', '/api/tarefas', {
        tarefa: nome,
        parametros: { modelo: 'falso', personagemId: 'zzzzzzzz' },
      });
      expect(inexistente.statusCode).toBe(404);
    }
    const euMesmo = await novoPersonagem({ inspiradoEmMim: true });
    for (const nome of ['testar_voz', 'resumir_personagem']) {
      const resposta = await pedir('POST', '/api/tarefas', {
        tarefa: nome,
        parametros: { modelo: 'falso', personagemId: euMesmo.id },
      });
      expect(resposta.statusCode).toBe(400);
      expect(resposta.json<{ erro: { mensagem: string } }>().erro.mensagem).toBe(
        'A IA não inventa nada sobre um personagem inspirado em você.',
      );
    }
  });
});

describe('o elenco nos pedidos da história', () => {
  it('camadaDaHistoria e a tarefa rápida levam o elenco; a ficha inteira não se repete', async () => {
    ambiente = await criarAmbiente();
    const p = await novoPersonagem();
    const outro = await novoPersonagem();
    await pedir('PATCH', `/api/personagens/${p.id}`, { exemplosDeFala: exemplos });
    const historia = Historia.parse(
      (await pedir('POST', '/api/historias', { titulo: 'Dueto' })).json(),
    );
    for (const id of [p.id, outro.id]) {
      await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: id });
    }
    const { caminhos } = ambiente.contexto;
    const lida = Historia.parse((await pedir('GET', `/api/historias/${historia.id}`)).json());

    const camada = await camadaDaHistoria(caminhos, lida);
    expect(camada).toContain('Personagens da história:');
    expect(camada).toContain('— Some daqui.');
    const sem = await camadaDaHistoria(caminhos, lida, { semOPersonagem: p.id });
    expect(sem).not.toContain('— Some daqui.');

    // A tarefa rápida sobre um personagem da história: ficha inteira dele + resumida dos outros.
    const { retrato } = await tarefa('resumir_personagem', historia.id, { personagemId: p.id });
    const pedido = await receitaTarefaRapida(caminhos).pedido({
      trabalho: retrato.trabalho,
      passo: retrato.trabalho.passos[0]!,
      anteriores: new Map(),
      parcial: '',
    });
    expect(pedido.mensagem).toContain('Personagens da história:');
    expect(pedido.mensagem).toContain('Ficha do personagem:');
    expect(pedido.mensagem.match(/— Some daqui\./g)).toHaveLength(1);
  });
});
