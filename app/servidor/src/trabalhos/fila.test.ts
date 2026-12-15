import { promises as fs } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Trabalho,
  configPadrao,
  type Config,
  type EstadoDoTrabalho,
  type Provedor,
} from '@gc/compartilhado';
import { prepararPasta, type Caminhos } from '../armazem/pasta.ts';
import {
  ErroDeIA,
  type Chamada,
  type Ouvinte,
  type ProvedorDeIA,
  type Resposta,
} from '../ia/provedor.ts';
import { RegistroDeIAs } from '../ia/registro.ts';
import { lerUso, arquivoDeUso } from '../registros/uso.ts';
import { pastaTemporaria, removerPasta } from '../testes/ajudas.ts';
import { ErroDeEstado, FilaDeTrabalhos } from './fila.ts';
import type { DefinicaoDeReceita } from './receita.ts';
import { receitaTarefaRapida } from './receitas/tarefaRapida.ts';

// ---------------------------------------------------------------- ajudas

type Etapa = (chamada: Chamada, ouvinte: Ouvinte, sinal: AbortSignal) => Promise<Resposta>;

const respostaDe = (texto: string): Resposta => ({
  texto,
  tokens: { entrada: 10, saida: 5, cacheLido: 0 },
  segundos: 0.1,
  modeloReal: 'modelo-de-teste',
});

const sucesso =
  (texto: string): Etapa =>
  (_chamada, ouvinte) => {
    ouvinte.aoReceberTexto(texto);
    return Promise.resolve(respostaDe(texto));
  };

const falha =
  (codigo: ErroDeIA['codigo'], detalhes: ErroDeIA['detalhes'] = {}): Etapa =>
  (_chamada, ouvinte) => {
    if (detalhes.textoParcial) ouvinte.aoReceberTexto(detalhes.textoParcial);
    return Promise.reject(new ErroDeIA(codigo, `falha de teste: ${codigo}`, detalhes));
  };

/** Um provedor que segue um roteiro: a n-ésima chamada faz a n-ésima etapa (a última se repete). */
class ProvedorRoteirizado implements ProvedorDeIA {
  readonly chamadas: Chamada[] = [];
  constructor(
    readonly id: Provedor,
    private readonly roteiro: Etapa[],
  ) {}
  diagnosticar() {
    return Promise.resolve({
      provedor: this.id,
      encontrado: true,
      login: 'ok' as const,
      usaPlano: 'sim' as const,
      verificadoEm: new Date().toISOString(),
    });
  }
  listarModelos() {
    return Promise.resolve([]);
  }
  consultarCota() {
    return Promise.resolve(null);
  }
  executar(chamada: Chamada, ouvinte: Ouvinte, sinal: AbortSignal): Promise<Resposta> {
    const etapa = this.roteiro[Math.min(this.chamadas.length, this.roteiro.length - 1)];
    this.chamadas.push(chamada);
    if (!etapa) throw new Error('roteiro vazio');
    return etapa(chamada, ouvinte, sinal);
  }
}

/** Todos os grupos de tarefa na IA de teste (nada de programas de verdade nos testes). */
function configDeTeste(extra: (c: Config) => Config = (c) => c): Config {
  const base = configPadrao();
  const todos = {
    escrita: 'falso',
    planejamento: 'falso',
    leves: 'falso',
    continuidade: 'falso',
    revisao: 'falso',
  };
  return extra({ ...base, ia: { ...base.ia, porGrupo: todos } });
}

/** Uma receita de teste com N passos de prosa, do tamanho de `palavras`. */
function receitaDeVariosPassos(passos: number, palavras = 40): DefinicaoDeReceita {
  return {
    passos: () =>
      Array.from({ length: passos }, (_, i) => ({
        rotulo: `Cena ${i + 1} de ${passos}`,
        tarefa: 'testar_ia' as const,
      })),
    pedido: ({ parcial, passo }) =>
      Promise.resolve({
        tarefa: parcial.trim() ? ('continuar' as const) : ('testar_ia' as const),
        sistema: '',
        mensagem: `passo ${passo.numero}${parcial.trim() ? ` <texto_ja_escrito>${parcial}</texto_ja_escrito>` : ''}`,
        prosa: true,
        palavrasAlvo: palavras,
      }),
    resumo: () => 'Pronto',
  };
}

interface Ambiente {
  caminhos: Caminhos;
  pasta: string;
  fila: FilaDeTrabalhos;
  registro: RegistroDeIAs;
  eventos: { evento: string; dados: unknown }[];
  config: Config;
  /** Uma segunda fila sobre a mesma pasta, como se o servidor tivesse sido ligado de novo. */
  religar(): Promise<FilaDeTrabalhos>;
}

const abertos: FilaDeTrabalhos[] = [];
const pastas: string[] = [];

async function montar(
  opcoes: {
    provedores?: Partial<Record<Provedor, ProvedorDeIA>>;
    msPorTrecho?: number;
    config?: (c: Config) => Config;
    receitas?: Record<string, DefinicaoDeReceita>;
    esperasDeSobrecargaMs?: number[];
  } = {},
): Promise<Ambiente> {
  const pasta = await pastaTemporaria('gc-fila-');
  pastas.push(pasta);
  const { caminhos } = await prepararPasta(pasta);
  const config = configDeTeste(opcoes.config);
  const eventos: Ambiente['eventos'] = [];
  const emitir = (evento: string, dados: unknown) => eventos.push({ evento, dados });

  const registro = new RegistroDeIAs({
    caminhos,
    config: () => Promise.resolve(config),
    emitir,
    desenvolvimento: true,
    falso: { msPorTrecho: opcoes.msPorTrecho ?? 0 },
    ...(opcoes.provedores ? { provedores: opcoes.provedores } : {}),
  });
  const criar = () => {
    const fila = new FilaDeTrabalhos({
      caminhos,
      registro,
      config: () => Promise.resolve(config),
      receitas: {
        tarefa_rapida: receitaTarefaRapida(caminhos),
        ...(opcoes.receitas as Record<'gerar_capitulo', DefinicaoDeReceita> | undefined),
      },
      emitir,
      intervaloDeGravacaoMs: 10,
      esperasDeSobrecargaMs: opcoes.esperasDeSobrecargaMs ?? [1, 1],
    });
    abertos.push(fila);
    return fila;
  };
  return {
    caminhos,
    pasta,
    fila: criar(),
    registro,
    eventos,
    config,
    religar: async () => {
      const nova = criar();
      await nova.recuperar();
      return nova;
    },
  };
}

afterEach(async () => {
  for (const fila of abertos.splice(0)) await fila.encerrar();
  for (const pasta of pastas.splice(0)) await removerPasta(pasta);
});

async function ate<T>(descricao: string, ler: () => T | undefined | false, ms = 5000): Promise<T> {
  const limite = Date.now() + ms;
  for (;;) {
    const valor = ler();
    if (valor) return valor;
    if (Date.now() > limite) throw new Error(`Passou o tempo esperando: ${descricao}`);
    await new Promise((r) => setTimeout(r, 4));
  }
}

const esperarEstado = (fila: FilaDeTrabalhos, id: string, estado: EstadoDoTrabalho, ms?: number) =>
  ate(
    `estado ${estado} (está ${fila.obter(id)?.estado})`,
    () => fila.obter(id)?.estado === estado,
    ms,
  );

const PEDIDO = { receita: 'tarefa_rapida' as const, faixa: 'rapida' as const };
const tarefaFalsa = (extra: Record<string, unknown> = {}) => ({
  ...PEDIDO,
  parametros: { tarefa: 'testar_ia', palavras: 40, ...extra },
});

/** O que já chegou do primeiro passo, direto da memória da fila (sem esperar a gravação em disco). */
function textoNaMemoria(amb: Ambiente, id: string): string {
  const textos = (amb.fila as unknown as { textos: Map<string, Map<number, string>> }).textos;
  return textos.get(id)?.get(1) ?? '';
}

/** Um `ServerResponse` de mentira que guarda o que foi escrito, para ler os eventos ao vivo. */
function conexaoDeMentira() {
  const quadros: { evento: string; dados: unknown }[] = [];
  const ouvintes: Record<string, () => void> = {};
  const resposta = {
    writeHead: () => resposta,
    write: (texto: string) => {
      const evento = /^event: (.+)$/m.exec(texto)?.[1];
      const dados = /^data: (.+)$/m.exec(texto)?.[1];
      if (evento && dados) quadros.push({ evento, dados: JSON.parse(dados) });
      return true;
    },
    end: () => undefined,
    on: (nome: string, fn: () => void) => {
      ouvintes[nome] = fn;
      return resposta;
    },
  };
  return { resposta: resposta as unknown as ServerResponse, quadros };
}

// ---------------------------------------------------------------- testes

describe('um trabalho de teste com a IA de teste', () => {
  it('mostra o texto ao vivo, termina, guarda o resultado e registra o uso', async () => {
    const amb = await montar({ msPorTrecho: 1 });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    expect(trabalho.estado).toBe('na_fila');

    const { resposta, quadros } = conexaoDeMentira();
    await amb.fila.assinar(trabalho.id, resposta);
    await esperarEstado(amb.fila, trabalho.id, 'concluido');

    const eventos = quadros.map((q) => q.evento);
    expect(eventos[0]).toBe('retrato');
    expect(eventos).toContain('passo');
    expect(eventos).toContain('pensando');
    expect(eventos.filter((e) => e === 'trecho').length).toBeGreaterThan(5);
    expect(eventos).toContain('passo-concluido');
    expect(eventos.at(-1)).toBe('fim');

    const textoAoVivo = quadros
      .filter((q) => q.evento === 'trecho')
      .map((q) => (q.dados as { texto: string }).texto)
      .join('');
    const textos = await amb.fila.textosDe(trabalho.id);
    expect(textos['1']).toBe(textoAoVivo);
    expect(textos['1']?.length).toBe(240);

    // Persistência: trabalho.json e passo-01.md
    const noDisco = Trabalho.parse(
      JSON.parse(
        await fs.readFile(join(amb.caminhos.trabalhos, trabalho.id, 'trabalho.json'), 'utf8'),
      ),
    );
    expect(noDisco.estado).toBe('concluido');
    expect(noDisco.passos[0]).toMatchObject({ estado: 'concluido', modelo: 'falso' });
    expect(noDisco.passos[0]?.palavras).toBeGreaterThan(10);
    expect(
      await fs.readFile(join(amb.caminhos.trabalhos, trabalho.id, 'passo-01.md'), 'utf8'),
    ).toBe(textos['1']);

    // Registro de uso e eventos gerais
    const uso = await lerUso(arquivoDeUso(amb.caminhos.registros));
    expect(uso).toHaveLength(1);
    expect(uso[0]).toMatchObject({ tarefa: 'testar_ia', provedor: 'falso', resultado: 'ok' });
    expect(amb.eventos.map((e) => e.evento)).toEqual(
      expect.arrayContaining(['trabalho-atualizado', 'trabalho-concluido', 'cota-atualizada']),
    );
  });

  it('um canal aberto depois do fim recebe o retrato inteiro, com o texto, e o aviso de fim', async () => {
    const amb = await montar();
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    const { resposta, quadros } = conexaoDeMentira();
    await amb.fila.assinar(trabalho.id, resposta);
    expect(quadros.map((q) => q.evento)).toEqual(['retrato', 'fim']);
    const retrato = quadros[0]?.dados as { textos: Record<string, string> };
    expect(retrato.textos['1']?.length).toBe(240);
  });

  it('o pedido do passo leva o guia e as regras ativas que estão na pasta de dados', async () => {
    const amb = await montar();
    await fs.mkdir(join(amb.caminhos.gosto), { recursive: true });
    await fs.writeFile(amb.caminhos.guia, 'GUIA-DO-LEITOR', 'utf8');
    const roteirizado = new ProvedorRoteirizado('falso', [sucesso('Estou funcionando.')]);
    const outro = await montar({ provedores: { falso: roteirizado } });
    await fs.writeFile(outro.caminhos.guia, 'GUIA-DO-LEITOR', 'utf8');
    const trabalho = await outro.fila.criar(tarefaFalsa({ pedidoPontual: 'PEDIDO-PONTUAL' }));
    await esperarEstado(outro.fila, trabalho.id, 'concluido');
    const chamada = roteirizado.chamadas[0];
    expect(chamada?.sistema).toContain('GUIA-DO-LEITOR');
    expect(chamada?.mensagem).toContain('PEDIDO-PONTUAL');
  });
});

describe('duas faixas', () => {
  it('uma tarefa rápida roda enquanto a longa está escrevendo; duas longas rodam uma de cada vez', async () => {
    const amb = await montar({ msPorTrecho: 3 });
    const longa1 = await amb.fila.criar({ ...tarefaFalsa({ palavras: 150 }), faixa: 'longa' });
    const longa2 = await amb.fila.criar({ ...tarefaFalsa({ palavras: 150 }), faixa: 'longa' });
    await esperarEstado(amb.fila, longa1.id, 'rodando');

    expect(amb.fila.obter(longa2.id)?.estado).toBe('na_fila');

    const rapida = await amb.fila.criar(tarefaFalsa({ palavras: 5 }));
    await esperarEstado(amb.fila, rapida.id, 'concluido');
    expect(amb.fila.obter(longa1.id)?.estado).toBe('rodando');

    await esperarEstado(amb.fila, longa1.id, 'concluido', 20_000);
    await esperarEstado(amb.fila, longa2.id, 'concluido', 20_000);
    expect(amb.fila.ativos()).toBe(0);
  });
});

describe('pausar, cancelar e continuar', () => {
  it('pausar termina o passo atual e para antes do próximo; continuar segue do passo seguinte', async () => {
    const amb = await montar({
      msPorTrecho: 1,
      receitas: { gerar_capitulo: receitaDeVariosPassos(3, 60) },
    });
    const trabalho = await amb.fila.criar({
      receita: 'gerar_capitulo',
      faixa: 'longa',
      parametros: {},
    });
    await ate(
      'o primeiro passo começar',
      () => amb.fila.obter(trabalho.id)?.passos[0]?.estado === 'rodando',
    );
    await amb.fila.pausar(trabalho.id);
    await esperarEstado(amb.fila, trabalho.id, 'pausado');

    const parado = amb.fila.obter(trabalho.id)!;
    expect(parado.passos.map((p) => p.estado)).toEqual(['concluido', 'pendente', 'pendente']);
    const textoDoPrimeiro = (await amb.fila.textosDe(trabalho.id))['1'];
    expect(textoDoPrimeiro?.length).toBe(360);

    await amb.fila.continuar(trabalho.id);
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    const final = await amb.fila.textosDe(trabalho.id);
    expect(final['1']).toBe(textoDoPrimeiro); // o passo pronto não foi refeito
    expect(Object.keys(final)).toEqual(['1', '2', '3']);
  });

  it('pausar na fila pausa na hora; um trabalho que já terminou não pausa', async () => {
    const amb = await montar({ msPorTrecho: 3 });
    await amb.fila.criar({ ...tarefaFalsa({ palavras: 400 }), faixa: 'longa' });
    const esperando = await amb.fila.criar({ ...tarefaFalsa(), faixa: 'longa' });
    await amb.fila.pausar(esperando.id);
    expect(amb.fila.obter(esperando.id)?.estado).toBe('pausado');

    const pronto = await amb.fila.criar(tarefaFalsa({ palavras: 3 }));
    await esperarEstado(amb.fila, pronto.id, 'concluido');
    await expect(amb.fila.pausar(pronto.id)).rejects.toBeInstanceOf(ErroDeEstado);
  });

  it('cancelar encerra o programa na hora e, por padrão, guarda o texto até ali', async () => {
    const amb = await montar({ msPorTrecho: 3 });
    const trabalho = await amb.fila.criar({ ...tarefaFalsa({ palavras: 500 }), faixa: 'longa' });
    await ate('chegar texto', () => textoNaMemoria(amb, trabalho.id).length > 30);

    const inicio = Date.now();
    await amb.fila.cancelar(trabalho.id);
    expect(Date.now() - inicio).toBeLessThan(2000);
    expect(amb.fila.obter(trabalho.id)?.estado).toBe('cancelado');
    expect(amb.fila.ativos()).toBe(0);

    const guardado = (await amb.fila.textosDe(trabalho.id))['1'] ?? '';
    expect(guardado.length).toBeGreaterThan(5);
    expect(guardado.length).toBeLessThan(3000);
    expect(
      await fs.readFile(join(amb.caminhos.trabalhos, trabalho.id, 'passo-01.md'), 'utf8'),
    ).toBe(guardado);
  });

  it('cancelar sem guardar apaga o texto parcial', async () => {
    const amb = await montar({ msPorTrecho: 3 });
    const trabalho = await amb.fila.criar({ ...tarefaFalsa({ palavras: 500 }), faixa: 'longa' });
    await ate('chegar texto', () => textoNaMemoria(amb, trabalho.id).length > 5);
    await amb.fila.cancelar(trabalho.id, false);
    expect(amb.fila.obter(trabalho.id)?.estado).toBe('cancelado');
    expect((await amb.fila.textosDe(trabalho.id))['1']).toBeUndefined();
    await expect(
      fs.stat(join(amb.caminhos.trabalhos, trabalho.id, 'passo-01.md')),
    ).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it('um capítulo cancelado e guardado pode ser continuado a partir do texto parcial', async () => {
    const amb = await montar({ msPorTrecho: 2 });
    const trabalho = await amb.fila.criar({ ...tarefaFalsa({ palavras: 200 }), faixa: 'longa' });
    await ate('chegar texto', () => textoNaMemoria(amb, trabalho.id).length > 60);
    await amb.fila.cancelar(trabalho.id);
    const parcial = (await amb.fila.textosDe(trabalho.id))['1'] ?? '';
    expect(parcial.length).toBeGreaterThan(0);

    await amb.fila.continuar(trabalho.id);
    await esperarEstado(amb.fila, trabalho.id, 'concluido', 20_000);
    const final = (await amb.fila.textosDe(trabalho.id))['1'] ?? '';
    // O começo é o que já estava escrito (até a última frase completa) e o final é maior.
    expect(final.length).toBeGreaterThan(parcial.length);
    expect(
      final.startsWith(parcial.slice(0, Math.max(0, parcial.search(/[.!?…]\s[^.!?…]*$/)) || 5)),
    ).toBe(true);
  });

  it('continuar um trabalho que não está parado dá erro', async () => {
    const amb = await montar();
    const trabalho = await amb.fila.criar(tarefaFalsa({ palavras: 3 }));
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    await expect(amb.fila.continuar(trabalho.id)).rejects.toBeInstanceOf(ErroDeEstado);
    await expect(amb.fila.continuar('naoexiste')).rejects.toMatchObject({ naoEncontrado: true });
  });
});

describe('desligar o servidor no meio (recuperação)', () => {
  it('vira "interrompido" ao ligar de novo, com o texto parcial, e Continuar termina o trabalho', async () => {
    const amb = await montar({
      msPorTrecho: 2,
      receitas: { gerar_capitulo: receitaDeVariosPassos(2, 120) },
    });
    const trabalho = await amb.fila.criar({
      receita: 'gerar_capitulo',
      faixa: 'longa',
      parametros: {},
    });
    // Espera o primeiro passo escrever e o texto chegar ao disco (a cada 10 ms neste teste).
    const caminho = join(amb.caminhos.trabalhos, trabalho.id, 'passo-01.md');
    await ate(
      'texto no disco',
      () =>
        fs
          .readFile(caminho, 'utf8')
          .then((t) => t.length > 40)
          .catch(() => false) as unknown as boolean,
    ).catch(() => undefined);
    await new Promise((r) => setTimeout(r, 80));

    // Desliga o servidor com o trabalho rodando.
    await amb.fila.encerrar();
    const noDisco = Trabalho.parse(
      JSON.parse(
        await fs.readFile(join(amb.caminhos.trabalhos, trabalho.id, 'trabalho.json'), 'utf8'),
      ),
    );
    expect(noDisco.estado).toBe('rodando'); // o disco ainda diz "rodando"
    const parcial = await fs.readFile(caminho, 'utf8');
    expect(parcial.length).toBeGreaterThan(20);

    // Liga de novo.
    const nova = await amb.religar();
    expect(nova.obter(trabalho.id)?.estado).toBe('interrompido');
    expect(nova.ativos()).toBe(0);
    expect((await nova.textosDe(trabalho.id))['1']).toBe(parcial);

    await nova.continuar(trabalho.id);
    await esperarEstado(nova, trabalho.id, 'concluido', 20_000);
    const textos = await nova.textosDe(trabalho.id);
    expect(textos['1']?.length).toBeGreaterThan(parcial.length);
    expect(textos['2']?.length).toBe(120 * 6);
  });

  it('um servidor que caiu sem avisar (nenhum encerrar) também recupera', async () => {
    const amb = await montar();
    const id = 'queda123';
    const pasta = join(amb.caminhos.trabalhos, id);
    await fs.mkdir(pasta, { recursive: true });
    const trabalho: Trabalho = {
      formato: 1,
      id,
      receita: 'tarefa_rapida',
      faixa: 'rapida',
      parametros: { tarefa: 'testar_ia', palavras: 30 },
      estado: 'rodando',
      criadoEm: '2026-12-15T10:00:00Z',
      iniciadoEm: '2026-12-15T10:00:01Z',
      passos: [{ numero: 1, rotulo: 'Pedindo à IA', tarefa: 'testar_ia', estado: 'rodando' }],
    };
    await fs.writeFile(join(pasta, 'trabalho.json'), JSON.stringify(trabalho), 'utf8');
    await fs.writeFile(
      join(pasta, 'passo-01.md'),
      'Ela abriu a porta. Depois olhou para tr',
      'utf8',
    );

    const nova = await amb.religar();
    expect(nova.obter(id)?.estado).toBe('interrompido');
    expect(nova.obter(id)?.passos[0]?.estado).toBe('pendente');
    expect((await nova.textosDe(id))['1']).toBe('Ela abriu a porta. Depois olhou para tr');
    await nova.continuar(id);
    await esperarEstado(nova, id, 'concluido');
    // Retomou da última frase completa, sem o pedaço "Depois olhou para tr".
    const final = (await nova.textosDe(id))['1'] ?? '';
    expect(final.startsWith('Ela abriu a porta.')).toBe(true);
    expect(final).not.toContain('para tr ');
  });

  it('o trabalho que esperava a vez volta para a fila; o terminado há mais de 30 dias é apagado', async () => {
    const amb = await montar();
    const escrever = async (id: string, extra: Partial<Trabalho>) => {
      const pasta = join(amb.caminhos.trabalhos, id);
      await fs.mkdir(pasta, { recursive: true });
      const t: Trabalho = {
        formato: 1,
        id,
        receita: 'tarefa_rapida',
        faixa: 'rapida',
        parametros: { tarefa: 'testar_ia', palavras: 3 },
        estado: 'na_fila',
        criadoEm: '2026-12-15T10:00:00Z',
        passos: [{ numero: 1, rotulo: 'x', tarefa: 'testar_ia', estado: 'pendente' }],
        ...extra,
      };
      await fs.writeFile(join(pasta, 'trabalho.json'), JSON.stringify(t), 'utf8');
    };
    await escrever('nafila01', {});
    await escrever('velho001', { estado: 'concluido', terminadoEm: '2020-01-01T00:00:00Z' });
    await escrever('recent01', { estado: 'concluido', terminadoEm: new Date().toISOString() });

    const nova = await amb.religar();
    await esperarEstado(nova, 'nafila01', 'concluido').catch(() => undefined);
    expect(nova.obter('velho001')).toBeUndefined();
    await expect(fs.stat(join(amb.caminhos.trabalhos, 'velho001'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect(nova.obter('recent01')?.estado).toBe('concluido');
  });

  it('arquivo de trabalho estragado é ignorado, sem derrubar o servidor', async () => {
    const amb = await montar();
    const pasta = join(amb.caminhos.trabalhos, 'estragad');
    await fs.mkdir(pasta, { recursive: true });
    await fs.writeFile(join(pasta, 'trabalho.json'), '{ isto não é json', 'utf8');
    const nova = await amb.religar();
    expect(nova.listar()).toEqual([]);
  });
});

describe('quando a cota acaba', () => {
  const NOMES_DE_TESTE = { claude: 'Claude de teste' };
  void NOMES_DE_TESTE;

  /** O Claude "de teste" que acaba a cota na primeira chamada, depois de escrever um pedaço. */
  const claudeSemCota = (renovaEm?: string) =>
    new ProvedorRoteirizado('claude', [
      falha('COTA_ESGOTADA', {
        textoParcial: 'Ela abriu a porta. Depois olhou para tr',
        ...(renovaEm ? { renovaEm } : {}),
      }),
      sucesso('Depois olhou para trás e viu a rua vazia.'),
    ]);
  const agyDeTeste = () =>
    new ProvedorRoteirizado('agy', [sucesso('Depois olhou para trás e viu a rua vazia.')]);
  const comClaude = (c: Config): Config => ({
    ...c,
    ia: { ...c.ia, porGrupo: { ...c.ia.porGrupo, leves: 'claude-haiku' } },
  });

  it('para depois de salvar o que chegou e pergunta o que fazer (guarda o parcial, mostra as saídas)', async () => {
    const claude = claudeSemCota(new Date(Date.now() + 3 * 3600_000).toISOString());
    const amb = await montar({ provedores: { claude, agy: agyDeTeste() }, config: comClaude });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'aguardando_decisao');

    const atual = amb.fila.obter(trabalho.id)!;
    expect(atual.decisao?.motivo).toBe('cota');
    expect(atual.decisao?.opcoes).toEqual(
      expect.arrayContaining([
        'trocar:agy-claude-sonnet',
        'trocar:agy-gemini-carbon',
        'esperar',
        'parar',
      ]),
    );
    expect(atual.decisao?.opcoes.some((o) => o.startsWith('trocar:claude'))).toBe(false);
    expect((await amb.fila.textosDe(trabalho.id))['1']).toBe(
      'Ela abriu a porta. Depois olhou para tr',
    );
    // A fila não fica presa à espera de uma resposta minha.
    expect(amb.fila.ativos()).toBe(0);
  });

  it('as quatro saídas funcionam: trocar de IA', async () => {
    const claude = claudeSemCota();
    const agy = agyDeTeste();
    const amb = await montar({ provedores: { claude, agy }, config: comClaude });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'aguardando_decisao');
    await amb.fila.decidir(trabalho.id, 'trocar:agy-claude-sonnet');
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(agy.chamadas).toHaveLength(1);
    // A IA nova recebe o texto já escrito (até a última frase completa) e continua daí.
    expect(agy.chamadas[0]?.mensagem).toContain('Ela abriu a porta.');
    expect(agy.chamadas[0]?.mensagem).not.toContain('olhou para tr<');
    expect((await amb.fila.textosDe(trabalho.id))['1']).toBe(
      'Ela abriu a porta. Depois olhou para trás e viu a rua vazia.',
    );
    expect(amb.fila.obter(trabalho.id)?.passos[0]?.modelo).toBe('agy-claude-sonnet');
  });

  it('as quatro saídas funcionam: esperar e continuar sozinho quando a cota renovar', async () => {
    const claude = claudeSemCota(new Date(Date.now() + 120).toISOString());
    const amb = await montar({ provedores: { claude, agy: agyDeTeste() }, config: comClaude });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'aguardando_decisao');
    await amb.fila.decidir(trabalho.id, 'esperar');
    expect(amb.fila.obter(trabalho.id)?.agendadoPara).toBeDefined();
    expect(amb.fila.obter(trabalho.id)?.estado).toBe('aguardando_decisao');
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(claude.chamadas).toHaveLength(2);
  });

  it('as quatro saídas funcionam: parar aqui guarda o texto e cancela', async () => {
    const amb = await montar({
      provedores: { claude: claudeSemCota(), agy: agyDeTeste() },
      config: comClaude,
    });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'aguardando_decisao');
    await amb.fila.decidir(trabalho.id, 'parar');
    expect(amb.fila.obter(trabalho.id)?.estado).toBe('cancelado');
    expect((await amb.fila.textosDe(trabalho.id))['1']).toBe(
      'Ela abriu a porta. Depois olhou para tr',
    );
  });

  it('opção que o trabalho não ofereceu é recusada', async () => {
    const amb = await montar({
      provedores: { claude: claudeSemCota(), agy: agyDeTeste() },
      config: comClaude,
    });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'aguardando_decisao');
    await expect(amb.fila.decidir(trabalho.id, 'trocar:claude-opus')).rejects.toBeInstanceOf(
      ErroDeEstado,
    );
    await expect(amb.fila.decidir(trabalho.id, 'inventada')).rejects.toBeInstanceOf(ErroDeEstado);
    expect(amb.fila.obter(trabalho.id)?.estado).toBe('aguardando_decisao');
  });

  it('com a troca automática configurada, troca sem perguntar e avisa', async () => {
    const claude = claudeSemCota();
    const agy = agyDeTeste();
    const amb = await montar({
      provedores: { claude, agy },
      config: (c) =>
        comClaude({
          ...c,
          ia: { ...c.ia, seCotaAcabar: { acao: 'trocar', para: 'agy-claude-sonnet' } },
        }),
    });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    const { resposta, quadros } = conexaoDeMentira();
    await amb.fila.assinar(trabalho.id, resposta);
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(agy.chamadas).toHaveLength(1);
    expect(quadros.some((q) => q.evento === 'aviso')).toBe(true);
    expect(quadros.some((q) => q.evento === 'decisao-necessaria')).toBe(false);
  });

  it('com a IA de teste: #erro:cota leva à decisão e "parar" encerra', async () => {
    const amb = await montar();
    const trabalho = await amb.fila.criar(tarefaFalsa({ pedidoPontual: '#erro:cota' }));
    await esperarEstado(amb.fila, trabalho.id, 'aguardando_decisao');
    expect(amb.fila.obter(trabalho.id)?.decisao?.opcoes).toEqual(
      expect.arrayContaining(['esperar', 'parar']),
    );
    await amb.fila.decidir(trabalho.id, 'parar');
    expect(amb.fila.obter(trabalho.id)?.estado).toBe('cancelado');
  });
});

describe('falhas e novas tentativas (04_ia.md, seção 7.1)', () => {
  const comProvedor = (provedor: ProvedorRoteirizado) =>
    montar({ provedores: { falso: provedor } });

  it('sobrecarga: tenta de novo (duas vezes) e depois dá certo', async () => {
    const provedor = new ProvedorRoteirizado('falso', [
      falha('SOBRECARGA'),
      falha('SOBRECARGA'),
      sucesso('Pronto.'),
    ]);
    const amb = await comProvedor(provedor);
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(provedor.chamadas).toHaveLength(3);
  });

  it('sobrecarga que não passa: falha com mensagem clara', async () => {
    const provedor = new ProvedorRoteirizado('falso', [falha('SOBRECARGA')]);
    const amb = await comProvedor(provedor);
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'falhou');
    expect(provedor.chamadas).toHaveLength(3);
    expect(amb.fila.obter(trabalho.id)?.erro?.codigo).toBe('SOBRECARGA');
  });

  it('resposta vazia: tenta de novo uma vez', async () => {
    const provedor = new ProvedorRoteirizado('falso', [
      falha('RESPOSTA_VAZIA'),
      sucesso('Agora sim.'),
    ]);
    const amb = await comProvedor(provedor);
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(provedor.chamadas).toHaveLength(2);

    const de2 = new ProvedorRoteirizado('falso', [falha('RESPOSTA_VAZIA')]);
    const amb2 = await comProvedor(de2);
    const t2 = await amb2.fila.criar(tarefaFalsa());
    await esperarEstado(amb2.fila, t2.id, 'falhou');
    expect(de2.chamadas).toHaveLength(2);
  });

  it('resposta cortada: guarda o parcial e continua sozinha uma vez, com a tarefa "continuar"', async () => {
    const provedor = new ProvedorRoteirizado('falso', [
      falha('RESPOSTA_CORTADA', { textoParcial: 'A casa estava quieta. Ninguém a' }),
      sucesso('Ninguém atendeu à porta.'),
    ]);
    const amb = await comProvedor(provedor);
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(provedor.chamadas).toHaveLength(2);
    expect(provedor.chamadas[1]?.mensagem).toContain('<texto_ja_escrito>');
    expect(provedor.chamadas[1]?.mensagem).toContain('A casa estava quieta.');
    expect((await amb.fila.textosDe(trabalho.id))['1']).toBe(
      'A casa estava quieta. Ninguém atendeu à porta.',
    );
  });

  it('tempo esgotado: falha guardando o parcial, e Continuar retoma', async () => {
    const provedor = new ProvedorRoteirizado('falso', [
      falha('TEMPO_ESGOTADO', { textoParcial: 'Ele esperou. Esperou mais um pou' }),
      sucesso('Esperou mais um pouco, sem pressa.'),
    ]);
    const amb = await comProvedor(provedor);
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'falhou');
    expect(amb.fila.obter(trabalho.id)?.erro?.codigo).toBe('TEMPO_ESGOTADO');
    expect((await amb.fila.textosDe(trabalho.id))['1']).toBe('Ele esperou. Esperou mais um pou');

    await amb.fila.continuar(trabalho.id);
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(amb.fila.obter(trabalho.id)?.erro).toBeUndefined();
    expect((await amb.fila.textosDe(trabalho.id))['1']).toBe(
      'Ele esperou. Esperou mais um pouco, sem pressa.',
    );
  });

  it.each(['SEM_LOGIN', 'USANDO_CHAVE_DE_API', 'PROGRAMA_NAO_ENCONTRADO', 'RECUSA'] as const)(
    '%s: falha na hora, sem tentar de novo',
    async (codigo) => {
      const provedor = new ProvedorRoteirizado('falso', [falha(codigo)]);
      const amb = await comProvedor(provedor);
      const trabalho = await amb.fila.criar(tarefaFalsa());
      await esperarEstado(amb.fila, trabalho.id, 'falhou');
      expect(provedor.chamadas).toHaveLength(1);
      expect(amb.fila.obter(trabalho.id)?.erro?.codigo).toBe(codigo);
    },
  );

  it('resposta estruturada fora do formato: tenta de novo uma vez e depois falha', async () => {
    const receita: DefinicaoDeReceita = {
      passos: () => [{ rotulo: 'Estruturado', tarefa: 'sugerir_titulos' }],
      pedido: () =>
        Promise.resolve({
          tarefa: 'sugerir_titulos' as const,
          sistema: '',
          mensagem: 'pede',
          esquema: { type: 'object' },
          prosa: false,
          validar: (valor: unknown) => {
            if (!Array.isArray((valor as { titulos?: unknown }).titulos))
              throw new Error('sem títulos');
          },
        }),
    };
    const provedor = new ProvedorRoteirizado('falso', [
      () => Promise.resolve({ ...respostaDe('{}'), estruturado: {} }),
      () => Promise.resolve({ ...respostaDe('{}'), estruturado: { titulos: ['A', 'B'] } }),
    ]);
    const amb = await montar({
      provedores: { falso: provedor },
      receitas: { gerar_capitulo: receita },
    });
    const bom = await amb.fila.criar({
      receita: 'gerar_capitulo',
      faixa: 'rapida',
      parametros: {},
    });
    await esperarEstado(amb.fila, bom.id, 'concluido');
    expect(provedor.chamadas).toHaveLength(2);
    const estruturado = await fs.readFile(
      join(amb.caminhos.trabalhos, bom.id, 'passo-01.json'),
      'utf8',
    );
    expect(JSON.parse(estruturado)).toEqual({ titulos: ['A', 'B'] });

    const sempreRuim = new ProvedorRoteirizado('falso', [
      () => Promise.resolve({ ...respostaDe('{}'), estruturado: {} }),
    ]);
    const amb2 = await montar({
      provedores: { falso: sempreRuim },
      receitas: { gerar_capitulo: receita },
    });
    const ruim = await amb2.fila.criar({
      receita: 'gerar_capitulo',
      faixa: 'rapida',
      parametros: {},
    });
    await esperarEstado(amb2.fila, ruim.id, 'falhou');
    expect(sempreRuim.chamadas).toHaveLength(2);
    expect(amb2.fila.obter(ruim.id)?.erro?.codigo).toBe('FORMATO_INVALIDO');
  });

  it('uma IA que não existe no catálogo: falha com mensagem, sem chamar ninguém', async () => {
    const provedor = new ProvedorRoteirizado('falso', [sucesso('x')]);
    const amb = await comProvedor(provedor);
    const trabalho = await amb.fila.criar(tarefaFalsa({ modelo: 'ia-que-nao-existe' }));
    await esperarEstado(amb.fila, trabalho.id, 'falhou');
    expect(provedor.chamadas).toHaveLength(0);
  });
});

describe('o que vai para a IA', () => {
  it('escolhe a IA e o esforço pelo grupo da tarefa, nas Configurações', async () => {
    const provedor = new ProvedorRoteirizado('falso', [sucesso('Ok.')]);
    const amb = await montar({
      provedores: { falso: provedor },
      config: (c) => ({ ...c, ia: { ...c.ia, esforco: { ...c.ia.esforco, leves: 'alto' } } }),
    });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(provedor.chamadas[0]).toMatchObject({ modelo: '', esforco: 'alto' });
    expect(provedor.chamadas[0]?.limites).toEqual({ totalMs: 20 * 60_000, semSaidaMs: 5 * 60_000 });
  });

  it('esforço "padrão" não manda esforço nenhum', async () => {
    const provedor = new ProvedorRoteirizado('falso', [sucesso('Ok.')]);
    const amb = await montar({
      provedores: { falso: provedor },
      config: (c) => ({ ...c, ia: { ...c.ia, esforco: { ...c.ia.esforco, leves: 'padrao' } } }),
    });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect(provedor.chamadas[0]?.esforco).toBeUndefined();
  });

  it('o texto da IA passa pelo pós-processamento antes de ser guardado', async () => {
    const provedor = new ProvedorRoteirizado('falso', [
      sucesso('Aqui está a cena:\n\n- Oi.\n\n***\n\n- Tchau.\n\nEspero que goste!'),
    ]);
    const amb = await montar({ provedores: { falso: provedor } });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    expect((await amb.fila.textosDe(trabalho.id))['1']).toBe('— Oi.\n\n* * *\n\n— Tchau.');
  });

  it('no modo de depuração, guarda o pedido montado para conferência', async () => {
    const provedor = new ProvedorRoteirizado('falso', [sucesso('Ok.')]);
    const amb = await montar({
      provedores: { falso: provedor },
      config: (c) => ({ ...c, avancado: { depuracao: true } }),
    });
    const trabalho = await amb.fila.criar(tarefaFalsa());
    await esperarEstado(amb.fila, trabalho.id, 'concluido');
    const salvo = await fs.readFile(
      join(amb.caminhos.registros, 'pedidos', `${trabalho.id}-passo-01.txt`),
      'utf8',
    );
    expect(salvo).toContain('=== SISTEMA ===');
    expect(salvo).toContain('=== MENSAGEM ===');
  });
});
