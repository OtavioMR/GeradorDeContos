import { describe, expect, it } from 'vitest';
import type { RegraRapida } from '@gc/compartilhado';
import {
  ErroDeTarefaIndisponivel,
  formatarEscolhas,
  formatarRegras,
  montarPedido,
  tarefaTemModelo,
} from './montador.ts';

const regra = (
  texto: string,
  ativa: boolean,
  tipo: 'fazer' | 'evitar' = 'evitar',
): RegraRapida => ({
  id: 'abcd1234',
  texto,
  tipo,
  ativa,
  origem: 'eu',
  criadaEm: '2026-12-15T10:00:00Z',
});

describe('montarPedido', () => {
  it('as camadas 1 a 3 vão no sistema, na ordem; a tarefa vai por último na mensagem', async () => {
    const pedido = await montarPedido({
      tarefa: 'testar_ia',
      guia: 'Gosto de romances lentos.',
      regras: [regra('Não repetir gestos', true)],
      historia: 'Ritmo: lento',
      textoJaEscrito: 'Era uma vez.',
      dados: { pedidoPontual: 'ZZ' },
    });
    const { sistema, mensagem } = pedido;
    expect(sistema.indexOf('escritor e parceiro criativo')).toBeLessThan(sistema.indexOf('<guia>'));
    expect(sistema.indexOf('<guia>')).toBeLessThan(sistema.indexOf('<regras>'));
    expect(sistema).toContain('Gosto de romances lentos.');
    expect(sistema).toContain('- Não repetir gestos');
    expect(mensagem.indexOf('<historia>')).toBeLessThan(mensagem.indexOf('<texto_ja_escrito>'));
    expect(mensagem.indexOf('<texto_ja_escrito>')).toBeLessThan(mensagem.indexOf('<tarefa>'));
    expect(mensagem.trimEnd().endsWith('</tarefa>')).toBe(true);
    expect(mensagem).toContain('ZZ');
  });

  it('desativar uma regra tira a regra do pedido', async () => {
    const regras = [
      regra('Não descrever roupa em lista', true),
      regra('Evitar "algo" como sujeito', true),
    ];
    const com = await montarPedido({ tarefa: 'testar_ia', guia: '', regras });
    expect(com.sistema).toContain('Não descrever roupa em lista');
    expect(com.sistema).toContain('Evitar "algo" como sujeito');

    const sem = await montarPedido({
      tarefa: 'testar_ia',
      guia: '',
      regras: [{ ...regras[0]!, ativa: false }, regras[1]!],
    });
    expect(sem.sistema).not.toContain('Não descrever roupa em lista');
    expect(sem.sistema).toContain('Evitar "algo" como sujeito');
  });

  it('sem nenhuma regra ativa, a camada de regras nem aparece', async () => {
    const pedido = await montarPedido({
      tarefa: 'testar_ia',
      guia: 'G',
      regras: [regra('x', false)],
    });
    expect(pedido.sistema).not.toContain('<regras>');
  });

  it('não escapa caracteres (o pedido é texto puro, não HTML)', async () => {
    const pedido = await montarPedido({
      tarefa: 'testar_ia',
      guia: '',
      regras: [],
      dados: { pedidoPontual: 'Tom & "clima" <suave>' },
    });
    expect(pedido.mensagem).toContain('Tom & "clima" <suave>');
    expect(pedido.mensagem).not.toContain('&amp;');
  });

  it('o guia de 30 mil caracteres vai inteiro no sistema (e não na linha de comando)', async () => {
    const guia = 'Linha do guia.\n'.repeat(2000);
    const pedido = await montarPedido({ tarefa: 'testar_ia', guia, regras: [] });
    expect(pedido.sistema.length).toBeGreaterThan(30_000);
    expect(pedido.avisos).toEqual([]);
  });

  it('tarefa sem modelo de pedido: erro claro', async () => {
    await expect(
      montarPedido({ tarefa: 'testar_ia', guia: '', regras: [], pastaDosModelos: 'nao-existe' }),
    ).rejects.toBeInstanceOf(ErroDeTarefaIndisponivel);
    expect(tarefaTemModelo('testar_ia')).toBe(true);
    expect(tarefaTemModelo('testar_ia', 'nao-existe')).toBe(false);
  });

  it('tarefa de prosa usa o formato do texto; tarefa estruturada, o formato da resposta', async () => {
    const prosa = await montarPedido({ tarefa: 'testar_ia', guia: '', regras: [] });
    expect(prosa.estruturada).toBe(false);
    expect(prosa.sistema).toContain('Formato do texto');
    expect(prosa.sistema).toContain('Diálogos com travessão');
  });
});

describe('formatarEscolhas (origem por extenso)', () => {
  it('mostra o que não pode mudar, o que a IA decidiu, o que está em aberto e o "tanto faz"', () => {
    const texto = formatarEscolhas([
      { rotulo: 'Ritmo do relacionamento', escolha: { valor: 'Complicado', origem: 'eu' } },
      {
        rotulo: 'Ponto de vista',
        escolha: { valor: 'terceira pessoa próxima de Caio', origem: 'ia' },
      },
      { rotulo: 'Ciúme', escolha: { valor: 'Misto', origem: 'eu', travada: true } },
      { rotulo: 'Final', escolha: { origem: 'aberto' } },
      { rotulo: 'Humor', escolha: { origem: 'aberto', livre: true } },
    ]);
    expect(texto.split('\n')).toEqual([
      'Ritmo do relacionamento: Complicado  [definido pelo leitor: não alterar]',
      'Ponto de vista: terceira pessoa próxima de Caio  [decidido pela IA: pode desenvolver]',
      'Ciúme: Misto  [definido pelo leitor: não alterar; nunca mudar]',
      'Final: em aberto  [ainda não decidido]',
      'Humor: livre  [a IA decide caso a caso]',
    ]);
  });
});

describe('formatarRegras', () => {
  it('separa fazer e evitar', () => {
    const texto = formatarRegras([regra('A', true, 'fazer'), regra('B', true, 'evitar')]);
    expect(texto).toBe('Fazer:\n- A\n\nEvitar:\n- B');
  });
});
