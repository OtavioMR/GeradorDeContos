import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CapituloInfo,
  Historia,
  RespostaDeCapitulo,
  RespostaDeTarefa,
  RetratoDoTrabalho,
} from '@gc/compartilhado';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
let base: string;
beforeEach(async () => {
  ambiente = await criarAmbiente();
});
afterEach(async () => {
  await ambiente.fechar();
});

const pedir = (metodo: 'GET' | 'POST' | 'PUT', url: string, corpo?: object) =>
  ambiente.app.inject({
    method: metodo,
    url,
    headers: cabecalhosValidos,
    ...(corpo ? { payload: corpo } : {}),
  });

async function terminar(resposta: { json(): unknown }) {
  const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
  for (;;) {
    const { trabalho } = RetratoDoTrabalho.parse(
      (await pedir('GET', `/api/trabalhos/${trabalhoId}`)).json(),
    );
    if (trabalho.estado === 'concluido') return trabalho;
    if (trabalho.estado === 'falhou') throw new Error(trabalho.erro?.mensagem);
    await new Promise((r) => setTimeout(r, 10));
  }
}

const ler = async () => RespostaDeCapitulo.parse((await pedir('GET', base)).json());
const TRES_CENAS = 'Primeira cena.\n\n* * *\n\nSegunda cena.\n\n* * *\n\nTerceira cena.';

/** Um conto escrito com a IA de teste e depois editado à mão para ter três cenas conhecidas. */
async function contoEscrito() {
  const historia = Historia.parse((await pedir('POST', '/api/historias', {})).json());
  base = `/api/historias/${historia.id}/capitulos/1`;
  await terminar(await pedir('POST', `${base}/escrever`, { modelo: 'falso' }));
  const antes = await ler();
  const editado = await pedir('PUT', `${base}/texto`, { texto: TRES_CENAS, anterior: antes.texto });
  expect(editado.statusCode).toBe(200);
}

describe('ajustes e versões', () => {
  it('a edição cria uma única versão de segurança e recusa texto desatualizado', async () => {
    await contoEscrito();
    await pedir('PUT', `${base}/texto`, { texto: `${TRES_CENAS} Mais.`, anterior: TRES_CENAS });
    const atual = await ler();
    expect(atual.capitulo?.versoes.map((v) => v.motivo)).toEqual(['gerado', 'editado']);
    const velho = await pedir('PUT', `${base}/texto`, { texto: 'x', anterior: TRES_CENAS });
    expect(velho.statusCode).toBe(409);
  });

  it('Mudar algo reescreve só a cena afetada e Desfazer volta ao texto exato', async () => {
    await contoEscrito();
    await terminar(await pedir('POST', `${base}/mudar`, { pedido: 'mais mágoa', modelo: 'falso' }));
    const depois = await ler();
    const cenas = depois.texto.split('\n\n* * *\n\n');
    expect(cenas).toHaveLength(3);
    expect(cenas[0]).not.toBe('Primeira cena.');
    expect(cenas.slice(1)).toEqual(['Segunda cena.', 'Terceira cena.']);
    expect(depois.capitulo?.versoes.at(-1)).toMatchObject({
      motivo: 'mudar_algo',
      instrucao: 'mais mágoa',
    });

    const anterior = (depois.capitulo?.versaoAtual ?? 0) - 1;
    const info = CapituloInfo.parse(
      (await pedir('POST', `${base}/versoes/${anterior}/usar`)).json(),
    );
    expect(info.versoes.at(-1)?.motivo).toBe('restaurado');
    expect((await ler()).texto).toBe(TRES_CENAS);
  });

  it('ajuste rápido e Refazer criam versões novas e guardam a anterior', async () => {
    await contoEscrito();
    await terminar(await pedir('POST', `${base}/mudar`, { ajuste: 'mais_curto', modelo: 'falso' }));
    await terminar(
      await pedir('POST', `${base}/refazer`, { instrucao: 'com chuva', modelo: 'falso' }),
    );
    const atual = await ler();
    expect(atual.capitulo?.versoes.map((v) => v.motivo)).toEqual([
      'gerado',
      'editado',
      'ajuste_rapido',
      'refeito',
    ]);
    const guardada = await pedir('GET', `${base}/versoes/2`);
    expect(guardada.json()).toMatchObject({ texto: TRES_CENAS });
  });

  it('guarda e tira a avaliação', async () => {
    await contoEscrito();
    await pedir('PUT', `${base}/avaliacao`, { nota: 'gostei', comentario: 'ótimo' });
    expect((await ler()).capitulo?.avaliacao).toMatchObject({ nota: 'gostei' });
    await pedir('PUT', `${base}/avaliacao`, { nota: null });
    expect((await ler()).capitulo?.avaliacao).toBeUndefined();
  });
});
