import { describe, expect, it } from 'vitest';
import type { Cota } from '@gc/compartilhado';
import { linhasDaAmostra } from '../testes/amostras.ts';
import { LeitorDoClaude, lerCotaDoClaude } from './leitorDoClaude.ts';
import { ErroDeIA, type Ouvinte } from './provedor.ts';

function ouvinteGravador() {
  const texto: string[] = [];
  const cotas: Cota[] = [];
  let pensou = 0;
  const ouvinte: Ouvinte = {
    aoReceberTexto: (trecho) => texto.push(trecho),
    aoPensar: () => pensou++,
    aoAtualizarCota: (cota) => cotas.push(cota),
  };
  return { ouvinte, texto, cotas, pensou: () => pensou };
}

function ler(linhas: string[], ouvinte: Ouvinte) {
  const leitor = new LeitorDoClaude(ouvinte, () => new Date('2026-12-14T02:00:00Z'));
  for (const linha of linhas) leitor.alimentar(linha);
  return leitor;
}

describe('LeitorDoClaude com a saída real (texto ao vivo)', () => {
  const linhas = linhasDaAmostra('claude_texto_ao_vivo.jsonl');

  it('lê o modelo, a versão e a origem do acesso do evento init', () => {
    const { ouvinte } = ouvinteGravador();
    const leitor = ler(linhas, ouvinte);
    expect(leitor.modeloReal).toMatch(/^claude-/);
    expect(leitor.versao).toMatch(/^\d+\.\d+\.\d+/);
    expect(leitor.origemDaChave).toBe('none');
  });

  it('entrega os trechos ao vivo e o texto final oficial (result)', () => {
    const g = ouvinteGravador();
    const leitor = ler(linhas, g.ouvinte);
    expect(g.texto.length).toBeGreaterThan(10);
    expect(g.texto.join('')).toBe(leitor.textoAoVivo);

    const resposta = leitor.concluir(1.4);
    expect(resposta.texto.length).toBeGreaterThan(20);
    // O texto ao vivo e o oficial dizem a mesma coisa.
    expect(resposta.texto).toBe(g.texto.join(''));
    expect(resposta.tokens.entrada).toBeGreaterThan(0);
    expect(resposta.tokens.saida).toBeGreaterThan(0);
    expect(resposta.modeloReal).toMatch(/^claude-/);
    expect(resposta.origemDaChave).toBe('none');
  });

  it('lê a cota: janela de 5 horas e da semana, como o que foi USADO', () => {
    const g = ouvinteGravador();
    ler(linhas, g.ouvinte);
    const cota = g.cotas.at(-1);
    expect(cota?.provedor).toBe('claude');
    const nomes = cota?.janelas.map((janela) => janela.nome);
    expect(nomes).toContain('cinco_horas');
    for (const janela of cota?.janelas ?? []) {
      expect(janela.usado).toBeGreaterThanOrEqual(0);
      expect(janela.usado).toBeLessThanOrEqual(1);
      expect(Number.isNaN(Date.parse(janela.renovaEm ?? ''))).toBe(false);
    }
  });

  it('um evento desconhecido é ignorado sem erro', () => {
    const g = ouvinteGravador();
    const comNovidade = [
      ...linhas.slice(0, 5),
      JSON.stringify({ type: 'evento_do_futuro', coisa: 1 }),
      JSON.stringify({ type: 'stream_event', event: { type: 'tipo_novo', x: 1 } }),
      'isto nem é JSON',
      ...linhas.slice(5),
    ];
    const leitor = ler(comNovidade, g.ouvinte);
    expect(leitor.linhasIgnoradas).toBe(1);
    expect(leitor.concluir(1).texto.length).toBeGreaterThan(20);
  });

  it('acento dividido entre dois trechos de texto fica inteiro no resultado', () => {
    const g = ouvinteGravador();
    const evento = (texto: string) =>
      JSON.stringify({
        type: 'stream_event',
        event: {
          type: 'content_block_delta',
          index: 0,
          delta: { type: 'text_delta', text: texto },
        },
      });
    const leitor = new LeitorDoClaude(g.ouvinte);
    leitor.alimentar(evento('Coração, ação e emo'));
    leitor.alimentar(evento('ção: é assim.'));
    expect(leitor.textoAoVivo).toBe('Coração, ação e emoção: é assim.');
  });
});

describe('LeitorDoClaude com a saída real (resposta estruturada)', () => {
  it('devolve o structured_output', () => {
    const g = ouvinteGravador();
    const leitor = ler(linhasDaAmostra('claude_resposta_estruturada.jsonl'), g.ouvinte);
    const resposta = leitor.concluir(1.3);
    const titulos = (resposta.estruturado as { titulos: string[] }).titulos;
    expect(Array.isArray(titulos)).toBe(true);
    expect(titulos).toHaveLength(3);
  });
});

describe('LeitorDoClaude: situações de erro', () => {
  const resultado = (extra: object) =>
    JSON.stringify({ type: 'result', is_error: true, subtype: 'error', ...extra });

  it('erro 429 vira COTA_ESGOTADA', () => {
    const leitor = ler(
      [resultado({ api_error_status: 429, result: 'Rate limited' })],
      ouvinteGravador().ouvinte,
    );
    expect(() => leitor.concluir(1)).toThrowError(
      expect.objectContaining({ codigo: 'COTA_ESGOTADA' }),
    );
  });

  it('texto de limite de uso vira COTA_ESGOTADA', () => {
    const leitor = ler(
      [resultado({ result: 'Claude usage limit reached. Your limit will reset at 6pm.' })],
      ouvinteGravador().ouvinte,
    );
    expect(() => leitor.concluir(1)).toThrowError(
      expect.objectContaining({ codigo: 'COTA_ESGOTADA' }),
    );
  });

  it('rate_limit_event que não é "allowed" também é cota esgotada, com a hora da renovação', () => {
    const eventoDeCota = JSON.stringify({
      type: 'rate_limit_event',
      rate_limit_info: {
        status: 'rejected',
        unifiedWindows: { five_hour: { utilization: 1, resetsAt: 1797216000, status: 'rejected' } },
      },
    });
    const leitor = ler([eventoDeCota], ouvinteGravador().ouvinte);
    expect(leitor.cotaEsgotada).toBe(true);
    try {
      leitor.concluir(1);
      expect.unreachable();
    } catch (erro) {
      expect(erro).toBeInstanceOf(ErroDeIA);
      expect((erro as ErroDeIA).codigo).toBe('COTA_ESGOTADA');
      expect((erro as ErroDeIA).detalhes.renovaEm).toBe(new Date(1797216000 * 1000).toISOString());
    }
  });

  it('"allowed_warning" (perto do limite) ainda deixa escrever', () => {
    const aviso = JSON.stringify({
      type: 'rate_limit_event',
      rate_limit_info: {
        status: 'allowed_warning',
        unifiedWindows: { five_hour: { utilization: 0.9 } },
      },
    });
    const todas: string[] = linhasDaAmostra('claude_texto_ao_vivo.jsonl');
    const linhas = [...todas.slice(0, -2), aviso, ...todas.slice(-1)];
    const leitor = ler(linhas, ouvinteGravador().ouvinte);
    expect(leitor.cotaEsgotada).toBe(false);
    expect(leitor.concluir(1).texto.length).toBeGreaterThan(20);
  });

  it('erro 529 vira SOBRECARGA; 401, SEM_LOGIN', () => {
    expect(() =>
      ler(
        [resultado({ api_error_status: 529, result: 'Overloaded' })],
        ouvinteGravador().ouvinte,
      ).concluir(1),
    ).toThrowError(expect.objectContaining({ codigo: 'SOBRECARGA' }));
    expect(() =>
      ler(
        [resultado({ api_error_status: 401, result: 'Please run /login' })],
        ouvinteGravador().ouvinte,
      ).concluir(1),
    ).toThrowError(expect.objectContaining({ codigo: 'SEM_LOGIN' }));
  });

  it('terminar sem o evento result: RESPOSTA_CORTADA com o texto parcial (ou VAZIA, se nada chegou)', () => {
    const linhas = linhasDaAmostra('claude_texto_ao_vivo.jsonl');
    const semFim = linhas.filter((linha) => !linha.includes('"type":"result"'));
    try {
      ler(semFim, ouvinteGravador().ouvinte).concluir(1);
      expect.unreachable();
    } catch (erro) {
      expect((erro as ErroDeIA).codigo).toBe('RESPOSTA_CORTADA');
      expect((erro as ErroDeIA).detalhes.textoParcial?.length).toBeGreaterThan(20);
    }
    expect(() => ler([], ouvinteGravador().ouvinte).concluir(1)).toThrowError(
      expect.objectContaining({ codigo: 'RESPOSTA_VAZIA' }),
    );
  });

  it('result sem texto: RESPOSTA_VAZIA', () => {
    const vazio = JSON.stringify({ type: 'result', is_error: false, result: '  ', usage: {} });
    expect(() => ler([vazio], ouvinteGravador().ouvinte).concluir(1)).toThrowError(
      expect.objectContaining({ codigo: 'RESPOSTA_VAZIA' }),
    );
  });

  it('avisa quando a IA está raciocinando (thinking_delta), uma vez por pausa', () => {
    const g = ouvinteGravador();
    const pensar = JSON.stringify({
      type: 'stream_event',
      event: {
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'thinking_delta', thinking: '...' },
      },
    });
    ler([pensar, pensar, pensar], g.ouvinte);
    expect(g.pensou()).toBe(1);
  });
});

describe('lerCotaDoClaude', () => {
  it('sem janelas conhecidas: nada', () => {
    expect(lerCotaDoClaude({ status: 'allowed' })).toBeUndefined();
    expect(lerCotaDoClaude(undefined)).toBeUndefined();
  });
});
