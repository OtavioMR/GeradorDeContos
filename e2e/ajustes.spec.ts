import { expect, test } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

/** Fotos das telas, só quando peço (GC_FOTOS=pasta). */
const FOTOS = process.env.GC_FOTOS;

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('ajustes, edição à mão e versões de um capítulo', async ({ page, request }) => {
  const api = apiDoApp(request);
  await api.enviar('post', '/api/historias', { titulo: 'O farol' });
  const lista = await api.get<{ id: string; titulo: string }[]>('/api/historias');
  const historia = lista.find((h) => h.titulo === 'O farol')!;
  const base = `/api/historias/${historia.id}/capitulos/1`;
  await api.enviar('post', `${base}/escrever`, { modelo: 'falso', tamanho: { tipo: 'curto' } });

  const foto = async (nome: string) => {
    if (!FOTOS) return;
    for (const tema of ['escuro', 'claro']) {
      await page.evaluate((t) => (document.documentElement.dataset.tema = t), tema);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${FOTOS}/${nome}-${tema}.png`, fullPage: false });
    }
  };

  await page.goto(`/historia/${historia.id}/capitulo/1`);
  await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();
  await foto('lendo');

  await page.getByRole('button', { name: 'Aparência da leitura' }).click();
  await foto('aparencia');
  await page.getByRole('button', { name: 'Aparência da leitura' }).click();

  // Editar à mão: salvo sozinho, e sobrevive a recarregar.
  await page.keyboard.press('e');
  const editor = page.getByRole('textbox', { name: 'Texto do capítulo' });
  await editor.click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.type('Escrito por mim. ');
  await foto('editando');
  await page.getByRole('button', { name: 'Concluir' }).click();
  await page.reload();
  await expect(page.getByRole('article')).toContainText('Escrito por mim.');

  // Ajuste rápido e Desfazer
  await page.getByRole('button', { name: 'Mais curto' }).click();
  await expect(page.getByText('Versão 3 criada.')).toBeVisible();
  await foto('versao-criada');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByRole('article')).toContainText('Escrito por mim.');

  await page.getByRole('link', { name: 'Versões' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(4);
  await page.getByRole('button', { name: 'Ler' }).first().click();
  await expect(page.getByRole('article')).toBeVisible();
  await foto('versoes');

  await page.goto(`/historia/${historia.id}/capitulo/1`);
  await page.getByRole('button', { name: 'Exportar' }).click();
  const baixado = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Texto simples (.txt)' }).click();
  expect((await baixado).suggestedFilename()).toMatch(/\.txt$/);
});
