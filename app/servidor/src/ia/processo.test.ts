import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { ErroDeIA } from './provedor.ts';
import { rodarComandoCurto, rodarProcesso } from './processo.ts';

const node = process.execPath;
const base = { cwd: tmpdir(), env: process.env };

describe('rodarProcesso', () => {
  it('lê a saída linha a linha e entrega o que o programa recebeu pela entrada', async () => {
    const linhas: string[] = [];
    const resultado = await rodarProcesso({
      ...base,
      executavel: node,
      argumentos: [
        '-e',
        "process.stdin.setEncoding('utf8');let t='';process.stdin.on('data',d=>t+=d).on('end',()=>{console.log('um');console.log('eco:'+t)})",
      ],
      entrada: 'olá, mundo',
      aoLinha: (linha) => linhas.push(linha),
    });
    expect(resultado).toMatchObject({ codigo: 0, motivo: 'fim' });
    expect(linhas).toEqual(['um', 'eco:olá, mundo']);
  });

  it('não quebra uma letra acentuada dividida entre dois pedaços', async () => {
    // "é" são dois bytes (0xC3 0xA9); o programa escreve um byte de cada vez, com pausa.
    const roteiro = `
      const bytes = Buffer.from('ação é ótima\\nsegunda linha: ç\\n', 'utf8');
      let i = 0;
      const enviar = () => {
        if (i >= bytes.length) return;
        process.stdout.write(bytes.subarray(i, i + 1));
        i++;
        setTimeout(enviar, 1);
      };
      enviar();
    `;
    const linhas: string[] = [];
    await rodarProcesso({
      ...base,
      executavel: node,
      argumentos: ['-e', roteiro],
      aoLinha: (l) => linhas.push(l),
    });
    expect(linhas).toEqual(['ação é ótima', 'segunda linha: ç']);
  });

  it('entrega a última linha mesmo sem quebra no fim, e ignora o \\r do Windows', async () => {
    const linhas: string[] = [];
    await rodarProcesso({
      ...base,
      executavel: node,
      argumentos: ['-e', "process.stdout.write('a\\r\\nb')"],
      aoLinha: (l) => linhas.push(l),
    });
    expect(linhas).toEqual(['a', 'b']);
  });

  it('guarda só o final do stderr (4 KB)', async () => {
    const resultado = await rodarProcesso({
      ...base,
      executavel: node,
      argumentos: ['-e', "process.stderr.write('x'.repeat(10000) + 'FIM')"],
    });
    expect(resultado.stderr.length).toBeLessThanOrEqual(4096);
    expect(resultado.stderr.endsWith('FIM')).toBe(true);
  });

  it('cancelar encerra o programa e tudo o que ele ligou', async () => {
    const controle = new AbortController();
    const inicio = Date.now();
    const espera = rodarProcesso({
      ...base,
      executavel: node,
      argumentos: ['-e', "console.log('pronto');setInterval(()=>{},1000)"],
      sinal: controle.signal,
      aoLinha: () => controle.abort(),
    });
    const resultado = await espera;
    expect(resultado.motivo).toBe('cancelado');
    expect(Date.now() - inicio).toBeLessThan(10_000);
  });

  it('já cancelado antes de começar: nem liga o programa', async () => {
    const controle = new AbortController();
    controle.abort();
    const resultado = await rodarProcesso({
      ...base,
      executavel: node,
      argumentos: ['-e', "require('fs').writeFileSync('nao-deveria-existir.txt','x')"],
      sinal: controle.signal,
    });
    expect(resultado.motivo).toBe('cancelado');
  });

  it('para quando passa muito tempo sem nenhuma saída', async () => {
    const resultado = await rodarProcesso({
      ...base,
      executavel: node,
      argumentos: ['-e', 'setInterval(()=>{},1000)'],
      limites: { totalMs: 60_000, semSaidaMs: 300 },
    });
    expect(resultado.motivo).toBe('sem_saida');
  });

  it('para quando passa do tempo total, mesmo com saída chegando', async () => {
    const resultado = await rodarProcesso({
      ...base,
      executavel: node,
      argumentos: ['-e', "setInterval(()=>console.log('x'),50)"],
      limites: { totalMs: 400, semSaidaMs: 60_000 },
    });
    expect(resultado.motivo).toBe('tempo_total');
  });

  it('programa que não existe vira PROGRAMA_NAO_ENCONTRADO', async () => {
    await expect(
      rodarProcesso({ ...base, executavel: 'programa-que-nao-existe-gc', argumentos: [] }),
    ).rejects.toMatchObject({ codigo: 'PROGRAMA_NAO_ENCONTRADO' });
    await expect(
      rodarProcesso({ ...base, executavel: 'programa-que-nao-existe-gc', argumentos: [] }),
    ).rejects.toBeInstanceOf(ErroDeIA);
  });

  it('não passa pelo terminal: caracteres especiais chegam como argumentos comuns', async () => {
    const linhas: string[] = [];
    await rodarProcesso({
      ...base,
      executavel: node,
      argumentos: [
        '-e',
        'console.log(JSON.stringify(process.argv.slice(1)))',
        '&& echo perigo',
        '"aspas"',
        '',
      ],
      aoLinha: (l) => linhas.push(l),
    });
    expect(JSON.parse(linhas[0] ?? '[]')).toEqual(['&& echo perigo', '"aspas"', '']);
  });
});

describe('rodarComandoCurto', () => {
  it('junta tudo o que o comando escreveu', async () => {
    const saida = await rodarComandoCurto(node, ['-e', "console.log('a');console.log('b')"], base);
    expect(saida.texto).toBe('a\nb');
    expect(saida.codigo).toBe(0);
  });
});
