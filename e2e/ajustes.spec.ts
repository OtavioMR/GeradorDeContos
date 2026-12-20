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

  // Comparar: a versão 1 contra a atual, lado a lado.
  await page.getByRole('button', { name: 'Comparar com a atual' }).last().click();
  const comparacao = page.getByRole('region', { name: 'Comparar versões' });
  await expect(comparacao.getByRole('combobox', { name: 'À esquerda' })).toHaveValue('1');
  await expect(comparacao.getByRole('combobox', { name: 'À direita' })).toHaveValue('4');
  await expect(comparacao.locator('ins').first()).toContainText('acrescentado: ');
  await expect(comparacao.getByRole('status')).toContainText('mudou');
  await foto('comparando');
  await page.setViewportSize({ width: 700, height: 800 });
  await foto('comparando-estreita');
  await page.setViewportSize({ width: 1280, height: 720 });

  // Os dois lados iguais: nada marcado. A escolha fica no endereço e sobrevive a recarregar.
  await comparacao.getByRole('combobox', { name: 'À esquerda' }).selectOption('4');
  await expect(comparacao.getByText('As duas versões têm o mesmo texto.')).toBeVisible();
  await comparacao.getByRole('combobox', { name: 'À esquerda' }).selectOption('2');
  await page.reload();
  await expect(comparacao.getByRole('combobox', { name: 'À esquerda' })).toHaveValue('2');

  // Ficar com uma delas cria uma versão nova com aquele texto.
  await comparacao.getByRole('button', { name: 'Usar a versão 2' }).click();
  await expect(page.getByRole('article')).toContainText('Escrito por mim.');
  await page.getByRole('link', { name: 'Versões' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(5);

  await page.goto(`/historia/${historia.id}/capitulo/1`);
  await page.getByRole('button', { name: 'Exportar' }).click();
  const baixado = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Texto simples (.txt)' }).click();
  expect((await baixado).suggestedFilename()).toMatch(/\.txt$/);
});
