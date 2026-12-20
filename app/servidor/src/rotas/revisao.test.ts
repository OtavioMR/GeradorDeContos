import {
  RespostaDeAplicarRevisao,
  RespostaDeCapitulo,
  RespostaDeIgnorarAviso,
  RespostaDeRaioX,
  type Historia,
} from '@gc/compartilhado';
import { afterEach, describe, expect, it } from 'vitest';
import { salvarCapitulo } from '../dominio/capitulos.ts';
import type { Chamada, Ouvinte, ProvedorDeIA, Resposta } from '../ia/provedor.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste | undefined;

afterEach(async () => {
  await ambiente?.fechar();
  ambiente = undefined;
});

function esperar(ms: number) {
  return new Promise<void>((resolver) => setTimeout(resolver, ms));
}

async function chamar(
  env: AmbienteDeTeste,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT',
  url: string,
  payload?: unknown,
) {
  return env.app.inject({
    method,
    url,
    headers: cabecalhosValidos,
    ...(payload !== undefined ? { payload: payload as Record<string, unknown> } : {}),
  });
}

async function esperarTrabalho(env: AmbienteDeTeste, trabalhoId: string) {
  for (let i = 0; i < 60; i++) {
    const res = await chamar(env, 'GET', `/api/trabalhos/${trabalhoId}`);
    const body = res.json<{ trabalho: { estado: string } }>();
    if (body.trabalho.estado === 'concluido' || body.trabalho.estado === 'falhou') {
      return body.trabalho.estado;
    }
    await esperar(25);
  }
  throw new Error('Trabalho não terminou a tempo.');
}

function criarProvedorDeRevisao(avisos: unknown[]): ProvedorDeIA {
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
    executar(chamada: Chamada, _ouvinte: Ouvinte): Promise<Resposta> {
      const estruturado = { avisos };
      return Promise.resolve({
        texto: JSON.stringify(estruturado),
        estruturado,
        tokens: { entrada: Math.ceil(chamada.mensagem.length / 4), saida: 50, cacheLido: 0 },
        segundos: 0.1,
        modeloReal: 'ia-de-teste',
      });
    },
  };
}

describe('rotas de Raio-x e revisão', () => {
  it('roda Raio-x local, executa revisão, ignora aviso (sem voltar) e aplica múltiplos numa versão só', async () => {
    const avisosDaIA = [
      {
        tipo: 'continuidade',
        gravidade: 'alta',
        trecho: 'Caio enfiou o copo vazio dentro do outro',
        problema: 'Quem ficou com o copo vazio foi Isadora na cena anterior.',
        sugestao: 'Caio olhou para o copo vazio que ela ainda segurava',
        referencia: 'cena 1, parágrafo final',
      },
      {
        tipo: 'nome',
        gravidade: 'media',
        trecho: 'Isadorra fechou o caderno',
        problema: 'O nome correto é Isadora.',
        sugestao: 'Isadora fechou o caderno',
        referencia: 'elenco',
      },
      {
        tipo: 'repeticao',
        gravidade: 'baixa',
        trecho: 'a chuva caía',
        problema: 'Frase repetida mais de uma vez.',
        sugestao: 'a garoa continuava',
        referencia: 'capítulo 1',
      },
    ];

    ambiente = await criarAmbiente({
      provedores: { falso: criarProvedorDeRevisao(avisosDaIA) },
    });

    const criada = (
      await chamar(ambiente, 'POST', '/api/historias', {
        tipo: 'serie',
        titulo: 'Série Revisão',
        capitulosPlanejados: 3,
      })
    ).json<Historia>();

    await chamar(ambiente, 'PATCH', `/api/historias/${criada.id}`, {
      personagensSimples: [{ nome: 'Isadora', descricao: 'Estudante de história.' }],
    });

    const corpoOriginal = [
      'Depois ficou com o copo vazio na mão, apertado contra o casaco. Lá fora a chuva caía.',
      '* * *',
      'Caio enfiou o copo vazio dentro do outro e abriu o guarda-chuva. Isadorra fechou o caderno. Enquanto isso, a chuva caía sobre o muro.',
    ].join('\n\n');

    await salvarCapitulo(ambiente.contexto.caminhos, criada.id, 1, {
      titulo: 'Capítulo Um',
      corpo: corpoOriginal,
      situacao: 'pronto',
      trabalho: 'seed0001',
      motivo: 'gerado',
      tamanho: { tipo: 'curto' },
    });

    // 1. Raio-x local
    const resRaioX = await chamar(
      ambiente,
      'GET',
      `/api/historias/${criada.id}/capitulos/1/raio-x`,
    );
    expect(resRaioX.statusCode).toBe(200);
    const { raioX } = RespostaDeRaioX.parse(resRaioX.json());
    expect(raioX.nomesSuspeitos.some((n) => n.encontrado === 'Isadorra')).toBe(true);
    expect(raioX.ritmo.palavrasPorCena).toHaveLength(2);

    // 2. Dispara revisão pela IA
    const resRevisar = await chamar(
      ambiente,
      'POST',
      `/api/historias/${criada.id}/capitulos/1/revisar`,
      { modelo: 'falso' },
    );
    expect(resRevisar.statusCode).toBe(201);
    const { trabalhoId } = resRevisar.json<{ trabalhoId: string }>();
    expect(await esperarTrabalho(ambiente, trabalhoId)).toBe('concluido');

    const cap1 = RespostaDeCapitulo.parse(
      (await chamar(ambiente, 'GET', `/api/historias/${criada.id}/capitulos/1`)).json(),
    );
    expect(cap1.revisaoAvisos).toHaveLength(3);
    const avisoCopo = cap1.revisaoAvisos?.find((a) => a.tipo === 'continuidade');
    const avisoNome = cap1.revisaoAvisos?.find((a) => a.tipo === 'nome');
    const avisoDuplicado = cap1.revisaoAvisos?.find((a) => a.tipo === 'repeticao');
    expect(avisoCopo?.aplicavel).toBe(true);
    expect(avisoNome?.aplicavel).toBe(true);
    expect(avisoDuplicado?.ocorrencias).toBe(2);
    expect(avisoDuplicado?.aplicavel).toBe(false);

    // 3. Ignora o aviso duplicado e confere que continua ignorado ao revisar de novo
    const resIgnorar = await chamar(
      ambiente,
      'POST',
      `/api/historias/${criada.id}/capitulos/1/revisao/${avisoDuplicado!.id}/ignorar`,
    );
    expect(resIgnorar.statusCode).toBe(200);
    const ignorado = RespostaDeIgnorarAviso.parse(resIgnorar.json());
    expect(ignorado.revisaoAvisos.find((a) => a.id === avisoDuplicado!.id)?.estado).toBe(
      'ignorado',
    );

    const resRevisar2 = await chamar(
      ambiente,
      'POST',
      `/api/historias/${criada.id}/capitulos/1/revisar`,
      { modelo: 'falso' },
    );
    await esperarTrabalho(ambiente, resRevisar2.json<{ trabalhoId: string }>().trabalhoId);
    const cap2 = RespostaDeCapitulo.parse(
      (await chamar(ambiente, 'GET', `/api/historias/${criada.id}/capitulos/1`)).json(),
    );
    expect(cap2.revisaoAvisos?.find((a) => a.tipo === 'repeticao')?.estado).toBe('ignorado');

    // 4. Aplica os dois avisos aplicáveis de uma vez → gera UMA versão nova (`revisao_aplicada`)
    const copoId = cap2.revisaoAvisos!.find((a) => a.tipo === 'continuidade')!.id;
    const nomeId = cap2.revisaoAvisos!.find((a) => a.tipo === 'nome')!.id;
    const resAplicar = await chamar(
      ambiente,
      'POST',
      `/api/historias/${criada.id}/capitulos/1/revisao/aplicar`,
      { avisoIds: [copoId, nomeId] },
    );
    expect(resAplicar.statusCode).toBe(200);
    const aplicado = RespostaDeAplicarRevisao.parse(resAplicar.json());
    expect(aplicado.aplicados).toBe(2);
    expect(aplicado.versaoCriada).toBe(2);
    expect(aplicado.capitulo.versoes.at(-1)?.motivo).toBe('revisao_aplicada');

    const capFinal = RespostaDeCapitulo.parse(
      (await chamar(ambiente, 'GET', `/api/historias/${criada.id}/capitulos/1`)).json(),
    );
    expect(capFinal.texto).toContain('Caio olhou para o copo vazio que ela ainda segurava');
    expect(capFinal.texto).toContain('Isadora fechou o caderno');
    expect(capFinal.revisaoAvisos?.find((a) => a.id === copoId)?.estado).toBe('aplicado');
    expect(capFinal.revisaoAvisos?.find((a) => a.id === nomeId)?.estado).toBe('aplicado');

    // 5. Desfazer (restaurar versão 1) volta exatamente ao texto anterior
    const resRestaurar = await chamar(
      ambiente,
      'POST',
      `/api/historias/${criada.id}/capitulos/1/versoes/1/usar`,
    );
    expect(resRestaurar.statusCode).toBe(200);
    const capRestaurado = RespostaDeCapitulo.parse(
      (await chamar(ambiente, 'GET', `/api/historias/${criada.id}/capitulos/1`)).json(),
    );
    expect(capRestaurado.texto).toBe(corpoOriginal);
  });

  it('gera revisão automática ao escrever capítulo quando revisaoAutomatica está ligada', async () => {
    const avisosDaIA = [
      {
        tipo: 'continuidade',
        gravidade: 'alta',
        trecho: 'trecho',
        problema: 'Aviso automático.',
        sugestao: 'trecho corrigido',
        referencia: 'capítulo 1',
      },
    ];
    ambiente = await criarAmbiente({
      provedores: {
        falso: {
          ...criarProvedorDeRevisao(avisosDaIA),
          async executar(chamada, ouvinte, sinal) {
            if (chamada.esquema) {
              if (chamada.mensagem.includes('revisão cuidadosa')) {
                return criarProvedorDeRevisao(avisosDaIA).executar(chamada, ouvinte, sinal);
              }
              return {
                texto: JSON.stringify({
                  titulo: 'Teste Auto',
                  cenas: [1, 2].map((i) => ({
                    objetivo: `Cena ${i}`,
                    local: 'Casa',
                    momento: 'Manhã',
                    personagens: ['Ana'],
                    avancoEmocional: 'Calma',
                  })),
                  final: { tipo: 'calmo', descricao: 'Fim.' },
                }),
                estruturado: {
                  titulo: 'Teste Auto',
                  cenas: [1, 2].map((i) => ({
                    objetivo: `Cena ${i}`,
                    local: 'Casa',
                    momento: 'Manhã',
                    personagens: ['Ana'],
                    avancoEmocional: 'Calma',
                  })),
                  final: { tipo: 'calmo', descricao: 'Fim.' },
                },
                tokens: { entrada: 100, saida: 50, cacheLido: 0 },
                segundos: 0.05,
                modeloReal: 'ia-de-teste',
              };
            }
            const texto = 'Um trecho simples da cena.';
            ouvinte.aoReceberTexto(texto);
            return {
              texto,
              tokens: { entrada: 100, saida: 10, cacheLido: 0 },
              segundos: 0.05,
              modeloReal: 'ia-de-teste',
            };
          },
        },
      },
    });

    const criada = (
      await chamar(ambiente, 'POST', '/api/historias', { tipo: 'conto', titulo: 'Conto Auto' })
    ).json<Historia>();
    await chamar(ambiente, 'PATCH', `/api/historias/${criada.id}`, {
      tamanho: { tipo: 'curto' },
    });
    const resEscrever = await chamar(
      ambiente,
      'POST',
      `/api/historias/${criada.id}/capitulos/1/escrever`,
      { modelo: 'falso' },
    );
    expect(resEscrever.statusCode).toBe(201);
    const { trabalhoId } = resEscrever.json<{ trabalhoId: string }>();
    expect(await esperarTrabalho(ambiente, trabalhoId)).toBe('concluido');

    const cap = RespostaDeCapitulo.parse(
      (await chamar(ambiente, 'GET', `/api/historias/${criada.id}/capitulos/1`)).json(),
    );
    expect(cap.capitulo?.situacao).toBe('pronto');
    expect(cap.revisaoAvisos).toHaveLength(1);
    expect(cap.revisaoAvisos?.[0]?.aplicavel).toBe(true);
  });
});
