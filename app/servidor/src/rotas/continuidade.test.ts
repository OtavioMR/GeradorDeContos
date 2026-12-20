import { afterEach, describe, expect, it } from 'vitest';
import type { RespostaDaContinuidade } from '@gc/compartilhado';
import { lerConfig } from '../dominio/config.ts';
import { atualizarHistoria, criarHistoria } from '../dominio/historias.ts';
import { criarServidor } from '../servidor.ts';
import {
  CHAVE_DE_TESTE,
  HOST_DE_TESTE,
  PORTA_DE_TESTE,
  pastaTemporaria,
  removerPasta,
} from '../testes/ajudas.ts';
import { prepararPasta } from '../armazem/pasta.ts';
import type { ProvedorDeIA } from '../ia/provedor.ts';
import { ProvedorFalso } from '../ia/falso.ts';

const limpar: (() => Promise<void>)[] = [];
afterEach(async () => {
  while (limpar.length) await limpar.pop()?.();
});

async function montarApp() {
  const pasta = await pastaTemporaria();
  const { caminhos } = await prepararPasta(pasta);
  const pedidosRecebidos: string[] = [];
  const falso = new ProvedorFalso();
  const espiado: ProvedorDeIA = {
    id: 'falso',
    diagnosticar: () => falso.diagnosticar(),
    listarModelos: () => falso.listarModelos(),
    consultarCota: () => falso.consultarCota(),
    executar: (chamada, ouvinte, sinal) => {
      pedidosRecebidos.push(`${chamada.sistema}\n${chamada.mensagem}`);
      return falso.executar(chamada, ouvinte, sinal);
    },
  };
  const criado = await criarServidor({
    caminhos,
    chave: CHAVE_DE_TESTE,
    porta: () => PORTA_DE_TESTE,
    desenvolvimento: true,
    provedores: { falso: espiado, claude: falso, agy: falso },
    esperaDeDesligamentoMs: false,
  });
  await criado.app.ready();
  limpar.push(async () => {
    await criado.app.close();
    await removerPasta(pasta).catch(() => undefined);
  });
  const config = await lerConfig(caminhos);
  config.ia.porGrupo.escrita = 'falso';
  config.ia.porGrupo.planejamento = 'falso';
  config.ia.porGrupo.leves = 'falso';
  config.ia.porGrupo.continuidade = 'falso';
  config.ia.porGrupo.revisao = 'falso';
  await criado.app.inject({
    method: 'PATCH',
    url: '/api/config',
    headers: { 'x-chave': CHAVE_DE_TESTE, host: HOST_DE_TESTE },
    payload: { ia: config.ia },
  });
  const historia = await criarHistoria(caminhos, {
    tipo: 'serie',
    titulo: 'Série de continuidade',
    capitulosPlanejados: 4,
    tamanho: { tipo: 'curto' },
  });
  await atualizarHistoria(caminhos, historia.id, (h) => ({
    ...h,
    situacao: 'escrevendo',
    rascunhoDoPassoAPasso: undefined,
  }));
  return { app: criado.app, fila: criado.contexto.fila, historia, pedidosRecebidos };
}

async function esperarTrabalho(
  fila: { obter: (id: string) => { estado: string } | undefined },
  id: string,
): Promise<{ estado: string }> {
  for (let i = 0; i < 200; i++) {
    const t = fila.obter(id);
    if (t && ['concluido', 'falhou', 'cancelado'].includes(t.estado)) return t;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error('Trabalho não terminou a tempo');
}

describe('rotas de continuidade', () => {
  it('registra continuidade ao escrever capítulo de série, permite corrigir e envia no capítulo seguinte', async () => {
    const { app, fila, historia, pedidosRecebidos } = await montarApp();
    const headers = { 'x-chave': CHAVE_DE_TESTE, host: HOST_DE_TESTE };

    // Escrever capítulo 1
    const r1 = await app.inject({
      method: 'POST',
      url: `/api/historias/${historia.id}/capitulos/1/escrever`,
      headers,
      payload: { modelo: 'falso' },
    });
    expect(r1.statusCode).toBe(201);
    const t1 = await esperarTrabalho(fila, r1.json<{ trabalhoId: string }>().trabalhoId);
    expect(t1.estado).toBe('concluido');

    // Registro do capítulo 1 foi criado automaticamente
    const get1 = await app.inject({
      method: 'GET',
      url: `/api/historias/${historia.id}/continuidade`,
      headers,
    });
    expect(get1.statusCode).toBe(200);
    const dados1 = get1.json<RespostaDaContinuidade>();
    expect(dados1.registros).toHaveLength(1);
    expect(dados1.registros[0]?.capitulo).toBe(1);

    // Corrigir o registro manualmente
    const put = await app.inject({
      method: 'PUT',
      url: `/api/historias/${historia.id}/continuidade/1`,
      headers,
      payload: {
        periodo: 'Segunda-feira chuvosa',
        resumoCurto: 'Isadora achou o relógio quebrado.',
        resumoFactual: 'Isadora encontrou o relógio quebrado atrás da estante.',
        personagens: [
          {
            nome: 'Isadora',
            estadoEmocional: 'desconfiada',
            sabeAgora: ['O relógio parou às 23h15'],
            esconde: [],
          },
        ],
        relacoes: [],
        revelado: [],
        escondido: [],
        pendencias: [],
        fatosFixos: [{ fato: 'Relógio quebrado está na mochila azul', tipo: 'objeto' }],
        proximoPasso: 'Perguntar a Caio sobre o relógio.',
      },
    });
    expect(put.statusCode).toBe(200);

    // Adicionar fato manual
    const manual = await app.inject({
      method: 'POST',
      url: `/api/historias/${historia.id}/continuidade/fatos-manuais`,
      headers,
      payload: { fato: 'A casa só tem uma saída pelos fundos.', tipo: 'lugar' },
    });
    expect(manual.statusCode).toBe(201);

    // Escrever capítulo 2 e verificar que <continuidade> recebeu as correções e o fato manual
    pedidosRecebidos.length = 0;
    const r2 = await app.inject({
      method: 'POST',
      url: `/api/historias/${historia.id}/capitulos/2/escrever`,
      headers,
      payload: { modelo: 'falso' },
    });
    expect(r2.statusCode).toBe(201);
    const t2 = await esperarTrabalho(fila, r2.json<{ trabalhoId: string }>().trabalhoId);
    expect(t2.estado).toBe('concluido');

    const combinado = pedidosRecebidos.join('\n');
    expect(combinado).toContain('<continuidade>');
    expect(combinado).toContain('Relógio quebrado está na mochila azul');
    expect(combinado).toContain('A casa só tem uma saída pelos fundos.');
    expect(combinado).toContain('desconfiada');

    // Refazer capítulo 1 marca registro do capítulo 2 como desatualizado
    const refaz = await app.inject({
      method: 'POST',
      url: `/api/historias/${historia.id}/capitulos/1/refazer`,
      headers,
      payload: { modelo: 'falso' },
    });
    expect(refaz.statusCode).toBe(201);
    const tr = await esperarTrabalho(fila, refaz.json<{ trabalhoId: string }>().trabalhoId);
    expect(tr.estado).toBe('concluido');

    const getAposRefazer = await app.inject({
      method: 'GET',
      url: `/api/historias/${historia.id}/continuidade`,
      headers,
    });
    const dadosAposRefazer = getAposRefazer.json<RespostaDaContinuidade>();
    const reg2 = dadosAposRefazer.registros.find((r) => r.capitulo === 2);
    expect(reg2?.desatualizadoDesde).toBeDefined();

    // Confirmar desatualizados limpa o aviso
    const confirmar = await app.inject({
      method: 'POST',
      url: `/api/historias/${historia.id}/continuidade/desatualizados/confirmar`,
      headers,
      payload: {},
    });
    expect(confirmar.statusCode).toBe(200);
    const dadosConfirmado = confirmar.json<RespostaDaContinuidade>();
    expect(
      dadosConfirmado.registros.find((r) => r.capitulo === 2)?.desatualizadoDesde,
    ).toBeUndefined();
  });
});
