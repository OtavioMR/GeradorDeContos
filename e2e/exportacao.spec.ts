import { promises as fs } from 'node:fs';
import { expect, test } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

/** Fotos das telas, só quando peço (GC_FOTOS=pasta). */
const FOTOS = process.env.GC_FOTOS;

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('exportar para Word, PDF e e-book pelo diálogo, com a IA de teste', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);
  await api.enviar('post', '/api/historias', { titulo: 'Exportar tudo' });
  const lista = await api.get<{ id: string; titulo: string }[]>('/api/historias');
  const historia = lista.find((h) => h.titulo === 'Exportar tudo')!;
  await api.enviar('post', `/api/historias/${historia.id}/capitulos/1/escrever`, {
    modelo: 'falso',
    tamanho: { tipo: 'curto' },
  });

  const foto = async (nome: string) => {
    if (!FOTOS) return;
    for (const tema of ['escuro', 'claro']) {
      await page.evaluate((t) => (document.documentElement.dataset.tema = t), tema);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${FOTOS}/${nome}-${tema}.png`, fullPage: false });
    }
  };

  await page.goto(`/historia/${historia.id}/capitulo/1`);
  await page.getByRole('button', { name: 'Exportar' }).click();
  await page.getByRole('button', { name: 'Word, PDF, e-book…' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Exportar' });
  await expect(dialogo).toBeVisible();
  await foto('exportar');

  for (const [formato, extensao, inicio] of [
    ['Word (.docx)', 'docx', 'PK'],
    ['PDF', 'pdf', '%PDF'],
    ['E-book (.epub)', 'epub', 'PK'],
  ] as const) {
    await dialogo.getByRole('button', { name: formato }).click();
    const baixado = page.waitForEvent('download');
    await dialogo.getByRole('button', { name: 'Exportar', exact: true }).click();
    const arquivo = await baixado;
    expect(arquivo.suggestedFilename()).toBe(`Exportar tudo.${extensao}`);
    const caminho = await arquivo.path();
    const conteudo = await fs.readFile(caminho);
    expect(conteudo.subarray(0, inicio.length).toString('latin1')).toBe(inicio);
    expect(conteudo.length).toBeGreaterThan(2000);
    await expect(dialogo).toBeHidden();
    // O diálogo fecha ao terminar e o aviso diz onde está o arquivo.
    await expect(page.getByText(`Arquivo gerado: Exportar tudo.${extensao}`)).toBeVisible();
    if (extensao !== 'epub') {
      await page.getByRole('button', { name: 'Word, PDF, e-book…' }).click();
    }
  }

  // Também pelo menu da história.
  await page.goto('/');
  await page.getByRole('button', { name: /Mais ações: Exportar tudo/ }).click();
  await page.getByRole('menuitem', { name: 'Exportar…' }).click();
  await expect(page.getByRole('dialog', { name: 'Exportar' })).toBeVisible();
});
