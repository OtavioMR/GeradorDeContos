import { expect, test } from '@playwright/test';
import { apiDoApp, foto, prepararApp } from './ajudas.ts';

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('renomear, lixeira com Desfazer, restaurar pelas Configurações e busca', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);
  await api.enviar('post', '/api/historias', { titulo: 'A estante' });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Minhas histórias' })).toBeVisible();
  await foto(page, 'biblioteca');
  const menu = (titulo: string) => page.getByRole('button', { name: `Mais ações: ${titulo}` });

  await menu('A estante').click();
  await page.getByRole('menuitem', { name: 'Renomear' }).click();
  await page.getByRole('textbox', { name: 'Título' }).fill('A prateleira');
  await page.getByRole('button', { name: 'Salvar o título' }).click();

  await menu('A prateleira').click();
  await foto(page, 'menu');
  await page.getByRole('menuitem', { name: 'Mover para a lixeira' }).click();
  await expect(menu('A prateleira')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(menu('A prateleira')).toBeVisible();

  await menu('A prateleira').click();
  await page.getByRole('menuitem', { name: 'Mover para a lixeira' }).click();
  await expect(menu('A prateleira')).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await page
    .getByRole('combobox', { name: 'Procurar histórias, personagens e ações' })
    .fill('lixeira');
  await foto(page, 'busca');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Esvaziar a lixeira' })).toBeVisible();
  await foto(page, 'dados');
  await page.getByRole('button', { name: /^Restaurar.*A prateleira/ }).click();
  await page.getByRole('button', { name: 'Fazer cópia agora' }).click();
  await expect(page.getByText(/^\d{4}-\d{2}-\d{2}\.zip$/)).toBeVisible();

  await page.getByRole('link', { name: 'Biblioteca' }).click();
  await expect(menu('A prateleira')).toBeVisible();

  // A visão geral de um conto escrito e a estante cheia, também numa janela estreita.
  await page.getByRole('link', { name: 'Abrir: O farol' }).first().click();
  await expect(page.getByRole('link', { name: 'Continuar lendo' })).toBeVisible();
  await foto(page, 'visao-geral');
  await page.getByRole('link', { name: 'Continuar lendo' }).click();
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(1200);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Continuar de onde parei' })).toBeVisible();
  await foto(page, 'biblioteca-cheia');
  await page.setViewportSize({ width: 640, height: 720 });
  await foto(page, 'biblioteca-estreita');
  await page.goto('/configuracoes/sobre');
  await foto(page, 'sobre-estreita');
});
