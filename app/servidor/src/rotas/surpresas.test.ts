import { afterEach, describe, expect, it } from 'vitest';
import {
  Historia,
  RespostaDeTarefa,
  RetratoDoTrabalho,
  SurpresasPlanejadas,
  capituloDoAcontecimento,
  surpresasDoCapitulo,
  type Acontecimento,
  type EstadoDoTrabalho,
} from '@gc/compartilhado';
import { ProvedorFalso } from '../ia/falso.ts';
import type { Chamada, Ouvinte, ProvedorDeIA, Resposta } from '../ia/provedor.ts';
import { cabecalhosValidos, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
const chamadas: Chamada[] = [];
afterEach(async () => {
  await ambiente.fechar();
  chamadas.length = 0;
});

const pedir = (metodo: 'GET' | 'POST' | 'PATCH', url: string, corpo?: object) =>
  ambiente.app.inject({
    method: metodo,
    url,
    headers: cabecalhosValidos,
    ...(corpo ? { payload: corpo as Record<string, unknown> } : {}),
  });

async function ate(id: string, estado: EstadoDoTrabalho, ms = 8000) {
  const limite = Date.now() + ms;
  for (;;) {
    const { trabalho, textos } = RetratoDoTrabalho.parse(
      (await pedir('GET', `/api/trabalhos/${id}`)).json(),
    );
    if (trabalho.estado === estado) return { trabalho, textos };
    if (Date.now() > limite) throw new Error(`Esperava ${estado}, está ${trabalho.estado}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** O provedor falso de sempre, anotando o que recebe. */
function falsoQueAnota(): ProvedorDeIA {
  const falso = new ProvedorFalso();
  return {
    id: 'falso',
    diagnosticar: () => falso.diagnosticar(),
    listarModelos: () => falso.listarModelos(),
    consultarCota: () => falso.consultarCota(),
    executar(chamada: Chamada, ouvinte: Ouvinte, sinal: AbortSignal): Promise<Resposta> {
      chamadas.push(chamada);
      return falso.executar(chamada, ouvinte, sinal);
    },
  };
}

async function novaHistoria(corpo: object = {}, criacao: object = {}) {
  const criada = Historia.parse((await pedir('POST', '/api/historias', criacao)).json());
  await pedir('PATCH', `/api/historias/${criada.id}`, {
    premissa: { valor: 'Dois colegas só se falam por causa de um trabalho.', origem: 'eu' },
    ...corpo,
  });
  return criada.id;
}

const SURPRESA: Acontecimento = {
  id: 'su000001',
  descricao: 'A carta do pai nunca foi enviada: foi a irmã quem a escondeu.',
  momento: { capitulo: 2 },
  origem: 'ia',
  oculto: true,
};

describe('planejar_surpresas', () => {
  it('entrega surpresas no formato certo e exige a história e a premissa', async () => {
    ambiente = await criarAmbiente();
    const id = await novaHistoria();
    const resposta = await pedir('POST', '/api/tarefas', {
      tarefa: 'planejar_surpresas',
      historiaId: id,
      parametros: { modelo: 'falso', quantas: 2 },
    });
    expect(resposta.statusCode).toBe(201);
    const { trabalhoId } = RespostaDeTarefa.parse(resposta.json());
    const { textos } = await ate(trabalhoId, 'concluido');
    const saida = SurpresasPlanejadas.parse(JSON.parse(textos['1'] ?? 'null'));
    expect(saida.surpresas.length).toBeGreaterThan(0);

    const semHistoria = await pedir('POST', '/api/tarefas', {
      tarefa: 'planejar_surpresas',
      parametros: { modelo: 'falso' },
    });
    expect(semHistoria.statusCode).toBe(400);

    const vazia = Historia.parse((await pedir('POST', '/api/historias', {})).json());
    const semPremissa = await pedir('POST', '/api/tarefas', {
      tarefa: 'planejar_surpresas',
      historiaId: vazia.id,
      parametros: { modelo: 'falso' },
    });
    expect(semPremissa.statusCode).toBe(400);
  });

  it('numa série o pedido diz quantos capítulos há e o que já está planejado', async () => {
    ambiente = await criarAmbiente({ provedores: { falso: falsoQueAnota() } });
    const id = await novaHistoria(
      {
        acontecimentos: [
          SURPRESA,
          { id: 'ac000001', descricao: 'Uma briga feia.', momento: 'meio', origem: 'eu' },
        ],
      },
      { tipo: 'serie', titulo: 'Série', capitulosPlanejados: 8 },
    );
    const resposta = await pedir('POST', '/api/tarefas', {
      tarefa: 'planejar_surpresas',
      historiaId: id,
      parametros: { modelo: 'falso' },
    });
    await ate(RespostaDeTarefa.parse(resposta.json()).trabalhoId, 'concluido');
    const texto = chamadas.at(-1)?.mensagem ?? '';
    expect(texto).toContain('série de 8 capítulos');
    expect(texto).toContain('no capítulo 2: A carta do pai nunca foi enviada');
    expect(texto).toContain('(já é uma surpresa)');
    expect(texto).toContain('no capítulo 4: Uma briga feia.');
  });
});

describe('a surpresa chega só ao capítulo dela', () => {
  it('capituloDoAcontecimento e surpresasDoCapitulo', () => {
    expect(capituloDoAcontecimento('comeco', 10)).toBe(1);
    expect(capituloDoAcontecimento('meio', 10)).toBe(5);
    expect(capituloDoAcontecimento('fim', 10)).toBe(10);
    expect(capituloDoAcontecimento({ capitulo: 40 }, 10)).toBe(10);
    expect(capituloDoAcontecimento('fim', 1)).toBe(1);
    const visivel: Acontecimento = { ...SURPRESA, id: 'su000002', oculto: false };
    expect(surpresasDoCapitulo([SURPRESA, visivel], 2, 8)).toEqual([SURPRESA]);
    expect(surpresasDoCapitulo([SURPRESA], 3, 8)).toEqual([]);
  });

  it('o pedido do plano e o da cena levam a surpresa; e o capítulo é o do pedido', async () => {
    ambiente = await criarAmbiente({ provedores: { falso: falsoQueAnota() } });
    const id = await novaHistoria({
      tamanho: { tipo: 'normal' },
      acontecimentos: [{ ...SURPRESA, momento: 'meio' }],
    });
    const escrever = async (capitulo: number) => {
      const antes = chamadas.length;
      const resposta = await pedir('POST', `/api/historias/${id}/capitulos/${capitulo}/escrever`, {
        modelo: 'falso',
      });
      expect(resposta.statusCode, resposta.body).toBe(201);
      await ate(RespostaDeTarefa.parse(resposta.json()).trabalhoId, 'concluido');
      return chamadas.slice(antes);
    };
    const pedidos = await escrever(1);
    const plano = pedidos.find((c) => c.mensagem.includes('Planeje o capítulo'));
    const cena = pedidos.find((c) => c.mensagem.includes('Escreva a cena'));
    for (const chamada of [plano, cena]) {
      expect(chamada?.mensagem).toContain('Modo surpresa');
      expect(chamada?.mensagem).toContain('A carta do pai nunca foi enviada');
    }
    // A camada da história nunca leva a surpresa: ela só entra pelo capítulo dela.
    expect(plano?.sistema ?? '').not.toContain('A carta do pai');
  });
});
