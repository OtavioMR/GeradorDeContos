import { describe, expect, it } from 'vitest';
import { MODELOS } from '@gc/compartilhado';
import { lerAmostra, linhasDaAmostra } from '../testes/amostras.ts';
import {
  LeitorDoAgy,
  PADRAO_DE_ID_DE_CONVERSA,
  classificarErroDoAgy,
  lerCotaDoAgy,
  lerModelosDoAgy,
} from './leitorDoAgy.ts';
import type { Ouvinte } from './provedor.ts';

function ouvinte() {
  const texto: string[] = [];
  const o: Ouvinte = {
    aoReceberTexto: (t) => texto.push(t),
    aoPensar: () => undefined,
    aoAtualizarCota: () => undefined,
  };
  return { o, texto };
}

describe('LeitorDoAgy com a saída real', () => {
  const linhas = linhasDaAmostra('agy_texto_ao_vivo.jsonl');

  it('lê o id da conversa e o modelo do evento init', () => {
    const g = ouvinte();
    const leitor = new LeitorDoAgy(g.o);
    for (const linha of linhas) leitor.alimentar(linha);
    expect(leitor.idDaConversa).toMatch(PADRAO_DE_ID_DE_CONVERSA);
    expect(leitor.modeloReal).toMatch(/^(gemini|claude)-/);
  });

  it('junta os trechos ao vivo e devolve o texto oficial e os tokens', () => {
    const g = ouvinte();
    const leitor = new LeitorDoAgy(g.o);
    for (const linha of linhas) leitor.alimentar(linha);
    const resposta = leitor.concluir(6.8);
    expect(g.texto.join('')).toBe(resposta.texto);
    expect(resposta.texto.length).toBeGreaterThan(20);
    // O agy leva instruções próprias a cada chamada: a entrada é sempre grande (~11 mil tokens)
    expect(resposta.tokens.entrada).toBeGreaterThan(1000);
    expect(resposta.tokens.saida).toBeGreaterThan(0);
    expect(resposta.idDaConversa).toMatch(PADRAO_DE_ID_DE_CONVERSA);
  });

  it('com --json-schema, o resultado traz o structured_output (a resposta pode vir inteira num evento só)', () => {
    const g = ouvinte();
    const leitor = new LeitorDoAgy(g.o);
    for (const linha of linhasDaAmostra('agy_resposta_estruturada.jsonl')) leitor.alimentar(linha);
    const resposta = leitor.concluir(8);
    const titulos = (resposta.estruturado as { titulos: string[] }).titulos;
    expect(titulos).toHaveLength(3);
    expect(JSON.parse(resposta.texto)).toEqual({ titulos });
  });

  it('no pedido de texto o agy não tenta usar ferramentas: só resposta e fim (04_ia.md, item 6)', () => {
    const tipos = new Set<string>();
    for (const nome of ['agy_texto_ao_vivo.jsonl', 'agy_resposta_estruturada.jsonl']) {
      for (const linha of linhasDaAmostra(nome)) {
        const evento = JSON.parse(linha) as { event: string; step_update?: { step_type?: string } };
        if (evento.event === 'step_update') tipos.add(evento.step_update?.step_type ?? '?');
      }
    }
    expect([...tipos].sort()).toEqual(['agent_response', 'finish', 'user_input']);
  });

  it('um evento desconhecido é ignorado sem erro', () => {
    const g = ouvinte();
    const leitor = new LeitorDoAgy(g.o);
    leitor.alimentar(JSON.stringify({ event: 'evento_novo', x: 1 }));
    leitor.alimentar(
      JSON.stringify({
        event: 'step_update',
        step_update: { step_type: 'tipo_novo', state: 'ACTIVE' },
      }),
    );
    leitor.alimentar('lixo');
    expect(leitor.linhasIgnoradas).toBe(1);
    expect(g.texto).toEqual([]);
  });

  it('sem o evento result: RESPOSTA_CORTADA com o parcial', () => {
    const g = ouvinte();
    const leitor = new LeitorDoAgy(g.o);
    for (const linha of linhas.slice(0, -1)) leitor.alimentar(linha);
    expect(() => leitor.concluir(1)).toThrowError(
      expect.objectContaining({ codigo: 'RESPOSTA_CORTADA' }),
    );
  });

  it('status ERROR: classifica pela mensagem', () => {
    const g = ouvinte();
    const leitor = new LeitorDoAgy(g.o);
    leitor.alimentar(
      JSON.stringify({
        event: 'result',
        result: { status: 'ERROR', error: 'RESOURCE_EXHAUSTED: quota exceeded' },
      }),
    );
    expect(() => leitor.concluir(1)).toThrowError(
      expect.objectContaining({ codigo: 'COTA_ESGOTADA' }),
    );
  });
});

describe('classificarErroDoAgy', () => {
  it.each([
    ['429 Too Many Requests', 'COTA_ESGOTADA'],
    ['model is overloaded', 'SOBRECARGA'],
    ['UNAUTHENTICATED: please sign in', 'SEM_LOGIN'],
    ['blocked by safety filters', 'RECUSA'],
    ['algo estranho', 'DESCONHECIDO'],
  ])('%s -> %s', (mensagem, codigo) => {
    expect(classificarErroDoAgy(mensagem).codigo).toBe(codigo);
  });
});

describe('lerCotaDoAgy: o que o agy informa é o que RESTA', () => {
  it('guarda o USADO, com e sem horário de renovação', () => {
    const cota = lerCotaDoAgy(
      [
        'Gemini Models\tWeekly Limit Remaining\t98%\t2026-12-20T18:26:15Z',
        'Gemini Models\tFive Hour Limit Remaining\t94%\t2026-12-14T06:14:50Z',
        'Claude and GPT models\tWeekly Limit Remaining\t50%\t2026-12-17T22:57:00Z',
        'Claude and GPT models\tFive Hour Limit Remaining\t100%\t',
      ].join('\n'),
      new Date('2026-12-14T02:00:00Z'),
    );
    const janela = (nome: string) => cota?.janelas.find((j) => j.nome === nome);
    expect(janela('gemini_semana')?.usado).toBeCloseTo(0.02);
    expect(janela('gemini_cinco_horas')).toMatchObject({ renovaEm: '2026-12-14T06:14:50Z' });
    expect(janela('gemini_cinco_horas')?.usado).toBeCloseTo(0.06);
    expect(janela('claude_agy_semana')?.usado).toBeCloseTo(0.5);
    expect(janela('claude_agy_cinco_horas')?.usado).toBe(0);
    expect(janela('claude_agy_cinco_horas')?.renovaEm).toBeUndefined();
  });
});

describe('agy models e agy usage (saídas reais)', () => {
  it('lê os modelos, ignorando a linha de aviso', () => {
    const modelos = lerModelosDoAgy(lerAmostra('agy_models.txt'));
    expect(modelos.length).toBeGreaterThan(5);
    expect(modelos[0]?.id).toMatch(/^[a-z0-9-]+$/);
    expect(modelos[0]?.nome.length).toBeGreaterThan(3);
    // Os modelos que o catálogo do app usa (modelos.ts) precisam existir no programa
    for (const modelo of MODELOS.filter((item) => item.provedor === 'agy')) {
      expect(modelos.map((m) => m.id)).toContain(modelo.modelo);
    }
    expect(modelos.some((m) => m.id.startsWith('Fetching'))).toBe(false);
  });

  it('lê a cota e guarda o USADO (o agy informa o que resta)', () => {
    const cota = lerCotaDoAgy(lerAmostra('agy_usage.txt'), new Date('2026-12-14T02:00:00Z'));
    expect(cota?.provedor).toBe('agy');
    expect(cota?.janelas.map((j) => j.nome).sort()).toEqual([
      'claude_agy_cinco_horas',
      'claude_agy_semana',
      'gemini_cinco_horas',
      'gemini_semana',
    ]);
    for (const janela of cota?.janelas ?? []) {
      expect(janela.usado).toBeGreaterThanOrEqual(0);
      expect(janela.usado).toBeLessThanOrEqual(1);
    }
  });

  it('texto que não é a cota: nada', () => {
    expect(lerCotaDoAgy('erro: não autenticado')).toBeNull();
  });
});
