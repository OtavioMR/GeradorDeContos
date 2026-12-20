import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { prepararPasta } from '../armazem/pasta.ts';
import { pastaTemporaria, removerPasta } from '../testes/ajudas.ts';
import {
  ErroHistoriaNaoEncontrada,
  criarHistoria,
  lerHistoria,
  listarHistorias,
  mudarEscolhas,
  mudarHistoria,
  pastaDaHistoria,
  simplificarTitulo,
} from './historias.ts';

let pasta: string | undefined;
afterEach(async () => {
  if (pasta) await removerPasta(pasta);
  pasta = undefined;
});

async function preparar() {
  pasta = await pastaTemporaria();
  return (await prepararPasta(pasta)).caminhos;
}

describe('simplificarTitulo', () => {
  it('tira acentos e pontuação', () => {
    expect(simplificarTitulo('O Lado Esquerdo!')).toBe('o-lado-esquerdo');
    expect(simplificarTitulo('Coração   de  Ônix')).toBe('coracao-de-onix');
  });
  it('usa um nome padrão quando não sobra nada', () => {
    expect(simplificarTitulo('')).toBe('conto-novo');
    expect(simplificarTitulo('???')).toBe('conto-novo');
    expect(simplificarTitulo('', 'serie')).toBe('serie-nova');
  });
  it('corta títulos muito longos sem deixar hífen no fim', () => {
    const simples = simplificarTitulo('a '.repeat(60));
    expect(simples.length).toBeLessThanOrEqual(40);
    expect(simples.endsWith('-')).toBe(false);
  });
});

describe('histórias', () => {
  it('cria um conto em planejamento, no passo da premissa, e acha pela pasta "nome--id"', async () => {
    const caminhos = await preparar();
    const historia = await criarHistoria(caminhos, { titulo: 'Chuva de Março' });
    expect(historia).toMatchObject({
      tipo: 'conto',
      situacao: 'planejando',
      titulo: 'Chuva de Março',
      tamanho: { tipo: 'normal' },
      rascunhoDoPassoAPasso: { passo: 'premissa' },
    });
    const achada = await pastaDaHistoria(caminhos, historia.id);
    expect(achada).toBe(join(caminhos.historias, `chuva-de-marco--${historia.id}`));
    expect(await lerHistoria(caminhos, historia.id)).toEqual(historia);
  });

  it('não acha uma história que não existe nem um id malformado', async () => {
    const caminhos = await preparar();
    await expect(lerHistoria(caminhos, 'zzzzzzzz')).rejects.toBeInstanceOf(
      ErroHistoriaNaoEncontrada,
    );
    expect(await pastaDaHistoria(caminhos, '../../x')).toBeUndefined();
    await expect(mudarHistoria(caminhos, 'zzzzzzzz', { titulo: 'x' })).rejects.toBeInstanceOf(
      ErroHistoriaNaoEncontrada,
    );
  });

  it('mudar guarda só o que veio e atualiza a data de alteração', async () => {
    const caminhos = await preparar();
    const criada = await criarHistoria(caminhos);
    const mudada = await mudarHistoria(caminhos, criada.id, {
      premissa: { valor: 'Dois colegas e um trabalho em dupla.', origem: 'eu' },
      tamanho: { tipo: 'gigante' },
    });
    expect(mudada.premissa.valor).toBe('Dois colegas e um trabalho em dupla.');
    expect(mudada.tamanho).toEqual({ tipo: 'gigante' });
    expect(mudada.titulo).toBe('');
    expect(mudada.alteradaEm >= criada.alteradaEm).toBe(true);
    expect((await lerHistoria(caminhos, criada.id)).tamanho).toEqual({ tipo: 'gigante' });
  });

  it('rascunho: muda de passo e deixa de existir com null', async () => {
    const caminhos = await preparar();
    const { id } = await criarHistoria(caminhos);
    const noPasso = await mudarHistoria(caminhos, id, {
      rascunhoDoPassoAPasso: { passo: 'conceito', iaCriaPersonagens: true, ritmo: 'rapido' },
    });
    expect(noPasso.rascunhoDoPassoAPasso).toEqual({
      passo: 'conceito',
      iaCriaPersonagens: true,
      ritmo: 'rapido',
    });
    const pronta = await mudarHistoria(caminhos, id, { rascunhoDoPassoAPasso: null });
    expect(pronta.rascunhoDoPassoAPasso).toBeUndefined();
  });

  it('um historia.json antigo com passo "escolhas" ou "personagens" é lido como "conceito"/"elenco"', async () => {
    const caminhos = await preparar();
    const { id } = await criarHistoria(caminhos);
    const pastaDela = (await pastaDaHistoria(caminhos, id))!;
    const arquivo = join(pastaDela, 'historia.json');
    const bruto = JSON.parse(await fs.readFile(arquivo, 'utf8')) as Record<string, unknown>;
    for (const [antigo, novo] of [
      ['escolhas', 'conceito'],
      ['personagens', 'elenco'],
    ] as const) {
      bruto.rascunhoDoPassoAPasso = { passo: antigo };
      await fs.writeFile(arquivo, JSON.stringify(bruto), 'utf8');
      expect((await lerHistoria(caminhos, id)).rascunhoDoPassoAPasso).toEqual({ passo: novo });
    }
  });

  it('escolhas mesclam por campo e null devolve o campo ao começo', async () => {
    const caminhos = await preparar();
    const { id } = await criarHistoria(caminhos);
    await mudarEscolhas(caminhos, id, {
      atmosfera: { valor: 'Melancólica', origem: 'eu' },
      final: { origem: 'aberto' },
    });
    const depois = await mudarEscolhas(caminhos, id, {
      ciume: { livre: true, origem: 'ia' },
      atmosfera: null,
    });
    expect(Object.keys(depois.escolhas).sort()).toEqual(['ciume', 'final']);
    expect(depois.escolhas.ciume).toEqual({ livre: true, origem: 'ia' });
  });

  it('duas mudanças ao mesmo tempo não se perdem', async () => {
    const caminhos = await preparar();
    const { id } = await criarHistoria(caminhos);
    await Promise.all([
      mudarEscolhas(caminhos, id, { atmosfera: { valor: 'Tensa', origem: 'eu' } }),
      mudarEscolhas(caminhos, id, { ciume: { valor: 'Contido', origem: 'eu' } }),
      mudarHistoria(caminhos, id, { titulo: 'Os dois' }),
    ]);
    const lida = await lerHistoria(caminhos, id);
    expect(Object.keys(lida.escolhas).sort()).toEqual(['atmosfera', 'ciume']);
    expect(lida.titulo).toBe('Os dois');
  });

  it('lista da mais recente para a mais antiga e avisa de uma pasta estragada', async () => {
    const caminhos = await preparar();
    const primeira = await criarHistoria(caminhos, { titulo: 'Primeira' });
    const segunda = await criarHistoria(caminhos, { titulo: 'Segunda' });
    await mudarHistoria(caminhos, primeira.id, { titulo: 'Primeira, mexida' });
    const estragada = join(caminhos.historias, 'quebrada--abcd1234');
    await fs.mkdir(estragada);
    await fs.writeFile(join(estragada, 'historia.json'), '{ não é json');
    const avisos: string[] = [];
    const lista = await listarHistorias(caminhos, (mensagem) => avisos.push(mensagem));
    expect(lista.map((historia) => historia.id)).toEqual([primeira.id, segunda.id]);
    expect(avisos).toEqual(['história ilegível']);
  });

  it('cria uma série e limpa exceções de tamanho acima do total de capítulos ao reduzir', async () => {
    const caminhos = await preparar();
    const serie = await criarHistoria(caminhos, {
      tipo: 'serie',
      titulo: 'Inverno em Recife',
      capitulosPlanejados: 10,
    });
    expect(serie.tipo).toBe('serie');
    expect(serie.serie).toEqual({ capitulosPlanejados: 10 });
    expect(await pastaDaHistoria(caminhos, serie.id)).toBe(
      join(caminhos.historias, `inverno-em-recife--${serie.id}`),
    );

    const comExcecoes = await mudarHistoria(caminhos, serie.id, {
      serie: {
        capitulosPlanejados: 10,
        tamanhoPorCapitulo: {
          '5': { tipo: 'gigante' },
          '9': { tipo: 'curto' },
        },
      },
    });
    expect(comExcecoes.serie?.tamanhoPorCapitulo).toEqual({
      '5': { tipo: 'gigante' },
      '9': { tipo: 'curto' },
    });

    const reduzida = await mudarHistoria(caminhos, serie.id, {
      serie: {
        capitulosPlanejados: 6,
        tamanhoPorCapitulo: comExcecoes.serie?.tamanhoPorCapitulo,
      },
    });
    expect(reduzida.serie).toEqual({
      capitulosPlanejados: 6,
      tamanhoPorCapitulo: { '5': { tipo: 'gigante' } },
    });
  });
});
