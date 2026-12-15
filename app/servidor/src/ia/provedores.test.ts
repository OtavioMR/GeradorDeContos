import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ambienteSemChaveDeApi } from './ambiente.ts';
import { argumentosDoAgy, entradaDoAgy, mensagemDoAgy } from './agy.ts';
import { argumentosDoClaude } from './claude.ts';
import { ProvedorFalso, exemploDoEsquema } from './falso.ts';
import { ErroDeIA, type Chamada, type Ouvinte } from './provedor.ts';

const chamada = (extra: Partial<Chamada> = {}): Chamada => ({
  modelo: 'sonnet',
  sistema: 'SISTEMA',
  mensagem: 'MENSAGEM',
  limites: { totalMs: 1000, semSaidaMs: 1000 },
  pastaDoTrabalho: 'x',
  ...extra,
});

describe('argumentos do claude (04_ia.md, seção 3.1)', () => {
  it('tem as proteções: sem ferramentas, sem MCP, sem conversa guardada, --safe-mode', () => {
    const args = argumentosDoClaude(chamada(), 'C:\\dados\\sistema.txt');
    expect(args).toContain('-p');
    expect(args).toContain('--safe-mode');
    expect(args).toContain('--strict-mcp-config');
    expect(args).toContain('--disable-slash-commands');
    expect(args).toContain('--no-session-persistence');
    expect(args[args.indexOf('--tools') + 1]).toBe('');
    expect(args[args.indexOf('--model') + 1]).toBe('sonnet');
    expect(args[args.indexOf('--system-prompt-file') + 1]).toBe('C:\\dados\\sistema.txt');
    expect(args).toContain('--include-partial-messages');
  });

  it('NUNCA usa --bare (esse modo só aceita chave de API)', () => {
    const todos = [
      argumentosDoClaude(chamada(), 'a'),
      argumentosDoClaude(chamada({ esquema: { type: 'object' }, esforco: 'alto' }), 'a'),
    ].flat();
    expect(todos.some((arg) => arg.includes('bare'))).toBe(false);
  });

  it('o pedido não vai na linha de comando: nem o sistema, nem a mensagem', () => {
    const args = argumentosDoClaude(
      chamada({ mensagem: 'M'.repeat(100_000), sistema: 'S'.repeat(100_000) }),
      'a',
    );
    expect(args.join(' ').length).toBeLessThan(1000);
  });

  it('--json-schema só nas tarefas estruturadas; --effort só quando não é o padrão', () => {
    expect(argumentosDoClaude(chamada(), 'a')).not.toContain('--json-schema');
    expect(argumentosDoClaude(chamada(), 'a')).not.toContain('--effort');
    const args = argumentosDoClaude(
      chamada({ esquema: { type: 'object' }, esforco: 'medio' }),
      'a',
    );
    expect(JSON.parse(args[args.indexOf('--json-schema') + 1] ?? '')).toEqual({ type: 'object' });
    expect(args[args.indexOf('--effort') + 1]).toBe('medium');
  });
});

describe('argumentos e entrada do agy (04_ia.md, seção 4.1)', () => {
  it('"-p=" é sempre o último argumento, e roda em --sandbox', () => {
    for (const c of [chamada(), chamada({ esquema: { type: 'object' } })]) {
      const args = argumentosDoAgy(c);
      expect(args.at(-1)).toBe('-p=');
      expect(args).toContain('--sandbox');
      expect(args).toContain('--disable-slash-commands');
      expect(args[args.indexOf('--input-format') + 1]).toBe('stream-json');
    }
  });

  it('a entrada é UMA linha de JSON, com as instruções no começo da mensagem', () => {
    const entrada = entradaDoAgy(
      chamada({ sistema: 'regra com "aspas"\ne quebra', mensagem: 'pedido' }),
    );
    expect(entrada.endsWith('\n')).toBe(true);
    expect(entrada.trimEnd().includes('\n')).toBe(false);
    const evento = JSON.parse(entrada) as {
      event: string;
      message: { role: string; content: string };
    };
    expect(evento.event).toBe('user');
    expect(evento.message.role).toBe('user');
    expect(evento.message.content).toBe(
      '<instrucoes>\nregra com "aspas"\ne quebra\n</instrucoes>\n\npedido',
    );
  });

  it('sem sistema, a mensagem vai sozinha', () => {
    expect(mensagemDoAgy(chamada({ sistema: '  ', mensagem: 'só isto' }))).toBe('só isto');
  });
});

describe('ambienteSemChaveDeApi', () => {
  it('apaga ANTHROPIC_API_KEY em qualquer caixa e preserva o resto', () => {
    const limpo = ambienteSemChaveDeApi({
      ANTHROPIC_API_KEY: 'sk-segredo',
      anthropic_api_key: 'sk-outro',
      PATH: 'C:\\bin',
      USERPROFILE: 'C:\\Users\\x',
    });
    expect(Object.keys(limpo).map((k) => k.toUpperCase())).not.toContain('ANTHROPIC_API_KEY');
    expect(limpo).toEqual({ PATH: 'C:\\bin', USERPROFILE: 'C:\\Users\\x' });
  });

  it('não altera o ambiente original', () => {
    const original = { ANTHROPIC_API_KEY: 'x' };
    ambienteSemChaveDeApi(original);
    expect(original.ANTHROPIC_API_KEY).toBe('x');
  });
});

function gravador() {
  const texto: string[] = [];
  let pensou = 0;
  let cotas = 0;
  const ouvinte: Ouvinte = {
    aoReceberTexto: (t) => texto.push(t),
    aoPensar: () => pensou++,
    aoAtualizarCota: () => cotas++,
  };
  return { ouvinte, texto, pensou: () => pensou, cotas: () => cotas };
}

describe('provedor falso', () => {
  const sinal = () => new AbortController().signal;

  it('escreve em pedaços de 2 a 8 caracteres, respeitando o tamanho pedido', async () => {
    const g = gravador();
    const resposta = await new ProvedorFalso().executar(
      chamada({ palavrasAlvo: 300 }),
      g.ouvinte,
      sinal(),
    );
    expect(g.texto.length).toBeGreaterThan(50);
    expect(Math.min(...g.texto.slice(0, -1).map((t) => t.length))).toBeGreaterThanOrEqual(2);
    expect(Math.max(...g.texto.map((t) => t.length))).toBeLessThanOrEqual(8);
    expect(resposta.texto).toBe(g.texto.join(''));
    expect(resposta.texto.length).toBe(300 * 6);
    expect(g.pensou()).toBe(1);
    expect(g.cotas()).toBeGreaterThan(0);
  });

  it('tarefa estruturada: devolve um JSON de exemplo que passa no esquema', async () => {
    const esquemaZod = z.object({
      titulos: z.array(z.string()).min(3),
      motivo: z.enum(['a', 'b']),
      nota: z.number().int().min(1),
    });
    const esquema = z.toJSONSchema(esquemaZod);
    const resposta = await new ProvedorFalso().executar(
      chamada({ esquema }),
      gravador().ouvinte,
      sinal(),
    );
    expect(esquemaZod.safeParse(resposta.estruturado).success).toBe(true);
    expect(exemploDoEsquema(esquema)).toEqual(resposta.estruturado);
  });

  it.each([
    ['#erro:cota', 'COTA_ESGOTADA'],
    ['#erro:tempo', 'TEMPO_ESGOTADO'],
    ['#erro:login', 'SEM_LOGIN'],
    ['#erro:corte', 'RESPOSTA_CORTADA'],
  ])('o pedido com %s simula %s', async (marca, codigo) => {
    const g = gravador();
    await expect(
      new ProvedorFalso().executar(
        chamada({ mensagem: `escreva ${marca}`, palavrasAlvo: 50 }),
        g.ouvinte,
        sinal(),
      ),
    ).rejects.toMatchObject({ codigo });
  });

  it('o corte entrega metade do texto como parcial', async () => {
    const g = gravador();
    try {
      await new ProvedorFalso().executar(
        chamada({ mensagem: '#erro:corte', palavrasAlvo: 100 }),
        g.ouvinte,
        sinal(),
      );
      expect.unreachable();
    } catch (erro) {
      expect(erro).toBeInstanceOf(ErroDeIA);
      expect((erro as ErroDeIA).detalhes.textoParcial).toBe(g.texto.join(''));
      expect(g.texto.join('').length).toBe(300);
    }
  });

  it('a cota esgotada traz a hora da renovação', async () => {
    try {
      await new ProvedorFalso().executar(
        chamada({ mensagem: '#erro:cota' }),
        gravador().ouvinte,
        sinal(),
      );
      expect.unreachable();
    } catch (erro) {
      expect(Date.parse((erro as ErroDeIA).detalhes.renovaEm ?? '')).toBeGreaterThan(Date.now());
    }
  });

  it('cancelar no meio do texto para na hora', async () => {
    const controle = new AbortController();
    const g = gravador();
    const provedor = new ProvedorFalso({ msPorTrecho: 2 });
    const espera = provedor.executar(chamada({ palavrasAlvo: 2000 }), g.ouvinte, controle.signal);
    await new Promise((r) => setTimeout(r, 60));
    controle.abort();
    await expect(espera).rejects.toMatchObject({ codigo: 'CANCELADO' });
    expect(g.texto.join('').length).toBeGreaterThan(0);
    expect(g.texto.join('').length).toBeLessThan(12_000);
  });
});
