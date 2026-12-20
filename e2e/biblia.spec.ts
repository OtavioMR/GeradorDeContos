import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { apiDoApp, foto, prepararApp } from './ajudas.ts';

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('gerar bíblia, editar e travar item, refazer seção preservando travado, aprovar e checar biblia.md', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);

  // Criar um conto simples pela API e abrir a tela da bíblia
  const historia = await api.criar<{ id: string }>('/api/historias', {
    titulo: 'Sombra na varanda',
  });
  await page.goto(`/historia/${historia.id}/biblia`);

  await expect(page.getByText('Esta história ainda não tem bíblia')).toBeVisible();
  await foto(page, 'biblia-vazia');

  // Gerar bíblia com a IA de teste
  await page.getByRole('button', { name: 'Gerar bíblia' }).click();
  await expect(page.getByRole('button', { name: 'Aprovar' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Versão 1, não aprovada')).toBeVisible();
  await foto(page, 'biblia-gerada');

  // Editar o primeiro item da seção Título e identidade e travar
  const primeiroCampo = page.getByRole('textbox', { name: 'Texto do item' }).first();
  await primeiroCampo.fill('Romance gótico numa cidade fria do sul.');
  await primeiroCampo.blur();
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Travar', exact: true }).first().click();
  await expect(page.getByText('Travado', { exact: true }).first()).toBeVisible();

  // Refazer a seção com instrução: o item travado deve permanecer exatamente igual
  await page.getByRole('button', { name: 'Refazer seção' }).click();
  await expect(page.getByText('1 item travado será preservado.')).toBeVisible();
  await page
    .getByRole('textbox', { name: 'O que você quer mudar nesta seção? (opcional)' })
    .fill('Deixe mais melancólica');
  await page.getByRole('button', { name: 'Refazer agora' }).click();

  await expect(page.getByText(/^Versão [23], não aprovada$/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('textbox', { name: 'Texto do item' }).first()).toHaveValue(
    'Romance gótico numa cidade fria do sul.',
  );

  // Aprovar
  await page.getByRole('button', { name: 'Aprovar' }).click();
  await expect(page.getByText(/Versão \d+, aprovada/)).toBeVisible();
  await foto(page, 'biblia-aprovada');

  // Editar depois de aprovar: deve mostrar a faixa de aviso e o botão "Aprovar de novo"
  const segundoCampo = page.getByRole('textbox', { name: 'Texto do item' }).nth(1);
  await segundoCampo.fill('Novo detalhe adicionado após a aprovação.');
  await segundoCampo.blur();
  await expect(
    page.getByText(
      'A bíblia mudou desde a aprovação. A escrita continua usando a versão aprovada.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aprovar de novo' })).toBeVisible();

  // Conferir que o biblia.md foi gerado fora do app (na pasta de dados do servidor e2e)
  const dados = await api.get<{ pasta: string }>('/api/dados');
  const historiasDir = join(dados.pasta, 'historias');
  const pastas = await fs.readdir(historiasDir);
  const pastaDaHistoria = pastas.find((nome) => nome.endsWith(`--${historia.id}`));
  expect(pastaDaHistoria).toBeDefined();
  const md = await fs.readFile(join(historiasDir, pastaDaHistoria!, 'biblia.md'), 'utf8');
  expect(md).toContain('# Bíblia — Sombra na varanda');
  expect(md).toContain('Romance gótico numa cidade fria do sul.');
  expect(md).toContain('Travado');
});
