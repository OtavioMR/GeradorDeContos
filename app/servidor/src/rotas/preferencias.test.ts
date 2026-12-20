import { afterEach, describe, expect, it } from 'vitest';
import {
  PreferenciaProposta,
  RegraRapida,
  RespostaDeAvaliacoes,
  RespostaDeTarefa,
  RetratoDoTrabalho,
  type EstadoDoTrabalho,
  type Historia,
} from '@gc/compartilhado';
import { salvarCapitulo } from '../dominio/capitulos.ts';
import { formatarAvaliacoesParaPedido } from '../dominio/avaliacoes.ts';
import type { Chamada, Ouvinte, ProvedorDeIA, Resposta } from '../ia/provedor.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
const chamadas: Chamada[] = [];
afterEach(async () => {
  await ambiente.fechar();
  chamadas.length = 0;
});

const pedir = (metodo: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, corpo?: object) =>
  ambiente.app.inject({
    method: metodo,
    url,
    headers: cabecalhosValidos,
    ...(corpo ? { payload: corpo as Record<string, unknown> } : {}),
  });

async function ate(id: string, estado: EstadoDoTrabalho, ms = 5000) {
  const limite = Date.now() + ms;
  for (;;) {
    const retrato = RetratoDoTrabalho.parse((await pedir('GET', `/api/trabalhos/${id}`)).json());
    if (retrato.trabalho.estado === estado) return retrato;
    if (Date.now() > limite) throw new Error(`Esperava ${estado}, está ${retrato.trabalho.estado}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** Uma IA que anota o que recebeu e devolve sempre o mesmo texto. */
function provedorQueAnota(texto: string, estruturado?: unknown): ProvedorDeIA {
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
      chamadas.push(chamada);
      ouvinte.aoReceberTexto(texto);
      return Promise.resolve({
        texto,
        tokens: { entrada: 10, saida: 10, cacheLido: 0 },
        segundos: 0.1,
        modeloReal: 'ia-de-teste',
        ...(estruturado === undefined ? {} : { estruturado }),
      });
    },
  };
}

async function historiaComCapitulos(titulo: string, quantos: number): Promise<Historia> {
  const historia = (
    await pedir('POST', '/api/historias', { tipo: 'conto', titulo })
  ).json<Historia>();
  for (let n = 1; n <= quantos; n++) {
    await salvarCapitulo(ambiente.contexto.caminhos, historia.id, n, {
      titulo: `Capítulo ${n}`,
      corpo: 'Ela abriu a porta.\n\n* * *\n\nEle esperava.',
      situacao: 'pronto',
      trabalho: `semente${n}`,
      motivo: 'gerado',
      tamanho: { tipo: 'curto' },
    });
  }
  return historia;
}

describe('generalizar_preferencia', () => {
  it('devolve uma regra curta no formato certo (IA de teste)', async () => {
    ambiente = await criarAmbiente();
    const resposta = await pedir('POST', '/api/tarefas', {
      tarefa: 'generalizar_preferencia',
      parametros: { modelo: 'falso', pedido: 'Ela devia estar mais magoada na cena do corredor.' },
    });
    expect(resposta.statusCode).toBe(201);
    const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
    const retrato = await ate(trabalhoId, 'concluido');
    const regra = PreferenciaProposta.parse(JSON.parse(retrato.textos['1'] ?? 'null'));
    expect(regra.texto.length).toBeGreaterThan(0);
  });

  it('o pedido do leitor vai no modelo, junto com as regras que já existem', async () => {
    ambiente = await criarAmbiente({
      provedores: {
        falso: provedorQueAnota('{}', { texto: 'Mostrar a mágoa pelos gestos', tipo: 'fazer' }),
      },
    });
    const resposta = await pedir('POST', '/api/tarefas', {
      tarefa: 'generalizar_preferencia',
      parametros: { modelo: 'falso', pedido: 'mais magoada no corredor' },
    });
    const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
    await ate(trabalhoId, 'concluido');
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]?.mensagem).toContain('"mais magoada no corredor"');
    expect(chamadas[0]?.esquema).toBeDefined();
  });

  it('sem o pedido do leitor a tarefa é recusada (400)', async () => {
    ambiente = await criarAmbiente();
    const resposta = await pedir('POST', '/api/tarefas', {
      tarefa: 'generalizar_preferencia',
      parametros: { modelo: 'falso', pedido: '   ' },
    });
    expect(resposta.statusCode).toBe(400);
  });
});

describe('regra aprendida', () => {
  it('com historiaDeOrigem a regra nasce "aprendida" e guarda de onde veio', async () => {
    ambiente = await criarAmbiente();
    const historia = await historiaComCapitulos('O corredor', 1);
    const resposta = await pedir('POST', '/api/gosto/regras', {
      texto: 'Mostrar a mágoa pelos gestos',
      tipo: 'fazer',
      historiaDeOrigem: historia.id,
    });
    expect(resposta.statusCode).toBe(201);
    const regra = RegraRapida.parse(resposta.json());
    expect(regra).toMatchObject({
      origem: 'aprendida',
      historiaDeOrigem: historia.id,
      ativa: true,
    });
  });

  it('sem historiaDeOrigem continua "eu"', async () => {
    ambiente = await criarAmbiente();
    const regra = RegraRapida.parse(
      (await pedir('POST', '/api/gosto/regras', { texto: 'Sem listas', tipo: 'evitar' })).json(),
    );
    expect(regra.origem).toBe('eu');
    expect(regra.historiaDeOrigem).toBeUndefined();
  });
});

describe('GET /api/gosto/avaliacoes', () => {
  it('reúne as avaliações de todas as histórias, da mais recente para a mais antiga', async () => {
    ambiente = await criarAmbiente();
    const a = await historiaComCapitulos('Primeira', 1);
    const b = await historiaComCapitulos('Segunda', 1);
    const c = await historiaComCapitulos('Terceira', 1);
    const avaliar = (id: string, corpo: object) =>
      pedir('PUT', `/api/historias/${id}/capitulos/1/avaliacao`, corpo);
    await avaliar(a.id, { nota: 'gostei', comentario: 'Ótima abertura' });
    await new Promise((r) => setTimeout(r, 5));
    await avaliar(b.id, { nota: 'nao_gostei' });
    await new Promise((r) => setTimeout(r, 5));
    await avaliar(c.id, { nota: 'nao_gostei', comentario: 'Diálogo explicativo' });

    const lista = RespostaDeAvaliacoes.parse((await pedir('GET', '/api/gosto/avaliacoes')).json());
    expect(lista.map((item) => [item.historiaTitulo, item.capitulo, item.nota])).toEqual([
      ['Terceira', 1, 'nao_gostei'],
      ['Segunda', 1, 'nao_gostei'],
      ['Primeira', 1, 'gostei'],
    ]);
    expect(lista[2]?.comentario).toBe('Ótima abertura');
    expect(lista[1]?.comentario).toBeUndefined();
  });

  it('sem nenhuma avaliação a lista é vazia', async () => {
    ambiente = await criarAmbiente();
    expect((await pedir('GET', '/api/gosto/avaliacoes')).json()).toEqual([]);
  });
});

describe('avaliações nos pedidos', () => {
  const avaliacoes = [
    { nota: 'gostei', comentario: 'A cena da chuva', em: '2026-01-03T10:00:00.000Z' },
    { nota: 'nao_gostei', comentario: 'O narrador explicou a dor', em: '2026-01-02T10:00:00.000Z' },
    { nota: 'gostei', em: '2026-01-01T10:00:00.000Z' },
  ].map((item, i) => ({
    historiaId: 'abcd1234',
    historiaTitulo: 'X',
    capitulo: i + 1,
    tituloDoCapitulo: 'T',
    ...item,
  })) as Parameters<typeof formatarAvaliacoesParaPedido>[0];

  it('só entram comentários, separados em funcionou e não funcionou', () => {
    const texto = formatarAvaliacoesParaPedido(avaliacoes);
    expect(texto).toContain('Funcionou, segundo o leitor:\n- A cena da chuva');
    expect(texto).toContain('Não funcionou, segundo o leitor:\n- O narrador explicou a dor');
    expect(texto.match(/^- /gm)).toHaveLength(2);
  });

  it('sem comentários não há texto; comentários longos são cortados e só os 8 mais recentes vão', () => {
    expect(formatarAvaliacoesParaPedido([])).toBe('');
    const muitas = Array.from({ length: 12 }, (_, i) => ({
      ...avaliacoes[0],
      capitulo: i + 1,
      comentario: `${'x'.repeat(300)}${i}`,
    })) as typeof avaliacoes;
    const texto = formatarAvaliacoesParaPedido(muitas);
    expect(texto.match(/^- /gm)).toHaveLength(8);
    expect(texto).toContain('…');
  });

  it('ligado nas configurações, o comentário vai nas regras do pedido de escrita; desligado, não', async () => {
    ambiente = await criarAmbiente({
      provedores: { falso: provedorQueAnota('A porta rangeu, e ela entrou.') },
    });
    const historia = await historiaComCapitulos('O corredor', 1);
    await pedir('PUT', `/api/historias/${historia.id}/capitulos/1/avaliacao`, {
      nota: 'gostei',
      comentario: 'Adorei o silêncio no corredor',
    });
    const ajustar = async (trecho: string) => {
      const resposta = await pedir('POST', `/api/historias/${historia.id}/capitulos/1/trecho`, {
        trecho,
        acao: 'encurtar',
        modelo: 'falso',
      });
      const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
      await ate(trabalhoId, 'concluido');
    };
    await ajustar('Ela abriu a porta.');
    expect(chamadas.at(-1)?.sistema).not.toContain('Adorei o silêncio no corredor');

    await pedir('PATCH', '/api/config', { escrita: { usarAvaliacoesNosPedidos: true } });
    await ajustar('Ele esperava.');
    expect(chamadas.at(-1)?.sistema).toContain('Adorei o silêncio no corredor');
  });
});
