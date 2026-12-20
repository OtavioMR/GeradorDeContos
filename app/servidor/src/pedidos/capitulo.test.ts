import { describe, expect, it } from 'vitest';
import type { Acontecimento, CapituloPlanejado } from '@gc/compartilhado';
import {
  extrairFinalDoCapituloAnterior,
  formatarCapituloAnterior,
  formatarCapituloDoMapa,
} from './capitulo.ts';
import { montarPedido } from './montador.ts';

describe('pedidos/capitulo', () => {
  it('devolve o corpo inteiro quando tem até maxPalavras', () => {
    const corpo = 'Primeiro parágrafo curto.\n\nSegundo parágrafo curto.';
    expect(extrairFinalDoCapituloAnterior(corpo, 100)).toBe(corpo);
  });

  it('corta em fronteira de parágrafo guardando o final', () => {
    const p1 = Array(80).fill('alfa').join(' ');
    const p2 = Array(60).fill('beta').join(' ');
    const p3 = Array(60).fill('gama').join(' ');
    const resultado = extrairFinalDoCapituloAnterior(`${p1}\n\n${p2}\n\n${p3}`, 130);
    expect(resultado.startsWith('[…]\n\n')).toBe(true);
    expect(resultado).not.toContain('alfa');
    expect(resultado).toContain('beta');
    expect(resultado).toContain('gama');
  });

  it('corta o último parágrafo quando ele sozinho excede maxPalavras', () => {
    const unico = Array.from({ length: 50 }, (_, i) => `p${i + 1}`).join(' ');
    const resultado = extrairFinalDoCapituloAnterior(unico, 10);
    expect(resultado).toBe('[…]\n\np41 p42 p43 p44 p45 p46 p47 p48 p49 p50');
  });

  it('formata o capítulo anterior com número e título', () => {
    expect(formatarCapituloAnterior(2, 'A chave', 'Ela abriu a porta.')).toBe(
      'Final do capítulo 2 (A chave):\n\nEla abriu a porta.',
    );
    expect(formatarCapituloAnterior(2, '', '   ')).toBe('');
  });

  it('formata capítulo do mapa incluindo acontecimentos visíveis', () => {
    const cap: CapituloPlanejado = {
      numero: 3,
      tituloProvisorio: 'A tempestade',
      objetivo: 'Chegar ao farol antes da maré.',
      cenasPrincipais: ['Travessia de barco', 'Discussão no cais'],
      avancoEmocional: 'Confiança abalada.',
      conflito: 'Segredo sobre a carta.',
      final: { tipo: 'gancho', descricao: 'A luz apaga.' },
      acontecimentos: ['ac000001', 'ac000002'],
      travado: false,
      situacao: 'planejado',
    };
    const acontecimentos: Acontecimento[] = [
      { id: 'ac000001', descricao: 'A carta é rasgada', momento: { capitulo: 3 }, origem: 'eu' },
      {
        id: 'ac000002',
        descricao: 'Reviravolta secreta',
        momento: { capitulo: 3 },
        origem: 'ia',
        oculto: true,
      },
    ];
    const texto = formatarCapituloDoMapa(cap, acontecimentos);
    expect(texto).toContain('Título provisório: A tempestade');
    expect(texto).toContain('Travessia de barco');
    expect(texto).toContain('Final previsto: um gancho: A luz apaga.');
    expect(texto).toContain('A carta é rasgada');
    expect(texto).not.toContain('Reviravolta secreta');
  });

  it('monta pedido com camada <capitulo_anterior> em plano_de_cenas e escrever_cena', async () => {
    const pedido = await montarPedido({
      tarefa: 'escrever_cena',
      guia: 'Guia.',
      regras: [],
      historia: 'História.',
      capituloAnterior: 'Final do capítulo 1:\n\nEla fechou a janela.',
      plano: 'Plano.',
      dados: {
        capitulo: 2,
        cena: 1,
        total: 3,
        proxima: 2,
        ultima: false,
        objetivo: 'Abrir a carta',
        local: 'Sala',
        momento: 'Manhã',
        personagens: 'Ana',
        avancoEmocional: 'Dúvida',
        palavras: 1000,
        minimo: 850,
        maximo: 1150,
        temTextoAnterior: false,
        temCapituloAnterior: true,
      },
    });
    expect(pedido.mensagem).toContain('<capitulo_anterior>');
    expect(pedido.mensagem).toContain('Ela fechou a janela.');
    expect(pedido.mensagem).toContain(
      'Continue naturalmente a partir do final de <capitulo_anterior>',
    );
  });
});
