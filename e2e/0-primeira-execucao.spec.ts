import { expect, test } from '@playwright/test';

/** Roda antes dos outros: a pasta de dados ainda é nova. */
test('primeira execução: boas-vindas e o primeiro conto', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Começar sem guia' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Entendi' }).click();
  await page.getByRole('button', { name: 'Começar meu primeiro conto' }).click();
  await expect(page).toHaveURL(/\/nova\/conto$/);
});
