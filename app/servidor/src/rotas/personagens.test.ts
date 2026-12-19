import { afterEach, describe, expect, it } from 'vitest';
import {
  Historia,
  ItemDaLixeira,
  Personagem,
  PersonagemDaGaleria,
  RespostaDeElenco,
  RespostaDePersonagens,
  RespostaDeTarefa,
  RetratoDoTrabalho,
  campoDaFichaPorId,
  esquemaDaFicha,
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  escolhasDaFicha,
  type EstadoDoTrabalho,
} from '@gc/compartilhado';
import { formatarFicha } from '../pedidos/personagem.ts';
import { montarPedido } from '../pedidos/montador.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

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

async function novoPersonagem(campos: Record<string, object> = {}, extra: object = {}) {
  const resposta = await pedir('POST', '/api/personagens', { campos, ...extra });
  expect(resposta.statusCode).toBe(201);
  return PersonagemDaGaleria.parse(resposta.json());
}

async function novaHistoria(titulo: string) {
  const resposta = await pedir('POST', '/api/historias', { titulo });
  return Historia.parse(resposta.json());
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

const galeria = async () =>
  RespostaDePersonagens.parse((await pedir('GET', '/api/personagens')).json());
const elenco = async (historiaId: string) =>
  RespostaDeElenco.parse((await pedir('GET', `/api/historias/${historiaId}/elenco`)).json());
const lixeira = async () =>
  ItemDaLixeira.array().parse(
    (await pedir('GET', '/api/dados')).json<{ lixeira: unknown }>().lixeira,
  );

describe('criar personagens', () => {
  it('"Eu preencho": nasce vazio, sem marcas, e aparece na galeria', async () => {
    ambiente = await criarAmbiente();
    const resposta = await pedir('POST', '/api/personagens', {});
    expect(resposta.statusCode).toBe(201);
    const criado = PersonagemDaGaleria.parse(resposta.json());
    expect(criado).toMatchObject({
      campos: {},
      relacoes: [],
      inspiradoEmMim: false,
      jeitoDeCriar: 'eu_preencho',
      historias: [],
    });
    expect((await galeria()).map((p) => p.id)).toEqual([criado.id]);
    const lido = await pedir('GET', `/api/personagens/${criado.id}`);
    expect(PersonagemDaGaleria.parse(lido.json()).id).toBe(criado.id);
    expect((await pedir('GET', '/api/personagens/zzzzzzzz')).statusCode).toBe(404);
  });

  it('"Com ajuda da IA" e "A IA cria": roda criar_personagem e grava a ficha com a marca da IA', async () => {
    ambiente = await criarAmbiente();
    for (const [jeito, parametros] of [
      ['com_ajuda', { ideia: 'uma violista que perdeu o ouvido absoluto', papel: 'Protagonista' }],
      ['ia_cria', {}],
    ] as const) {
      const saida = esquemaDaFicha().parse(await tarefa('criar_personagem', undefined, parametros));
      const campos = escolhasDaFicha(saida.ficha);
      expect(Object.keys(campos).length).toBeGreaterThan(30);
      const criado = await novoPersonagem(campos, {
        jeitoDeCriar: jeito,
        ...('ideia' in parametros ? { ideia: parametros.ideia } : {}),
      });
      expect(criado.jeitoDeCriar).toBe(jeito);
      expect(criado.campos.nome?.origem).toBe('ia');
      if ('papel' in parametros) expect(criado.campos.papel?.valor).toBe('Protagonista');
      expect(criado.ideia).toBe('ideia' in parametros ? parametros.ideia : undefined);
    }
    expect(await galeria()).toHaveLength(2);
  });

  it('recusa papel desconhecido, campo fora do catálogo e valor da IA fora da lista', async () => {
    ambiente = await criarAmbiente();
    const papel = await pedir('POST', '/api/tarefas', {
      tarefa: 'criar_personagem',
      parametros: { modelo: 'falso', papel: 'Vilão de novela' },
    });
    expect(papel.statusCode).toBe(400);

    const desconhecido = await pedir('POST', '/api/personagens', {
      campos: { cor_do_cabelo: eu('preto') },
    });
    expect(desconhecido.statusCode).toBe(400);

    const foraDaLista = await pedir('POST', '/api/personagens', {
      campos: { papel: { valor: 'Vilão de novela', origem: 'ia' } },
    });
    expect(foraDaLista.statusCode).toBe(400);
    expect(await galeria()).toHaveLength(0);
  });

  it('"Inspirado em mim" só nasce no "Eu preencho"', async () => {
    ambiente = await criarAmbiente();
    const recusado = await pedir('POST', '/api/personagens', {
      inspiradoEmMim: true,
      jeitoDeCriar: 'ia_cria',
    });
    expect(recusado.statusCode).toBe(400);
    const criado = await novoPersonagem({}, { inspiradoEmMim: true });
    expect(criado.inspiradoEmMim).toBe(true);
  });
});

describe('mudar personagens', () => {
  it('mescla campo a campo, esvazia com null e valida o catálogo', async () => {
    ambiente = await criarAmbiente();
    const criado = await novoPersonagem({ nome: eu('Isadora'), idade: eu('29') });

    const mudado = await pedir('PATCH', `/api/personagens/${criado.id}`, {
      campos: {
        idade: null,
        ocupacao: eu('Restauradora de livros'),
        tracos: eu('Leal, Sarcástica de nascença'),
        papel: eu('Mentora'),
        escala_expansivo: eu('Mais reservado'),
      },
      relacoes: [{ id: 'rel00001', nome: 'Caio', tipo: 'Amizade', frase: 'Desde a escola.' }],
    });
    expect(mudado.statusCode).toBe(200);
    const personagem = PersonagemDaGaleria.parse(mudado.json());
    expect(personagem.campos.nome?.valor).toBe('Isadora');
    expect(personagem.campos.idade).toBeUndefined();
    expect(personagem.campos.ocupacao?.valor).toBe('Restauradora de livros');
    // O que eu escrevo ("Outra…") pode fugir da lista, em opções e em escolha múltipla.
    expect(personagem.campos.tracos?.valor).toBe('Leal, Sarcástica de nascença');
    expect(personagem.campos.papel?.valor).toBe('Mentora');
    expect(personagem.relacoes).toHaveLength(1);
    expect(personagem.alteradoEm >= criado.alteradoEm).toBe(true);

    const desconhecido = await pedir('PATCH', `/api/personagens/${criado.id}`, {
      campos: { signo: eu('Libra') },
    });
    expect(desconhecido.statusCode).toBe(400);
    const escalaErrada = await pedir('PATCH', `/api/personagens/${criado.id}`, {
      campos: { escala_expansivo: eu('Bem mais ou menos') },
    });
    expect(escalaErrada.statusCode).toBe(400);
    const daIA = await pedir('PATCH', `/api/personagens/${criado.id}`, {
      campos: { papel: { valor: 'Mentora', origem: 'ia' } },
    });
    expect(daIA.statusCode).toBe(400);
    const naGaleria = await pedir('PATCH', `/api/personagens/${criado.id}`, {
      nestaHistoria: { estadoEmocional: 'triste' },
    });
    expect(naGaleria.statusCode).toBe(400);
    expect((await pedir('PATCH', '/api/personagens/zzzzzzzz', {})).statusCode).toBe(404);
  });

  it('clicar em "A IA decidiu" vira "Eu defini", mantendo o valor', async () => {
    ambiente = await criarAmbiente();
    const criado = await novoPersonagem({ medos: { valor: 'Elevadores', origem: 'ia' } });
    const revisado = PersonagemDaGaleria.parse(
      (
        await pedir('PATCH', `/api/personagens/${criado.id}`, {
          campos: { medos: eu('Elevadores') },
        })
      ).json(),
    );
    expect(revisado.campos.medos).toEqual({ valor: 'Elevadores', origem: 'eu' });
  });
});

describe('elenco das histórias', () => {
  it('cada história tem a sua cópia: mudar uma não mexe na galeria nem na outra', async () => {
    ambiente = await criarAmbiente();
    const personagem = await novoPersonagem({ nome: eu('Isadora'), medos: eu('Elevadores') });
    const a = await novaHistoria('O lado esquerdo');
    const b = await novaHistoria('Casa de verão');

    for (const historia of [a, b]) {
      const resposta = await pedir('POST', `/api/historias/${historia.id}/elenco`, {
        personagemId: personagem.id,
      });
      expect(resposta.statusCode).toBe(201);
      const copia = Personagem.parse(resposta.json());
      expect(copia.id).toBe(personagem.id);
      expect(copia.copia?.historiaId).toBe(historia.id);
      expect(copia.nestaHistoria).toEqual({
        estadoEmocional: '',
        oQueSabe: '',
        oQueEsconde: '',
        oQueMudou: '',
      });
    }

    const mudada = await pedir('PATCH', `/api/historias/${a.id}/elenco/${personagem.id}`, {
      campos: { medos: eu('Lugares fechados'), apelidos: eu('Isa') },
      nestaHistoria: { estadoEmocional: 'À flor da pele', oQueSabe: 'Que Caio mentiu' },
    });
    expect(mudada.statusCode).toBe(200);
    const novaA = Personagem.parse(mudada.json());
    expect(novaA.campos.medos?.valor).toBe('Lugares fechados');
    expect(novaA.nestaHistoria?.estadoEmocional).toBe('À flor da pele');

    const [copiaA] = await elenco(a.id);
    const [copiaB] = await elenco(b.id);
    expect(copiaA?.campos.apelidos?.valor).toBe('Isa');
    expect(copiaB?.campos.medos?.valor).toBe('Elevadores');
    expect(copiaB?.campos.apelidos).toBeUndefined();
    expect(copiaB?.nestaHistoria?.estadoEmocional).toBe('');
    const naGaleria = PersonagemDaGaleria.parse(
      (await pedir('GET', `/api/personagens/${personagem.id}`)).json(),
    );
    expect(naGaleria.campos.medos?.valor).toBe('Elevadores');
    expect(naGaleria.nestaHistoria).toBeUndefined();

    // E o contrário: mudar a galeria não mexe nas cópias.
    await pedir('PATCH', `/api/personagens/${personagem.id}`, {
      campos: { nome: eu('Isadora Lins') },
    });
    expect((await elenco(b.id))[0]?.campos.nome?.valor).toBe('Isadora');
  });

  it('lista as histórias do personagem, recusa a segunda cópia e sabe o que não existe', async () => {
    ambiente = await criarAmbiente();
    const personagem = await novoPersonagem({ nome: eu('Isadora') });
    const historia = await novaHistoria('O lado esquerdo');
    const sozinho = await novoPersonagem({ nome: eu('Caio') });

    await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: personagem.id });
    const repetida = await pedir('POST', `/api/historias/${historia.id}/elenco`, {
      personagemId: personagem.id,
    });
    expect(repetida.statusCode).toBe(409);
    expect(repetida.json<{ erro: { codigo: string } }>().erro.codigo).toBe('CONFLITO');

    expect(
      (await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: 'zzzzzzzz' }))
        .statusCode,
    ).toBe(404);
    expect(
      (await pedir('POST', '/api/historias/zzzzzzzz/elenco', { personagemId: personagem.id }))
        .statusCode,
    ).toBe(404);
    expect((await pedir('GET', `/api/historias/${historia.id}/elenco/zzzzzzzz`)).statusCode).toBe(
      404,
    );

    const lista = await galeria();
    const dela = lista.find((p) => p.id === personagem.id);
    expect(dela?.historias).toEqual([
      { id: historia.id, titulo: 'O lado esquerdo', cor: historia.capa.cor },
    ]);
    expect(lista.find((p) => p.id === sozinho.id)?.historias).toEqual([]);

    const atual = Historia.parse((await pedir('GET', `/api/historias/${historia.id}`)).json());
    expect(atual.elenco).toEqual([personagem.id]);
  });

  it('o elenco segue a ordem de historia.elenco', async () => {
    ambiente = await criarAmbiente();
    const primeiro = await novoPersonagem({ nome: eu('Ana') });
    const segundo = await novoPersonagem({ nome: eu('Bia') });
    const historia = await novaHistoria('Duas');
    for (const p of [segundo, primeiro]) {
      await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: p.id });
    }
    expect((await elenco(historia.id)).map((p) => p.id)).toEqual([segundo.id, primeiro.id]);
  });
});

describe('lixeira de personagens', () => {
  it('o personagem da galeria vai para a lixeira e volta; sem nome vira "Sem nome"', async () => {
    ambiente = await criarAmbiente();
    const nomeado = await novoPersonagem({ nome: eu('Isadora') });
    const semNome = await novoPersonagem();

    const excluido = await pedir('DELETE', `/api/personagens/${nomeado.id}`);
    expect(excluido.statusCode).toBe(200);
    const { id } = excluido.json<{ id: string }>();
    await pedir('DELETE', `/api/personagens/${semNome.id}`);
    expect(await galeria()).toHaveLength(0);
    expect((await pedir('GET', `/api/personagens/${nomeado.id}`)).statusCode).toBe(404);

    const itens = await lixeira();
    expect(
      itens
        .filter((item) => item.tipo === 'personagem')
        .map((i) => i.titulo)
        .sort(),
    ).toEqual(['Isadora', 'Sem nome']);

    const restaurado = await pedir('POST', `/api/lixeira/${id}/restaurar`);
    expect(restaurado.statusCode).toBe(200);
    expect((await galeria()).map((p) => p.id)).toEqual([nomeado.id]);
    expect((await lixeira()).some((item) => item.id === id)).toBe(false);
    expect((await pedir('POST', `/api/lixeira/${id}/restaurar`)).statusCode).toBe(404);
  });

  it('tirar da história manda a cópia para a lixeira e restaurar devolve cópia e id', async () => {
    ambiente = await criarAmbiente();
    const personagem = await novoPersonagem({ nome: eu('Isadora') });
    const historia = await novaHistoria('O lado esquerdo');
    await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: personagem.id });
    await pedir('PATCH', `/api/historias/${historia.id}/elenco/${personagem.id}`, {
      campos: { medos: eu('Elevadores') },
    });

    const tirado = await pedir('DELETE', `/api/historias/${historia.id}/elenco/${personagem.id}`);
    expect(tirado.statusCode).toBe(200);
    const { id } = tirado.json<{ id: string }>();
    expect(await elenco(historia.id)).toEqual([]);
    const sem = Historia.parse((await pedir('GET', `/api/historias/${historia.id}`)).json());
    expect(sem.elenco).toEqual([]);
    // A galeria continua com o personagem, que já não aparece nessa história.
    expect((await galeria())[0]?.historias).toEqual([]);
    expect((await lixeira()).find((item) => item.id === id)?.titulo).toBe(
      'Isadora (de O lado esquerdo)',
    );

    expect((await pedir('POST', `/api/lixeira/${id}/restaurar`)).statusCode).toBe(200);
    const [copia] = await elenco(historia.id);
    expect(copia?.campos.medos?.valor).toBe('Elevadores');
    const volta = Historia.parse((await pedir('GET', `/api/historias/${historia.id}`)).json());
    expect(volta.elenco).toEqual([personagem.id]);
    expect((await galeria())[0]?.historias.map((h) => h.id)).toEqual([historia.id]);
  });

  it('as cópias ficam nas histórias quando o da galeria vai para a lixeira', async () => {
    ambiente = await criarAmbiente();
    const personagem = await novoPersonagem({ nome: eu('Isadora') });
    const historia = await novaHistoria('O lado esquerdo');
    await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: personagem.id });
    await pedir('DELETE', `/api/personagens/${personagem.id}`);
    expect((await elenco(historia.id)).map((p) => p.id)).toEqual([personagem.id]);
  });

  it('esvaziar a lixeira apaga também os personagens', async () => {
    ambiente = await criarAmbiente();
    const personagem = await novoPersonagem({ nome: eu('Isadora') });
    await pedir('DELETE', `/api/personagens/${personagem.id}`);
    expect(await lixeira()).toHaveLength(1);
    await pedir('DELETE', '/api/lixeira');
    expect(await lixeira()).toEqual([]);
  });
});

describe('IA na ficha', () => {
  it('sugerir_opcoes devolve valores válidos em cada tipo de campo, na galeria e na cópia', async () => {
    ambiente = await criarAmbiente();
    const personagem = await novoPersonagem({ nome: eu('Isadora'), papel: eu('Protagonista') });
    const historia = await novaHistoria('O lado esquerdo');
    await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: personagem.id });

    for (const [campoId, historiaId] of [
      ['papel', undefined],
      ['escala_expansivo', undefined],
      ['tracos', historia.id],
      ['medos', historia.id],
    ] as const) {
      const campo = campoDaFichaPorId(campoId);
      if (!campo) throw new Error(campoId);
      const saida = esquemaDeSugestoes(campo).parse(
        await tarefa('sugerir_opcoes', historiaId, { personagemId: personagem.id, campo: campoId }),
      );
      expect(saida.opcoes.length).toBeGreaterThan(0);
    }
    const semCampo = await pedir('POST', '/api/tarefas', {
      tarefa: 'sugerir_opcoes',
      parametros: { modelo: 'falso', personagemId: personagem.id, campo: 'planeta' },
    });
    expect(semCampo.statusCode).toBe(400);
  });

  it('decidir_por_mim decide campos da ficha (escala e múltipla inclusive)', async () => {
    ambiente = await criarAmbiente();
    const personagem = await novoPersonagem({ nome: eu('Isadora') });
    const campos = ['papel', 'escala_humilde', 'tracos', 'jeito_de_falar', 'segredos'];
    const saida = esquemaDeDecisoes(
      campos.map((id) => {
        const campo = campoDaFichaPorId(id);
        if (!campo) throw new Error(id);
        return campo;
      }),
    ).parse(await tarefa('decidir_por_mim', undefined, { personagemId: personagem.id, campos }));
    expect(Object.keys(saida.decisoes)).toEqual(campos);
  });

  it('o personagem tem que existir; inspirado em mim a IA recusa', async () => {
    ambiente = await criarAmbiente();
    const inexistente = await pedir('POST', '/api/tarefas', {
      tarefa: 'sugerir_opcoes',
      parametros: { modelo: 'falso', personagemId: 'zzzzzzzz', campo: 'medos' },
    });
    expect(inexistente.statusCode).toBe(404);

    const euMesmo = await novoPersonagem({ nome: eu('Eu') }, { inspiradoEmMim: true });
    for (const tarefaPedida of ['sugerir_opcoes', 'decidir_por_mim']) {
      const resposta = await pedir('POST', '/api/tarefas', {
        tarefa: tarefaPedida,
        parametros: {
          modelo: 'falso',
          personagemId: euMesmo.id,
          campo: 'medos',
          campos: ['medos'],
        },
      });
      expect(resposta.statusCode).toBe(400);
      expect(resposta.json<{ erro: { mensagem: string } }>().erro.mensagem).toBe(
        'A IA não inventa nada sobre um personagem inspirado em você.',
      );
    }
    // A cópia numa história também.
    const historia = await novaHistoria('Sobre mim');
    await pedir('POST', `/api/historias/${historia.id}/elenco`, { personagemId: euMesmo.id });
    const naCopia = await pedir('POST', '/api/tarefas', {
      tarefa: 'sugerir_opcoes',
      historiaId: historia.id,
      parametros: { modelo: 'falso', personagemId: euMesmo.id, campo: 'medos' },
    });
    expect(naCopia.statusCode).toBe(400);
  });
});

describe('a ficha no pedido', () => {
  it('formatarFicha marca a origem, agrupa por parte e inclui as relações', () => {
    const personagem = Personagem.parse({
      formato: 1,
      id: 'aaaaaaaa',
      campos: {
        nome: eu('Isadora'),
        medos: { valor: 'Elevadores', origem: 'ia' },
        escala_expansivo: eu('Mais reservado'),
        segredos: { origem: 'eu' },
      },
      relacoes: [{ id: 'rel00001', nome: 'Caio', tipo: 'Amizade', frase: 'Desde a escola.' }],
      inspiradoEmMim: false,
      jeitoDeCriar: 'eu_preencho',
      criadoEm: '2026-12-19T10:00:00-03:00',
      alteradoEm: '2026-12-19T10:00:00-03:00',
    });
    const texto = formatarFicha(personagem);
    expect(texto).toContain('Básico:\nNome: Isadora  [definido pelo leitor: não alterar]');
    expect(texto).toContain('Medos: Elevadores  [preenchido pela IA: pode desenvolver]');
    expect(texto).toContain('Mais reservado');
    expect(texto).not.toContain('Segredos');
    expect(texto).toContain('Relações:\n- Caio (Amizade): Desde a escola.');
  });

  it('o pedido leva a ficha na camada da história e fala em "ficha de um personagem"', async () => {
    const personagem = Personagem.parse({
      formato: 1,
      id: 'aaaaaaaa',
      campos: { nome: eu('Isadora') },
      relacoes: [],
      inspiradoEmMim: false,
      jeitoDeCriar: 'eu_preencho',
      criadoEm: '2026-12-19T10:00:00-03:00',
      alteradoEm: '2026-12-19T10:00:00-03:00',
    });
    const comFicha = await montarPedido({
      tarefa: 'sugerir_opcoes',
      guia: '',
      regras: [],
      historia: formatarFicha(personagem),
      dados: { personagem: true, rotulo: 'Medos', dica: 'Do que foge.', quantas: 3, opcoes: [] },
    });
    expect(comFicha.mensagem).toContain('<historia>');
    expect(comFicha.mensagem).toContain('Nome: Isadora');
    expect(comFicha.mensagem).toContain('ficha de um personagem');
    expect(comFicha.mensagem).not.toContain('planejando um conto');

    const doConto = await montarPedido({
      tarefa: 'sugerir_opcoes',
      guia: '',
      regras: [],
      dados: { rotulo: 'Final', dica: 'Como termina.', quantas: 3, opcoes: [] },
    });
    expect(doConto.mensagem).toContain('planejando um conto');

    const criar = await montarPedido({
      tarefa: 'criar_personagem',
      guia: '',
      regras: [],
      dados: { ideia: 'uma violista', papel: 'Rival', nomesExistentes: ['Isadora', 'Caio'] },
    });
    expect(criar.mensagem).toContain('uma violista');
    expect(criar.mensagem).toContain('Rival');
    expect(criar.mensagem).toContain('- Isadora');
  });
});
