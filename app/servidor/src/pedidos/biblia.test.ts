import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IDS_SECOES_DO_CONTO } from '@gc/compartilhado';
import { afterEach, describe, expect, it } from 'vitest';
import { prepararPasta } from '../armazem/pasta.ts';
import {
  aprovarBiblia,
  editarItemDaBiblia,
  gravarResumoDaBiblia,
  salvarNovaBibliaDaIA,
} from '../dominio/biblia.ts';
import { criarHistoria, lerHistoria } from '../dominio/historias.ts';
import { camadaDaBiblia, formatarBibliaParaPedido } from './biblia.ts';
import { montarPedido } from './montador.ts';

const pastas: string[] = [];

async function criarCaminhos() {
  const dir = await fs.mkdtemp(join(tmpdir(), 'gc-biblia-pedido-'));
  pastas.push(dir);
  const { caminhos } = await prepararPasta(dir);
  return caminhos;
}

afterEach(async () => {
  await Promise.all(pastas.splice(0).map((p) => fs.rm(p, { recursive: true, force: true })));
});

describe('camada da bíblia nos pedidos', () => {
  it('não entra antes da aprovação e usa sempre a versão aprovada depois de editar', async () => {
    const caminhos = await criarCaminhos();
    const h0 = await criarHistoria(caminhos, { titulo: 'Café frio' });

    const biblia = await salvarNovaBibliaDaIA(
      caminhos,
      h0.id,
      {
        identidade: [{ texto: 'Versão original aprovada', origem: 'eu' }],
        premissa: [{ texto: 'Um encontro casual.', origem: 'eu' }],
        personagens: [{ texto: 'Beatriz e Mateus.', origem: 'eu' }],
        dinamica: [{ texto: 'Tensão contida.', origem: 'ia' }],
        estilo: [{ texto: 'Primeira pessoa.', origem: 'eu' }],
      },
      IDS_SECOES_DO_CONTO,
    );

    // Ainda não aprovada: não entra no pedido
    expect(await camadaDaBiblia(caminhos, await lerHistoria(caminhos, h0.id))).toBeUndefined();

    await aprovarBiblia(caminhos, h0.id);
    await editarItemDaBiblia(caminhos, h0.id, biblia.secoes[0]!.itens[0]!.id, {
      texto: 'Versão editada NÃO aprovada',
    });

    const historia = await lerHistoria(caminhos, h0.id);
    const camada = await camadaDaBiblia(caminhos, historia);
    expect(camada).toContain('Versão original aprovada');
    expect(camada).not.toContain('Versão editada NÃO aprovada');

    const pedido = await montarPedido({
      tarefa: 'escrever_cena',
      guia: 'Guia de teste',
      regras: [],
      historia: 'Premissa',
      biblia: camada,
      dados: { cena: 1, total: 3, palavras: 1000, objetivo: 'Abrir o conto' },
    });
    expect(pedido.mensagem).toContain('<biblia>');
    expect(pedido.mensagem).toContain('Versão original aprovada');
  });

  it('omite itens ocultos e usa o resumo condensado quando passa de 8 mil tokens', async () => {
    const caminhos = await criarCaminhos();
    const h0 = await criarHistoria(caminhos, { titulo: 'Grande demais' });
    const textoEnorme = 'A'.repeat(34_000);
    const biblia = await salvarNovaBibliaDaIA(
      caminhos,
      h0.id,
      {
        identidade: [{ texto: textoEnorme, origem: 'ia' }],
        premissa: [{ texto: 'Pequena', origem: 'eu' }],
        personagens: [{ texto: 'P', origem: 'eu' }],
        dinamica: [{ texto: 'D', origem: 'eu' }],
        estilo: [{ texto: 'E', origem: 'eu' }],
      },
      IDS_SECOES_DO_CONTO,
    );

    const comOculto = formatarBibliaParaPedido({
      ...biblia,
      secoes: [
        {
          id: 'identidade',
          titulo: 'Título e identidade',
          itens: [
            { id: 'aaaa1111', texto: 'Visível', origem: 'eu', travado: false },
            { id: 'bbbb2222', texto: 'Segredo oculto', origem: 'ia', travado: false, oculto: true },
          ],
        },
      ],
    });
    expect(comOculto).toContain('Visível');
    expect(comOculto).not.toContain('Segredo oculto');

    const aprovada = await aprovarBiblia(caminhos, h0.id);
    await gravarResumoDaBiblia(caminhos, h0.id, aprovada.versao, 'Resumo enxuto da bíblia');

    const historia = await lerHistoria(caminhos, h0.id);
    const camada = await camadaDaBiblia(caminhos, historia);
    expect(camada).toBe('Resumo enxuto da bíblia');
  });
});
