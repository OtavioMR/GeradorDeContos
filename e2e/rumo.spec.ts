import { expect, test } from '@playwright/test';
import { apiDoApp, foto, prepararApp } from './ajudas.ts';

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('mudanças de rumo: conto vira série e o total de capítulos muda', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);
  const conto = await api.criar<{ id: string }>('/api/historias', { titulo: 'A varanda' });
  await api.enviar('post', `/api/historias/${conto.id}/capitulos/1/escrever`, {
    modelo: 'falso',
    tamanho: { tipo: 'curto' },
  });

  // Conto escrito vira série de 10 capítulos
  await page.goto(`/historia/${conto.id}`);
  await page.getByRole('button', { name: 'Transformar em série' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Continuar como série' });
  await dialogo.getByRole('textbox', { name: /Total de capítulos/ }).fill('10');
  await foto(page, 'virar-serie');
  await dialogo.getByRole('button', { name: 'Transformar em série' }).click();
  await expect(page.getByText(/Série de 10 capítulos/)).toBeVisible({ timeout: 20_000 });

  // De 10 para 12: o capítulo 1, já escrito, fica como está
  await page.goto(`/historia/${conto.id}/mapa`);
  await expect(page.getByText('Versão 1, 10 capítulos.')).toBeVisible();
  await page.getByRole('button', { name: 'Mudar o número de capítulos' }).click();
  const total = page.getByRole('dialog', { name: 'Mudar o número de capítulos' });
  await total.getByRole('textbox', { name: 'Total de capítulos' }).fill('12');
  await expect(total.getByText('Ficam como estão: 1')).toBeVisible();
  await expect(total.getByText('Serão replanejados: 2 a 10')).toBeVisible();
  await expect(total.getByText('Novos: 11 e 12')).toBeVisible();
  await foto(page, 'mudar-total');
  await total.getByRole('button', { name: 'Mudar e replanejar' }).click();

  await expect(page.getByText('A série passou de 10 para 12 capítulos.')).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText('Versão 2, 12 capítulos.')).toBeVisible();
  await foto(page, 'total-mudado');

  // Desfazer volta aos 10
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Versão 3, 10 capítulos.')).toBeVisible();
});
