import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { apiDoApp, foto, passoAtual, prepararApp } from './ajudas.ts';

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('conto feito com personagens da galeria e mini bíblia aprovada', async ({ page, request }) => {
  const api = apiDoApp(request);

  // Dois personagens na galeria, com resumo e exemplo de fala
  await api.criar('/api/personagens', {
    jeitoDeCriar: 'eu_preencho',
    resumo: 'Restauradora observadora que evita despedidas.',
    exemplosDeFala: [
      { situacao: 'Irritada', texto: '— Não mexe nesse papel sem luva, por favor.' },
    ],
    campos: {
      nome: { valor: 'Clara Mendonça', origem: 'eu' },
      papel: { valor: 'Protagonista', origem: 'eu' },
    },
  });
  await api.criar('/api/personagens', {
    jeitoDeCriar: 'eu_preencho',
    resumo: 'Carteiro aposentado que guarda bilhetes antigos.',
    campos: {
      nome: { valor: 'Arnaldo Reis', origem: 'eu' },
      papel: { valor: 'Interesse amoroso', origem: 'eu' },
    },
  });

  // Passo 1: Premissa
  await page.goto('/nova/conto');
  await page
    .getByRole('textbox', { name: 'Sobre o que é o seu conto?' })
    .fill('Uma restauradora e um carteiro aposentado trocam bilhetes num romance antigo.');
  await page.getByRole('button', { name: 'Conceito', exact: true }).click();
  expect(await passoAtual(page)).toBe('Conceito');

  // Passo 3: Elenco com personagens da galeria
  await page.getByRole('button', { name: 'Elenco', exact: true }).click();
  expect(await passoAtual(page)).toBe('Elenco');
  await page.getByRole('button', { name: 'Escolher da galeria' }).click();
  await page.getByRole('menuitem', { name: 'Clara Mendonça' }).click();
  await expect(page.getByText('Clara Mendonça entrou no elenco.')).toBeVisible();
  await page.getByRole('button', { name: 'Escolher da galeria' }).click();
  await page.getByRole('menuitem', { name: 'Arnaldo Reis' }).click();
  await expect(page.getByText('Arnaldo Reis entrou no elenco.')).toBeVisible();

  // Decide o resto por mim -> Resumo -> Mini bíblia
  await page.getByRole('button', { name: 'Decide o resto por mim' }).click();
  expect(await passoAtual(page)).toBe('Resumo');
  await expect(page.getByRole('region', { name: 'O que você definiu' })).toContainText(
    'Clara Mendonça, Arnaldo Reis',
  );

  await page.getByRole('button', { name: 'Mini bíblia', exact: true }).click();
  expect(await passoAtual(page)).toBe('Mini bíblia');
  await expect(page.getByRole('heading', { level: 2, name: 'Mini bíblia' })).toBeVisible();
  await foto(page, 'mini-biblia-vazia');

  // Gerar mini bíblia e revisar (editar, travar, refazer seção, aprovar)
  await page.getByRole('button', { name: 'Gerar mini bíblia' }).click();
  await expect(page.getByText('Versão 1, não aprovada')).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole('navigation', { name: 'Seções da bíblia' }).getByRole('button'),
  ).toHaveCount(5);
  await foto(page, 'mini-biblia-gerada');

  const primeiroItem = page.getByRole('textbox', { name: 'Texto do item' }).first();
  await primeiroItem.fill('Romance delicado em sebo antigo.');
  await primeiroItem.blur();
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Travar', exact: true }).first().click();

  await page.getByRole('button', { name: 'Refazer seção' }).click();
  await page
    .getByRole('textbox', { name: 'O que você quer mudar nesta seção? (opcional)' })
    .fill('Tom ainda mais íntimo');
  await page.getByRole('button', { name: 'Refazer agora' }).click();
  await expect(page.getByText(/^Versão [23], não aprovada$/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('textbox', { name: 'Texto do item' }).first()).toHaveValue(
    'Romance delicado em sebo antigo.',
  );

  // Aprovar a mini bíblia e escrever o conto
  await page.getByRole('button', { name: 'Aprovar', exact: true }).click();
  await expect(page.getByText(/Versão \d+, aprovada/)).toBeVisible();
  await foto(page, 'mini-biblia-aprovada');

  const historiaId = /\/nova\/conto\/([a-z0-9]{8})$/.exec(page.url())?.[1] ?? '';
  await page.getByRole('button', { name: 'Escrever o conto', exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`/historia/${historiaId}/capitulo/1$`));
  await expect(page.getByText(/^\d[\d.]* palavras, 3 cenas\./)).toBeVisible({ timeout: 15_000 });

  // Conferir no servidor: história concluída, elenco com os 2 personagens, bíblia aprovada e biblia.md
  const historia = await api.get<{
    situacao: string;
    elenco: string[];
    biblia: { existe: boolean; aprovada: boolean; versaoAprovada?: number };
    rascunhoDoPassoAPasso?: unknown;
  }>(`/api/historias/${historiaId}`);
  expect(historia.situacao).toBe('concluida');
  expect(historia.elenco).toHaveLength(2);
  expect(historia.biblia).toMatchObject({ existe: true, aprovada: true });
  expect(historia.biblia.versaoAprovada).toBeGreaterThanOrEqual(2);
  expect(historia.rascunhoDoPassoAPasso).toBeUndefined();

  const dados = await api.get<{ pasta: string }>('/api/dados');
  const historiasDir = join(dados.pasta, 'historias');
  const pastas = await fs.readdir(historiasDir);
  const pasta = pastas.find((nome) => nome.endsWith(`--${historiaId}`));
  expect(pasta).toBeDefined();
  const md = await fs.readFile(join(historiasDir, pasta!, 'biblia.md'), 'utf8');
  expect(md).toContain('Romance delicado em sebo antigo.');
});
