import { expect, test, type Page } from '@playwright/test';
import { apiDoApp, foto, prepararApp } from './ajudas.ts';

interface Pessoa {
  id: string;
  campos: Record<string, { valor?: string; origem: string }>;
}

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

async function novoPersonagem(page: Page, jeito: string, ideia?: string): Promise<void> {
  await page.goto('/personagens');
  await page.getByRole('button', { name: 'Novo personagem' }).first().click();
  await page.getByRole('radio', { name: new RegExp(`^${jeito}`) }).check();
  if (ideia) await page.getByRole('textbox', { name: 'Sua ideia' }).fill(ideia);
  await page.getByRole('button', { name: 'Criar personagem' }).click();
  await expect(page).toHaveURL(/\/personagens\/[a-z0-9]{8}$/);
}

test('criar personagens dos três jeitos e usar o mesmo em duas histórias', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);
  await api.enviar('post', '/api/historias', { titulo: 'Primeira casa' });
  await api.enviar('post', '/api/historias', { titulo: 'Segunda casa' });
  const historias = await api.get<{ id: string; titulo: string }[]>('/api/historias');
  const idDa = (titulo: string) => historias.find((h) => h.titulo === titulo)?.id ?? '';

  await page.goto('/personagens');
  await expect(
    page.getByText('Personagens criados aqui podem entrar em qualquer história.'),
  ).toBeVisible();

  // 1. Eu preencho
  await novoPersonagem(page, 'Eu preencho');
  const idDaIsadora = /\/personagens\/([a-z0-9]{8})$/.exec(page.url())?.[1] ?? '';
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Isadora Lins');
  await page.getByRole('textbox', { name: 'Idade', exact: true }).fill('22');
  await expect(page.getByRole('heading', { name: 'Isadora Lins', level: 1 })).toBeVisible();
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
  await foto(page, 'ficha');

  // Usar a mesma ficha nas duas histórias
  for (const titulo of ['Primeira casa', 'Segunda casa']) {
    await page.getByRole('button', { name: 'Usar numa história' }).click();
    await page.getByRole('menuitem', { name: new RegExp(titulo) }).click();
    await expect(page.getByText(`Copiado para ${titulo}`)).toBeVisible();
  }

  // 2. Com ajuda da IA (IA de teste)
  await novoPersonagem(page, 'Com ajuda da IA', 'gótica, nordestina, irônica e muito apegada');
  await expect(page.getByText(/A IA preencheu \d+ campos/)).toBeVisible();
  await page.getByRole('button', { name: 'Marcar tudo como revisado' }).click();
  await expect(page.getByText(/A IA preencheu \d+ campos/)).toHaveCount(0);

  // 3. A IA cria
  await novoPersonagem(page, 'A IA cria');
  await expect(page.getByText(/A IA preencheu \d+ campos/)).toBeVisible();

  // A galeria mostra os três, e a Isadora aparece nas duas histórias
  await page.goto('/personagens');
  await expect(page.getByText('3 personagens')).toBeVisible();
  await expect(
    page.getByText(/Aparece em.*(Primeira casa.*Segunda casa|Segunda casa.*Primeira casa)/),
  ).toBeVisible();
  await foto(page, 'galeria');

  // Mudar a cópia da primeira história não muda a segunda nem a galeria
  const primeira = idDa('Primeira casa');
  const segunda = idDa('Segunda casa');
  await page.goto(`/historia/${primeira}`);
  await page.getByRole('link', { name: /Isadora Lins/ }).click();
  await expect(page.getByText('Cópia para Primeira casa.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Ocupação', exact: true }).fill('Bibliotecária');
  await page.getByRole('textbox', { name: 'Estado emocional' }).fill('Desconfiada');
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
  await foto(page, 'copia');

  await expect
    .poll(
      async () =>
        (await api.get<Pessoa>(`/api/historias/${primeira}/elenco/${idDaIsadora}`)).campos.ocupacao
          ?.valor,
    )
    .toBe('Bibliotecária');
  const naSegunda = await api.get<Pessoa>(`/api/historias/${segunda}/elenco/${idDaIsadora}`);
  const naGaleria = await api.get<Pessoa>(`/api/personagens/${idDaIsadora}`);
  expect(naSegunda.campos.ocupacao).toBeUndefined();
  expect(naGaleria.campos.ocupacao).toBeUndefined();
  expect(naGaleria.campos.nome?.valor).toBe('Isadora Lins');

  // Tirar da história, com Desfazer
  await page.getByRole('button', { name: 'Mais ações: Isadora Lins' }).click();
  await page.getByRole('menuitem', { name: 'Tirar da história' }).click();
  await expect(page).toHaveURL(new RegExp(`/historia/${primeira}$`));
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByRole('link', { name: /Isadora Lins/ })).toBeVisible();
});
