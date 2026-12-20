import { expect, test } from '@playwright/test';
import { apiDoApp, foto, passoAtual, prepararApp } from './ajudas.ts';

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('criar uma série de 10 capítulos com um capítulo gigante no meio', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);

  await page.goto('/');
  await page.getByRole('button', { name: 'Nova série' }).click();
  await expect(page).toHaveURL(/\/nova\/serie$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Nova série' })).toBeVisible();

  // Passo 1: Premissa
  await page
    .getByRole('textbox', { name: 'Sobre o que é a sua série?' })
    .fill('Dois irmãos herdam um hotel à beira-mar que esconde cartas de trinta anos atrás.');
  await page.getByRole('button', { name: 'Formato', exact: true }).click();
  expect(await passoAtual(page, 'Passos da nova série')).toBe('Formato');

  // Passo 2: Formato — testar "A IA sugere", definir 10 capítulos e capítulo 5 gigante
  await page.getByRole('button', { name: 'A IA sugere' }).click();
  await expect(page.getByText(/Sugestão da IA:/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Fechar' }).click();

  await page.getByRole('button', { name: '10 capítulos' }).click();
  await expect(page.getByRole('button', { name: '10 capítulos' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByLabel('Capítulo', { exact: true }).selectOption('5');
  await page.getByLabel('Tamanho', { exact: true }).selectOption('gigante');
  await page.getByRole('button', { name: 'Definir tamanho' }).click();
  await expect(page.getByText('Capítulo 5 — Gigante (8.000 a 10.000 palavras)')).toBeVisible();
  await foto(page, 'nova-serie-formato');

  // Avança pelas rodadas até Acontecimentos e adiciona um acontecimento no capítulo 5
  await page.getByRole('button', { name: 'Conceito', exact: true }).click();
  await page.getByRole('button', { name: 'Elenco', exact: true }).click();
  await page.getByRole('button', { name: 'Dinâmica', exact: true }).click();
  await page.getByRole('button', { name: 'Tom', exact: true }).click();
  await page.getByRole('button', { name: 'Acontecimentos', exact: true }).click();
  expect(await passoAtual(page, 'Passos da nova série')).toBe('Acontecimentos');
  await page.getByRole('button', { name: 'Adicionar acontecimento' }).click();
  await page
    .getByRole('textbox', { name: 'Acontecimento 1' })
    .fill('A tempestade fecha a estrada e eles encontram o cofre no porão.');
  await page.getByRole('button', { name: 'Capítulo específico' }).click();
  await page.getByLabel('Qual capítulo para o acontecimento 1').selectOption('5');

  // Decide o resto por mim -> Resumo
  await page.getByRole('button', { name: 'Decide o resto por mim' }).click();
  expect(await passoAtual(page, 'Passos da nova série')).toBe('Resumo');
  await expect(page.getByRole('region', { name: 'O que você definiu' })).toContainText(
    '10 capítulos (Normal)',
  );
  await expect(page.getByRole('region', { name: 'O que você definiu' })).toContainText(
    'capítulo 5: Gigante',
  );
  await expect(page.getByRole('region', { name: 'O que você definiu' })).toContainText(
    'no capítulo 5',
  );
  await foto(page, 'nova-serie-resumo');

  // Seguir para a Bíblia (12 seções), gerar e aprovar
  await page.getByRole('button', { name: 'Bíblia', exact: true }).click();
  expect(await passoAtual(page, 'Passos da nova série')).toBe('Bíblia');
  await expect(page.getByRole('heading', { level: 2, name: 'Bíblia da série' })).toBeVisible();

  await page.getByRole('button', { name: 'Gerar bíblia' }).click();
  await expect(page.getByText('Versão 1, não aprovada')).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole('navigation', { name: 'Seções da bíblia' }).getByRole('button'),
  ).toHaveCount(12);
  await foto(page, 'nova-serie-biblia');

  const historiaId = /\/nova\/serie\/([a-z0-9]{8})$/.exec(page.url())?.[1] ?? '';
  await page.getByRole('button', { name: 'Aprovar e ir para o mapa' }).click();
  await expect(page).toHaveURL(new RegExp(`/historia/${historiaId}/mapa$`));
  await page.getByRole('link', { name: 'Voltar para a história' }).click();
  await expect(page).toHaveURL(new RegExp(`/historia/${historiaId}$`));
  await expect(page.getByText('Série de 10 capítulos')).toBeVisible();
  await expect(page.getByText('capítulo 5 (Gigante)')).toBeVisible();

  // Conferir persistência no servidor após recarregar
  await page.reload();
  await expect(page.getByText('Série de 10 capítulos')).toBeVisible();
  await expect(page.getByText('capítulo 5 (Gigante)')).toBeVisible();

  const historia = await api.get<{
    tipo: string;
    situacao: string;
    serie?: { capitulosPlanejados: number; tamanhoPorCapitulo?: Record<string, { tipo: string }> };
    biblia: { existe: boolean; aprovada: boolean };
    acontecimentos: { momento: unknown }[];
  }>(`/api/historias/${historiaId}`);
  expect(historia.tipo).toBe('serie');
  expect(historia.situacao).toBe('biblia_pronta');
  expect(historia.serie).toEqual({
    capitulosPlanejados: 10,
    tamanhoPorCapitulo: { '5': { tipo: 'gigante' } },
  });
  expect(historia.biblia).toMatchObject({ existe: true, aprovada: true });
  expect(historia.acontecimentos[0]?.momento).toEqual({ capitulo: 5 });
});
