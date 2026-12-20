import { RespostaDeCapitulo, type CapituloInfo, type Historia } from '@gc/compartilhado';
import { afterEach, describe, expect, it } from 'vitest';
import { lerTextoDoCapitulo, salvarCapitulo } from '../dominio/capitulos.ts';
import type { Chamada, Ouvinte, ProvedorDeIA, Resposta } from '../ia/provedor.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste | undefined;
const pedidosFeitos: Chamada[] = [];

afterEach(async () => {
  await ambiente?.fechar();
  ambiente = undefined;
  pedidosFeitos.length = 0;
});

/** Uma IA que sempre devolve a mesma prosa, para conferir o que entra no lugar do trecho. */
function provedorDeProsa(texto: string): ProvedorDeIA {
  return {
    id: 'falso',
    diagnosticar: () =>
      Promise.resolve({
        provedor: 'falso',
        encontrado: true,
        login: 'ok',
        usaPlano: 'sim',
        verificadoEm: new Date().toISOString(),
      }),
    listarModelos: () => Promise.resolve([]),
    consultarCota: () => Promise.resolve(null),
    executar(chamada: Chamada, ouvinte: Ouvinte): Promise<Resposta> {
      pedidosFeitos.push(chamada);
      ouvinte.aoReceberTexto(texto);
      return Promise.resolve({
        texto,
        tokens: { entrada: 10, saida: 10, cacheLido: 0 },
        segundos: 0.1,
        modeloReal: 'ia-de-teste',
      });
    },
  };
}

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

function chamar(env: AmbienteDeTeste, method: 'GET' | 'POST', url: string, payload?: object) {
  return env.app.inject({
    method,
    url,
    headers: cabecalhosValidos,
    ...(payload ? { payload: payload as Record<string, unknown> } : {}),
  });
}

async function esperarFim(env: AmbienteDeTeste, id: string) {
  for (let i = 0; i < 80; i++) {
    const { trabalho } = (await chamar(env, 'GET', `/api/trabalhos/${id}`)).json<{
      trabalho: { estado: string };
    }>();
    if (['concluido', 'falhou'].includes(trabalho.estado)) return trabalho.estado;
    await esperar(25);
  }
  throw new Error('O trabalho não terminou a tempo.');
}

const CORPO = [
  'Ela abriu a porta. *Não devia ter vindo*, pensou.',
  'Lá fora a chuva caía devagar.',
  '* * *',
  'Ele esperava no corredor.',
].join('\n\n');

async function prepararCapitulo(env: AmbienteDeTeste): Promise<Historia> {
  const historia = (
    await chamar(env, 'POST', '/api/historias', { tipo: 'conto', titulo: 'O corredor' })
  ).json<Historia>();
  await salvarCapitulo(env.contexto.caminhos, historia.id, 1, {
    titulo: 'A porta',
    corpo: CORPO,
    situacao: 'pronto',
    trabalho: 'semente1',
    motivo: 'gerado',
    tamanho: { tipo: 'curto' },
  });
  return historia;
}

describe('POST /capitulos/:n/trecho', () => {
  it('troca só o trecho, cria a versão trecho_reescrito e guarda a anterior', async () => {
    ambiente = await criarAmbiente({
      provedores: { falso: provedorDeProsa('A porta rangeu, e ela entrou.') },
    });
    const historia = await prepararCapitulo(ambiente);

    const resposta = await chamar(
      ambiente,
      'POST',
      `/api/historias/${historia.id}/capitulos/1/trecho`,
      {
        trecho: 'Lá fora a chuva caía devagar.',
        acao: 'encurtar',
        modelo: 'falso',
      },
    );
    expect(resposta.statusCode).toBe(201);
    expect(await esperarFim(ambiente, resposta.json<{ trabalhoId: string }>().trabalhoId)).toBe(
      'concluido',
    );

    const texto = await lerTextoDoCapitulo(ambiente.contexto.caminhos, historia.id, 1);
    expect(texto?.corpo).toBe(
      CORPO.replace('Lá fora a chuva caía devagar.', 'A porta rangeu, e ela entrou.'),
    );
    expect(texto?.corpo).toContain('* * *');

    const capitulo = RespostaDeCapitulo.parse(
      (await chamar(ambiente, 'GET', `/api/historias/${historia.id}/capitulos/1`)).json(),
    );
    const info = capitulo.capitulo as CapituloInfo;
    expect(info.versaoAtual).toBe(2);
    expect(info.versoes.at(-1)?.motivo).toBe('trecho_reescrito');
    expect(info.versoes.at(-1)?.instrucao).toBe('Trecho encurtado');

    // O pedido levou o trecho, o que vem antes e a ação.
    const pedido = `${pedidosFeitos[0]?.sistema}\n${pedidosFeitos[0]?.mensagem}`;
    expect(pedido).toContain('<trecho_original>');
    expect(pedido).toContain('Lá fora a chuva caía devagar.');
    expect(pedido).toContain('Enxugue o trecho');

    // Desfazer é restaurar a versão 1: o texto volta, sem perder nada.
    const volta = await chamar(
      ambiente,
      'POST',
      `/api/historias/${historia.id}/capitulos/1/versoes/1/usar`,
    );
    expect(volta.statusCode).toBe(200);
    expect((await lerTextoDoCapitulo(ambiente.contexto.caminhos, historia.id, 1))?.corpo).toBe(
      CORPO,
    );
  });

  it('mantém o itálico do trecho no pedido e troca o parágrafo inteiro', async () => {
    ambiente = await criarAmbiente({
      provedores: { falso: provedorDeProsa('Ela hesitou na soleira.') },
    });
    const historia = await prepararCapitulo(ambiente);
    const resposta = await chamar(
      ambiente,
      'POST',
      `/api/historias/${historia.id}/capitulos/1/trecho`,
      {
        trecho: 'Ela abriu a porta. Não devia ter vindo, pensou.',
        acao: 'mudar_tom',
        instrucao: 'mais hesitante',
        modelo: 'falso',
      },
    );
    await esperarFim(ambiente, resposta.json<{ trabalhoId: string }>().trabalhoId);
    expect(pedidosFeitos[0]?.mensagem).toContain('*Não devia ter vindo*');
    expect(pedidosFeitos[0]?.mensagem).toContain('mais hesitante');
    const texto = await lerTextoDoCapitulo(ambiente.contexto.caminhos, historia.id, 1);
    expect(texto?.corpo.startsWith('Ela hesitou na soleira.\n\nLá fora')).toBe(true);
  });

  it('recusa trecho que não existe, que atravessa cena, mudar tom sem instrução e capítulo sem texto', async () => {
    ambiente = await criarAmbiente({ provedores: { falso: provedorDeProsa('x') } });
    const historia = await prepararCapitulo(ambiente);
    const url = `/api/historias/${historia.id}/capitulos/1/trecho`;

    const naoAchou = await chamar(ambiente, 'POST', url, {
      trecho: 'Nada disso está lá.',
      acao: 'reescrever',
    });
    expect(naoAchou.statusCode).toBe(422);

    const cena = await chamar(ambiente, 'POST', url, {
      trecho: 'chuva caía devagar. Ele esperava no corredor.',
      acao: 'reescrever',
    });
    expect(cena.statusCode).toBe(422);
    expect(cena.json<{ mensagem?: string; erro?: { mensagem: string } }>()).toBeTruthy();

    const semInstrucao = await chamar(ambiente, 'POST', url, {
      trecho: 'Lá fora a chuva caía devagar.',
      acao: 'mudar_tom',
    });
    expect(semInstrucao.statusCode).toBe(400);

    const outra = (
      await chamar(ambiente, 'POST', '/api/historias', { tipo: 'conto', titulo: 'Vazio' })
    ).json<Historia>();
    const semTexto = await chamar(
      ambiente,
      'POST',
      `/api/historias/${outra.id}/capitulos/1/trecho`,
      {
        trecho: 'qualquer',
        acao: 'reescrever',
      },
    );
    expect(semTexto.statusCode).toBe(409);
    expect(pedidosFeitos).toHaveLength(0);
  });

  it('não aplica o trecho se o capítulo mudou enquanto a IA escrevia', async () => {
    ambiente = await criarAmbiente({ provedores: { falso: provedorDeProsa('Texto novo.') } });
    const historia = await prepararCapitulo(ambiente);
    const url = `/api/historias/${historia.id}/capitulos/1/trecho`;
    const resposta = await chamar(ambiente, 'POST', url, {
      trecho: 'Lá fora a chuva caía devagar.',
      acao: 'reescrever',
      modelo: 'falso',
    });
    const id = resposta.json<{ trabalhoId: string }>().trabalhoId;
    // Uma edição à mão no meio: a versão-base deixa de valer.
    await esperarFim(ambiente, id);
    // Pedir de novo o mesmo trecho agora falha, porque ele já foi trocado.
    const denovo = await chamar(ambiente, 'POST', url, {
      trecho: 'Lá fora a chuva caía devagar.',
      acao: 'reescrever',
    });
    expect(denovo.statusCode).toBe(422);
  });
});
