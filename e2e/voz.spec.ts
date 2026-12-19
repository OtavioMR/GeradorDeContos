import { expect, test } from '@playwright/test';
import { apiDoApp, foto, prepararApp } from './ajudas.ts';

interface Pessoa {
  resumo?: string;
  exemplosDeFala?: { id: string; situacao: string; texto: string }[];
}

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('testar a voz, guardar uma fala como exemplo e resumir o personagem', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);

  await page.goto('/personagens');
  await page.getByRole('button', { name: 'Novo personagem' }).first().click();
  await page.getByRole('radio', { name: /^Eu preencho/ }).check();
  await page.getByRole('button', { name: 'Criar personagem' }).click();
  await expect(page).toHaveURL(/\/personagens\/[a-z0-9]{8}$/);
  const id = /\/personagens\/([a-z0-9]{8})$/.exec(page.url())?.[1] ?? '';
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Helena Prado');
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();

  // Testar a voz: três falas, uma em cada situação
  await page.getByRole('button', { name: 'Testar a voz' }).click();
  const painel = page.getByRole('region', { name: 'Testar a voz' });
  await expect(painel.getByText('Irritado', { exact: true })).toBeVisible();
  await expect(painel.getByText('Com carinho', { exact: true })).toBeVisible();
  await expect(painel.getByText('Com ciúme', { exact: true })).toBeVisible();
  await expect(painel.getByRole('button', { name: /^Guardar como exemplo de fala/ })).toHaveCount(
    3,
  );
  await foto(page, 'voz-painel');

  // Guardar uma fala como exemplo
  await painel.getByRole('button', { name: 'Guardar como exemplo de fala: Com carinho' }).click();
  await expect(painel.getByRole('button', { name: 'Guardado' })).toBeDisabled();
  await expect
    .poll(async () => (await api.get<Pessoa>(`/api/personagens/${id}`)).exemplosDeFala?.length)
    .toBe(1);
  const guardado = (await api.get<Pessoa>(`/api/personagens/${id}`)).exemplosDeFala?.[0];
  expect(guardado?.situacao).toBe('Com carinho');
  expect(guardado?.texto.length).toBeGreaterThan(0);
  await expect(page.getByRole('group', { name: 'Exemplo de fala 1' })).toBeVisible();

  // Resumir com a IA
  await page.getByRole('button', { name: 'Resumir com a IA' }).click();
  const resumo = page.getByRole('textbox', { name: 'Resumo de uma linha' });
  await expect(resumo).not.toHaveValue('');
  const escrito = await resumo.inputValue();
  await expect
    .poll(async () => (await api.get<Pessoa>(`/api/personagens/${id}`)).resumo)
    .toBe(escrito);

  // O resumo aparece na galeria
  await page.goto('/personagens');
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: 'Helena Prado' })
      .getByText(escrito, { exact: true }),
  ).toBeVisible();
  await foto(page, 'voz-galeria');
});
