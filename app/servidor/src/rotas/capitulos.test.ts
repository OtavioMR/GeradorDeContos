import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CapituloInfo,
  Historia,
  PlanoDeCenas,
  RespostaDeCapitulo,
  RespostaDeTarefa,
  RetratoDoTrabalho,
  type EstadoDoTrabalho,
} from '@gc/compartilhado';
import { ErroDeIA, type ProvedorDeIA } from '../ia/provedor.ts';
import { ProvedorFalso } from '../ia/falso.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
afterEach(async () => {
  await ambiente.fechar();
});

const pedir = (
  metodo: 'GET' | 'POST' | 'PATCH' | 'PUT',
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

async function novaHistoria(tamanho: object = { tipo: 'normal' }, titulo = '') {
  const criada = Historia.parse((await pedir('POST', '/api/historias', {})).json());
  await pedir('PATCH', `/api/historias/${criada.id}`, {
    tamanho,
    titulo,
    premissa: { valor: 'Dois colegas só se falam por causa de um trabalho.', origem: 'eu' },
  });
  return criada.id;
}

async function ate(id: string, estados: EstadoDoTrabalho[], ms = 8000) {
  const limite = Date.now() + ms;
  for (;;) {
    const { trabalho } = RetratoDoTrabalho.parse(
      (await pedir('GET', `/api/trabalhos/${id}`)).json(),
    );
    if (estados.includes(trabalho.estado)) return trabalho;
    if (Date.now() > limite)
      throw new Error(`Esperava ${estados.join('|')}, está ${trabalho.estado}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

const escrever = async (historia: string, corpo: object = {}) => {
  const resposta = await pedir('POST', `/api/historias/${historia}/capitulos/1/escrever`, {
    modelo: 'falso',
    ...corpo,
  });
  expect(resposta.statusCode, resposta.body).toBe(201);
  return RespostaDeTarefa.parse(resposta.json()).trabalhoId;
};

const capitulo = async (historia: string) =>
  RespostaDeCapitulo.parse((await pedir('GET', `/api/historias/${historia}/capitulos/1`)).json());

describe('escrever um capítulo', () => {
  it('um conto normal: plano, três cenas, texto, título e progresso', async () => {
    ambiente = await criarAmbiente();
    const historia = await novaHistoria();
    const trabalho = await ate(await escrever(historia), ['concluido']);
    expect(trabalho.passos.map((p) => p.tarefa)).toEqual([
      'plano_de_cenas',
      'escrever_cena',
      'escrever_cena',
      'escrever_cena',
      'revisar_capitulo',
    ]);
    expect(trabalho.passos.map((p) => p.rotulo)).toEqual([
      'Planejando as cenas',
      'Cena 1 de 3',
      'Cena 2 de 3',
      'Cena 3 de 3',
      'Revisando o capítulo',
    ]);

    const lido = await capitulo(historia);
    expect(lido.capitulo).toMatchObject({ situacao: 'pronto', cenas: 3, versaoAtual: 1 });
    expect(lido.capitulo?.palavras).toBeGreaterThan(2500 * 0.85);
    expect(lido.texto.split('\n\n* * *\n\n')).toHaveLength(3);
    expect(lido.plano?.cenas).toHaveLength(3);
    expect(lido.capitulo?.versoes[0]).toMatchObject({
      motivo: 'gerado',
      ia: { provedor: 'falso' },
    });

    // A história deixa de ser um rascunho e ganha o título do plano
    const atual = Historia.parse((await pedir('GET', `/api/historias/${historia}`)).json());
    expect(atual.rascunhoDoPassoAPasso).toBeUndefined();
    expect(atual.situacao).toBe('concluida');
    expect(atual.titulo).toBe(lido.plano?.titulo);
    expect(atual.progresso.palavras).toBe(lido.capitulo?.palavras);

    // O arquivo é Markdown legível, com o título na primeira linha
    const pasta = (await fs.readdir(join(ambiente.pasta, 'historias')))[0] ?? '';
    const arquivo = await fs.readFile(
      join(ambiente.pasta, 'historias', pasta, 'capitulos', '01.md'),
      'utf8',
    );
    expect(arquivo.startsWith(`# ${lido.plano?.titulo}\n\n`)).toBe(true);
  });

  it('um conto gigante chega ao mínimo do tamanho (8.000 palavras)', async () => {
    ambiente = await criarAmbiente();
    const historia = await novaHistoria({ tipo: 'gigante' });
    const trabalho = await ate(await escrever(historia), ['concluido']);
    expect(trabalho.passos).toHaveLength(10);
    const lido = await capitulo(historia);
    expect(lido.capitulo?.cenas).toBe(8);
    expect(lido.capitulo?.palavras).toBeGreaterThanOrEqual(8000);
  });

  it('um conto curto é escrito numa chamada só', async () => {
    ambiente = await criarAmbiente();
    const historia = await novaHistoria({ tipo: 'curto' });
    const trabalho = await ate(await escrever(historia), ['concluido']);
    expect(trabalho.passos.map((p) => p.tarefa)).toEqual([
      'plano_de_cenas',
      'escrever_capitulo_curto',
      'revisar_capitulo',
    ]);
    expect((await capitulo(historia)).capitulo?.situacao).toBe('pronto');
  });

  it('o alvo de cada cena é recalculado (controle de tamanho)', async () => {
    ambiente = await criarAmbiente({ opcoesDaFila: { intervaloDeGravacaoMs: 5 } });
    const historia = await novaHistoria();
    await ate(await escrever(historia, { pedido: 'quero uma cena na chuva' }), ['concluido']);
    const info = CapituloInfo.parse(
      JSON.parse(
        await fs.readFile(
          join(
            ambiente.pasta,
            'historias',
            (await fs.readdir(join(ambiente.pasta, 'historias')))[0] ?? '',
            'capitulos',
            '01.json',
          ),
          'utf8',
        ),
      ),
    );
    expect(info.ultimoPedido).toBe('quero uma cena na chuva');
    expect(info.tamanho).toEqual({ tipo: 'normal' });
  });

  it('cancelar guardando o texto deixa o capítulo incompleto; Continuar termina do ponto exato', async () => {
    ambiente = await criarAmbiente({ falso: { msPorTrecho: 1 } });
    const historia = await novaHistoria({ tipo: 'personalizado', cenas: 2, palavras: 800 });
    const id = await escrever(historia);
    // Espera a primeira cena começar a chegar
    for (;;) {
      const { trabalho, textos } = RetratoDoTrabalho.parse(
        (await pedir('GET', `/api/trabalhos/${id}`)).json(),
      );
      if (trabalho.passos[1]?.estado === 'rodando' && (textos['2'] ?? '').length > 200) break;
      await new Promise((r) => setTimeout(r, 10));
    }
    await pedir('POST', `/api/trabalhos/${id}/cancelar`, { guardarTexto: true });
    await ate(id, ['cancelado']);

    const parado = await capitulo(historia);
    expect(parado.capitulo?.situacao).toBe('incompleto');
    expect(parado.texto.length).toBeGreaterThan(100);
    expect(parado.trabalhoId).toBe(id);

    const retomado = await pedir('POST', `/api/historias/${historia}/capitulos/1/continuar`, {});
    expect(retomado.statusCode).toBe(201);
    expect(RespostaDeTarefa.parse(retomado.json()).trabalhoId).toBe(id);
    await ate(id, ['concluido'], 20_000);
    const pronto = await capitulo(historia);
    expect(pronto.capitulo).toMatchObject({ situacao: 'pronto', cenas: 2, versaoAtual: 1 });
  }, 60_000);

  it('cancelar sem guardar não deixa texto', async () => {
    ambiente = await criarAmbiente({ falso: { msPorTrecho: 2 } });
    const historia = await novaHistoria();
    const id = await escrever(historia);
    await ate(id, ['rodando']);
    await new Promise((r) => setTimeout(r, 30));
    await pedir('POST', `/api/trabalhos/${id}/cancelar`, { guardarTexto: false });
    await ate(id, ['cancelado']);
    expect((await capitulo(historia)).capitulo).toBeNull();
  });

  it('a cota acaba no meio (#erro:cota): pergunta, guarda o que veio e dá para parar', async () => {
    ambiente = await criarAmbiente();
    const historia = await novaHistoria();
    // Plano antes (sem o pedido): assim o erro cai na primeira cena
    const plano = await pedir('POST', `/api/historias/${historia}/capitulos/1/plano`, {
      modelo: 'falso',
    });
    expect(plano.statusCode).toBe(201);
    await ate(RespostaDeTarefa.parse(plano.json()).trabalhoId, ['concluido']);
    expect((await capitulo(historia)).plano?.cenas).toHaveLength(3);

    const id = await escrever(historia, { pedido: '#erro:cota' });
    const trabalho = await ate(id, ['aguardando_decisao']);
    expect(trabalho.decisao?.opcoes).toContain('parar');
    // Só a cena 1 foi pedida: o plano que eu já tinha foi usado
    expect(trabalho.passos.map((p) => p.tarefa)).toEqual([
      'escrever_cena',
      'escrever_cena',
      'escrever_cena',
      'revisar_capitulo',
    ]);
    await pedir('POST', `/api/trabalhos/${id}/decidir`, { opcao: 'parar' });
    await ate(id, ['cancelado']);
  });

  it('"Ver o plano antes": gera só o plano, deixa editar e escreve a partir dele', async () => {
    ambiente = await criarAmbiente();
    const historia = await novaHistoria();
    const gerar = await pedir('POST', `/api/historias/${historia}/capitulos/1/plano`, {
      modelo: 'falso',
    });
    const idDoPlano = RespostaDeTarefa.parse(gerar.json()).trabalhoId;
    await ate(idDoPlano, ['concluido']);
    const semTexto = await capitulo(historia);
    expect(semTexto.capitulo).toBeNull();
    expect(semTexto.plano).toMatchObject({ aprovado: false });

    const editado = await pedir('PUT', `/api/historias/${historia}/capitulos/1/plano`, {
      cenas: [{ numero: 2, objetivo: 'Ela devolve o caderno sem dizer nada.' }],
    });
    expect(editado.statusCode).toBe(200);
    expect(PlanoDeCenas.parse(editado.json()).cenas[1]?.objetivo).toBe(
      'Ela devolve o caderno sem dizer nada.',
    );

    const trabalho = await ate(await escrever(historia), ['concluido']);
    expect(trabalho.passos.some((p) => p.tarefa === 'plano_de_cenas')).toBe(false);
    const lido = await capitulo(historia);
    expect(lido.plano).toMatchObject({ aprovado: true });
    expect(lido.plano?.cenas[1]?.objetivo).toBe('Ela devolve o caderno sem dizer nada.');
  });

  it('o pedido de cada cena leva o plano, o texto já escrito e o tamanho', async () => {
    ambiente = await criarAmbiente({ opcoesDaFila: {} });
    await pedir('PATCH', '/api/config', { avancado: { depuracao: true } });
    const historia = await novaHistoria();
    const id = await escrever(historia, { pedido: 'quero uma cena dela chorando' });
    await ate(id, ['concluido']);
    const pasta = join(ambiente.pasta, 'registros', 'pedidos');
    const terceira = await fs.readFile(join(pasta, `${id}-passo-04.txt`), 'utf8');
    expect(terceira).toContain('<plano>');
    expect(terceira).toContain('<-- ESCREVA ESTA AGORA');
    expect(terceira).toContain('<texto_ja_escrito>');
    expect(terceira).toContain('Escreva a cena 3 de 3');
    expect(terceira).toContain('Esta é a última cena. Encerre o capítulo com');
    expect(terceira).toContain('quero uma cena dela chorando');
    const primeira = await fs.readFile(join(pasta, `${id}-passo-02.txt`), 'utf8');
    expect(primeira).not.toContain('<texto_ja_escrito>');
    expect(primeira).toContain('Escreva a cena 1 de 3');
    expect(primeira).toContain('Não encerre o capítulo');
  });

  it('"Acrescentar uma cena" abre uma versão nova e guarda a anterior', async () => {
    ambiente = await criarAmbiente();
    const historia = await novaHistoria();
    await ate(await escrever(historia), ['concluido']);
    const antes = await capitulo(historia);

    const resposta = await pedir('POST', `/api/historias/${historia}/capitulos/1/continuar`, {
      modelo: 'falso',
    });
    expect(resposta.statusCode).toBe(201);
    const trabalho = await ate(RespostaDeTarefa.parse(resposta.json()).trabalhoId, ['concluido']);
    expect(trabalho.receita).toBe('continuar_capitulo');
    expect(trabalho.passos.map((p) => p.rotulo)).toEqual(['Cena extra']);

    const depois = await capitulo(historia);
    expect(depois.capitulo).toMatchObject({ situacao: 'pronto', cenas: 4, versaoAtual: 2 });
    expect(depois.capitulo?.versoes[1]?.motivo).toBe('continuado');
    expect(depois.texto.startsWith(antes.texto)).toBe(true);
    const pasta = (await fs.readdir(join(ambiente.pasta, 'historias')))[0] ?? '';
    const guardada = await fs.readFile(
      join(ambiente.pasta, 'historias', pasta, 'capitulos', '01.versoes', 'v001.md'),
      'utf8',
    );
    expect(guardada).toContain(antes.texto.slice(0, 200));
  });

  it('recusa o que não faz sentido', async () => {
    ambiente = await criarAmbiente();
    const historia = await novaHistoria();
    expect((await pedir('GET', '/api/historias/naoexiste/capitulos/1')).statusCode).toBe(404);
    expect((await pedir('GET', `/api/historias/${historia}/capitulos/2`)).statusCode).toBe(404);
    expect((await pedir('GET', `/api/historias/${historia}/capitulos/x`)).statusCode).toBe(400);
    expect(
      (
        await pedir('POST', `/api/historias/${historia}/capitulos/1/escrever`, {
          modelo: 'inventada',
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (await pedir('POST', `/api/historias/${historia}/capitulos/1/continuar`, {})).statusCode,
    ).toBe(409);

    const id = await escrever(historia);
    // Já está sendo escrito (ou pronto): não começa outro por cima
    expect(
      (await pedir('POST', `/api/historias/${historia}/capitulos/1/escrever`, { modelo: 'falso' }))
        .statusCode,
    ).toBe(409);
    await ate(id, ['concluido']);
    expect(
      (await pedir('POST', `/api/historias/${historia}/capitulos/1/escrever`, { modelo: 'falso' }))
        .statusCode,
    ).toBe(409);
  });

  it('as rotas novas exigem a chave de segurança', async () => {
    ambiente = await criarAmbiente();
    const semChave = { host: cabecalhosValidos.host };
    for (const [metodo, url] of [
      ['GET', '/api/historias/abcd1234/capitulos'],
      ['GET', '/api/historias/abcd1234/capitulos/1'],
      ['POST', '/api/historias/abcd1234/capitulos/1/escrever'],
      ['POST', '/api/historias/abcd1234/capitulos/1/plano'],
      ['PUT', '/api/historias/abcd1234/capitulos/1/plano'],
      ['POST', '/api/historias/abcd1234/capitulos/1/continuar'],
    ] as const) {
      expect((await pedir(metodo, url, undefined, semChave)).statusCode, `${metodo} ${url}`).toBe(
        401,
      );
    }
  });

  it('a cota acaba e eu troco de IA: o capítulo termina e guarda qual IA escreveu', async () => {
    const semCota: ProvedorDeIA = {
      id: 'falso',
      diagnosticar: () => new ProvedorFalso().diagnosticar(),
      listarModelos: () => Promise.resolve([]),
      consultarCota: () => Promise.resolve(null),
      executar: () =>
        Promise.reject(
          new ErroDeIA('COTA_ESGOTADA', 'A cota acabou.', {
            renovaEm: new Date(Date.now() + 3600_000).toISOString(),
          }),
        ),
    };
    ambiente = await criarAmbiente({
      provedores: { falso: semCota, agy: new ProvedorFalso() },
    });
    const historia = await novaHistoria();
    const id = await escrever(historia);
    const parado = await ate(id, ['aguardando_decisao']);
    expect(parado.decisao?.opcoes).toEqual(
      expect.arrayContaining(['trocar:agy-claude-sonnet', 'esperar', 'parar']),
    );
    expect((await capitulo(historia)).capitulo).toBeNull();

    await pedir('POST', `/api/trabalhos/${id}/decidir`, { opcao: 'trocar:agy-claude-sonnet' });
    await ate(id, ['concluido']);
    const lido = await capitulo(historia);
    expect(lido.capitulo?.situacao).toBe('pronto');
    expect(lido.capitulo?.versoes[0]?.ia).toMatchObject({ provedor: 'agy' });
  });
});
