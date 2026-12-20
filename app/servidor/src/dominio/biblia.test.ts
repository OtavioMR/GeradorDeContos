import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IDS_SECOES_DO_CONTO } from '@gc/compartilhado';
import { afterEach, describe, expect, it } from 'vitest';
import { prepararPasta } from '../armazem/pasta.ts';
import { criarHistoria, lerHistoria, pastaDaHistoria } from './historias.ts';
import {
  ErroDeBiblia,
  adicionarItemDaBiblia,
  aplicarSecaoRefeita,
  aprovarBiblia,
  editarItemDaBiblia,
  gravarBibliaCompleta,
  gravarResumoDaBiblia,
  lerBiblia,
  lerBibliaAprovada,
  listarVersoesDaBiblia,
  removerItemDaBiblia,
  restaurarVersaoDaBiblia,
  salvarNovaBibliaDaIA,
} from './biblia.ts';

const pastas: string[] = [];

async function criarCaminhos() {
  const dir = await fs.mkdtemp(join(tmpdir(), 'gc-biblia-'));
  pastas.push(dir);
  const { caminhos } = await prepararPasta(dir);
  return caminhos;
}

afterEach(async () => {
  await Promise.all(pastas.splice(0).map((p) => fs.rm(p, { recursive: true, force: true })));
});

describe('domínio da bíblia', () => {
  it('salva nova bíblia, gera biblia.md legível e preserva itens travados ao refazer seção', async () => {
    const caminhos = await criarCaminhos();
    const historia = await criarHistoria(caminhos, { titulo: 'Chuva de terça' });

    const criada = await salvarNovaBibliaDaIA(
      caminhos,
      historia.id,
      {
        identidade: [{ texto: 'Romance melancólico', origem: 'eu' }],
        premissa: [{ texto: 'Dois vizinhos que se evitam.', origem: 'eu' }],
        personagens: [
          { texto: 'Clara: reservada e teimosa.', origem: 'ia' },
          { texto: 'Lucca: orgulhoso e gentil.', origem: 'ia' },
        ],
        dinamica: [{ texto: 'Slow burn com tensão contida.', origem: 'ia' }],
        estilo: [{ texto: 'Terceira pessoa próxima.', origem: 'eu' }],
      },
      IDS_SECOES_DO_CONTO,
    );

    expect(criada.versao).toBe(1);
    const clara = criada.secoes.find((s) => s.id === 'personagens')!.itens[0]!;
    const lucca = criada.secoes.find((s) => s.id === 'personagens')!.itens[1]!;

    // Travar Clara e tentar remover (deve recusar)
    const travada = await editarItemDaBiblia(caminhos, historia.id, clara.id, { travado: true });
    expect(travada.versao).toBe(1); // Travar não cria versão nova (D72)
    await expect(removerItemDaBiblia(caminhos, historia.id, clara.id)).rejects.toThrow(
      ErroDeBiblia,
    );

    // Refazer seção personagens: Clara travada fica intacta, Lucca é substituído
    const refeita = await aplicarSecaoRefeita(caminhos, historia.id, 'personagens', [
      { texto: 'Lucca novo: mais sarcástico.', origem: 'ia' },
    ]);
    expect(refeita.versao).toBe(2);
    const itensNovos = refeita.secoes.find((s) => s.id === 'personagens')!.itens;
    expect(itensNovos).toHaveLength(2);
    expect(itensNovos[0]).toEqual({ ...clara, travado: true });
    expect(itensNovos[1]?.texto).toBe('Lucca novo: mais sarcástico.');
    expect(itensNovos[1]?.id).not.toBe(lucca.id);

    // Conferir biblia.md fora do app
    const pasta = await pastaDaHistoria(caminhos, historia.id);
    const md = await fs.readFile(join(pasta!, 'biblia.md'), 'utf8');
    expect(md).toContain('# Bíblia — Chuva de terça');
    expect(md).toContain('## Personagens');
    expect(md).toContain('Clara: reservada e teimosa.');
    expect(md).toContain('Travado');
    expect(md).toContain('Lucca novo: mais sarcástico.');
  });

  it('aprova, mantém versão aprovada intacta após edição manual e suporta conflito e restauração', async () => {
    const caminhos = await criarCaminhos();
    const historia = await criarHistoria(caminhos, { titulo: 'Noite curta' });
    const inicial = await salvarNovaBibliaDaIA(
      caminhos,
      historia.id,
      {
        identidade: [{ texto: 'Drama', origem: 'eu' }],
        premissa: [{ texto: 'Uma despedida no aeroporto.', origem: 'eu' }],
        personagens: [{ texto: 'Ana', origem: 'eu' }],
        dinamica: [{ texto: 'Tensa', origem: 'ia' }],
        estilo: [{ texto: 'Passado', origem: 'eu' }],
      },
      IDS_SECOES_DO_CONTO,
    );

    const aprovada = await aprovarBiblia(caminhos, historia.id);
    expect(aprovada.aprovadaEm).toBeDefined();
    await gravarResumoDaBiblia(caminhos, historia.id, aprovada.versao, 'Resumo curto aprovado');

    const historiaAtual = await lerHistoria(caminhos, historia.id);
    expect(historiaAtual.situacao).toBe('biblia_pronta');
    expect(historiaAtual.biblia).toEqual({
      existe: true,
      aprovada: true,
      versaoAprovada: 1,
    });

    // Travar na versão aprovada não incrementa versão nem invalida aprovação
    const itemId = aprovada.secoes[0]!.itens[0]!.id;
    const soTrava = await editarItemDaBiblia(caminhos, historia.id, itemId, { travado: true });
    expect(soTrava.versao).toBe(1);
    expect(soTrava.aprovadaEm).toBeDefined();

    // Editar texto depois de aprovar cria nova versão (2) e preserva versão aprovada (1)
    const editada = await editarItemDaBiblia(caminhos, historia.id, itemId, {
      texto: 'Drama psicológico',
      origem: 'eu',
      versaoEsperada: 1,
    });
    expect(editada.versao).toBe(2);
    expect(editada.aprovadaEm).toBeUndefined();

    // Segunda edição na mesma sessão não incrementa de novo
    const editada2 = await editarItemDaBiblia(caminhos, historia.id, itemId, {
      texto: 'Drama psicológico intenso',
    });
    expect(editada2.versao).toBe(2);

    // Conflito quando versaoEsperada está velha
    await expect(gravarBibliaCompleta(caminhos, historia.id, editada2, 1)).rejects.toThrow(
      ErroDeBiblia,
    );

    // A leitura da versão aprovada continua devolvendo a versão 1!
    const paraEscrita = await lerBibliaAprovada(caminhos, historiaAtual);
    expect(paraEscrita?.versao).toBe(1);
    expect(paraEscrita?.secoes[0]!.itens[0]!.texto).toBe('Drama');
    expect(paraEscrita?.resumoParaPedidos).toBe('Resumo curto aprovado');

    // Adicionar item e restaurar versão 1 (cria versão 3)
    const { biblia: comNovo } = await adicionarItemDaBiblia(
      caminhos,
      historia.id,
      'identidade',
      'Clima de outono',
    );
    expect(comNovo.secoes[0]!.itens).toHaveLength(2);

    const restaurada = await restaurarVersaoDaBiblia(caminhos, historia.id, inicial.versao);
    expect(restaurada.versao).toBe(3);
    expect(restaurada.motivo).toBe('restaurada');
    expect(restaurada.secoes[0]!.itens[0]!.texto).toBe('Drama');

    const versoes = await listarVersoesDaBiblia(caminhos, historia.id);
    expect(versoes.map((v) => v.versao)).toEqual([3, 2, 1]);
    expect((await lerBiblia(caminhos, historia.id))?.versao).toBe(3);
  });
});
