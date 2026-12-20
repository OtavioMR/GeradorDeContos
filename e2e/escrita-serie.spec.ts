import { expect, test } from '@playwright/test';
import { apiDoApp, foto, prepararApp } from './ajudas.ts';

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('escrita em série: três capítulos seguidos com Próximo capítulo e Índice', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);

  const serie = await api.criar<{ id: string }>('/api/historias', {
    tipo: 'serie',
    titulo: 'Três Marés',
    capitulosPlanejados: 3,
  });
  await api.enviar('patch', `/api/historias/${serie.id}`, {
    premissa: { valor: 'Uma cidade costeira onde a maré traz memórias.', origem: 'eu' },
    ia: { escrita: 'falso' },
    tamanho: { tipo: 'curto' },
    serie: { capitulosPlanejados: 3, tamanhoPorCapitulo: { '2': { tipo: 'normal' } } },
  });

  // Escreve o capítulo 1
  await page.goto(`/historia/${serie.id}/capitulo/1`);
  await expect(page.getByLabel('Tamanho')).toHaveValue('curto');
  await page.getByRole('button', { name: 'Escrever capítulo' }).click();
  await expect(page.getByRole('button', { name: 'Próximo capítulo' })).toBeVisible({
    timeout: 20_000,
  });

  // Avança para o capítulo 2 usando "Próximo capítulo" e confere o tamanho diferente
  await page.getByRole('button', { name: 'Próximo capítulo' }).click();
  await expect(page.getByLabel('Tamanho')).toHaveValue('normal');
  await page.getByRole('button', { name: 'Escrever capítulo' }).click();
  await expect(page.getByRole('button', { name: 'Próximo capítulo' })).toBeVisible({
    timeout: 20_000,
  });

  // Avança para o capítulo 3 (último: "Próximo capítulo" não aparece)
  await page.getByRole('button', { name: 'Próximo capítulo' }).click();
  await expect(page.getByLabel('Tamanho')).toHaveValue('curto');
  await page.getByRole('button', { name: 'Escrever capítulo' }).click();
  await expect(page.getByRole('button', { name: 'Exportar' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('button', { name: 'Próximo capítulo' })).toHaveCount(0);

  // Abre o Índice e volta para o capítulo 1
  await page.getByRole('button', { name: 'Índice' }).click();
  const gaveta = page.getByRole('dialog', { name: 'Capítulos' });
  await expect(gaveta).toBeVisible();
  await foto(page, 'escrita-serie-indice');
  await gaveta.getByRole('button', { name: /^1\s/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Capítulo 1');

  // Visão geral mostra os três capítulos escritos
  await page.goto(`/historia/${serie.id}`);
  await expect(page.getByRole('link', { name: 'Continuar lendo' })).toBeVisible();
  await foto(page, 'escrita-serie-visao-geral');
});
