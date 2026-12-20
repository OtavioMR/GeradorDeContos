import { expect, test } from '@playwright/test';
import { apiDoApp, foto, prepararApp } from './ajudas.ts';

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('mapa de capítulos: gerar, editar, reordenar pelo teclado, dividir, juntar e refazer', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);

  // Cria uma série de 6 capítulos com exceção gigante no cap. 3 e 3 acontecimentos
  const serie = await api.criar<{ id: string }>('/api/historias', {
    tipo: 'serie',
    titulo: 'A Casa da Maré',
    capitulosPlanejados: 6,
  });
  await api.enviar('patch', `/api/historias/${serie.id}`, {
    premissa: { valor: 'Irmãos retornam a uma casa isolada na maré alta.', origem: 'eu' },
    serie: { capitulosPlanejados: 6, tamanhoPorCapitulo: { '3': { tipo: 'gigante' } } },
    acontecimentos: [
      { id: 'ac000001', descricao: 'Chegada à ilha na chuva', momento: 'comeco', origem: 'eu' },
      {
        id: 'ac000002',
        descricao: 'Descoberta da carta rasgada',
        momento: { capitulo: 3 },
        origem: 'eu',
      },
      {
        id: 'ac000003',
        descricao: 'Corte de energia na tempestade',
        momento: { capitulo: 3 },
        origem: 'eu',
      },
    ],
  });

  await page.goto(`/historia/${serie.id}/mapa`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Mapa de A Casa da Maré' }),
  ).toBeVisible();
  await expect(page.getByText(/Esta série ainda não tem mapa de capítulos/)).toBeVisible();
  await foto(page, 'mapa-vazio');

  // Gera o mapa com o provedor falso
  await page.getByRole('button', { name: 'Gerar mapa' }).click();
  await expect(page.getByText('Versão 1, 6 capítulos.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Capítulo 3: Descoberta da carta rasgada')).toBeVisible();
  await expect(page.getByText('Capítulo 3: Corte de energia na tempestade')).toBeVisible();
  await foto(page, 'mapa-gerado');

  // Editar capítulo 1 e conferir persistência após recarregar
  const cap1 = page.locator('#mapa-cap-1');
  await cap1.getByRole('button', { name: 'Editar' }).click();
  await cap1.getByRole('textbox', { name: 'Título provisório' }).fill('A travessia');
  await cap1.getByRole('button', { name: 'Concluir' }).click();
  await expect(cap1.getByRole('heading', { level: 3, name: 'A travessia' })).toBeVisible();

  await page.reload();
  await expect(
    page.locator('#mapa-cap-1').getByRole('heading', { level: 3, name: 'A travessia' }),
  ).toBeVisible();

  // Reordenar capítulo 3 para cima pelo menu (3 -> 2), mantendo acontecimentos e tamanho gigante
  await page.getByRole('button', { name: 'Mais ações do capítulo 3' }).click();
  await page.getByRole('menuitem', { name: 'Mover para cima' }).click();
  await expect(page.getByText('Capítulo 2: Descoberta da carta rasgada')).toBeVisible();
  await expect(page.getByText('Capítulo 2: Corte de energia na tempestade')).toBeVisible();
  await expect(page.getByLabel('Tamanho: Capítulo 2')).toHaveValue('gigante');

  // Reordenar também pela alça usando seta do teclado (2 -> 3)
  const alca2 = page.getByRole('button', { name: /Mover o capítulo 2/ });
  await alca2.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByText('Capítulo 3: Descoberta da carta rasgada')).toBeVisible();
  await expect(page.getByLabel('Tamanho: Capítulo 3')).toHaveValue('gigante');

  // Dividir o capítulo 3, colocando "Corte de energia na tempestade" na parte 2 (capítulo 4)
  await page.getByRole('button', { name: 'Mais ações do capítulo 3' }).click();
  await page.getByRole('menuitem', { name: 'Dividir' }).click();
  const dialogoDividir = page.getByRole('dialog', { name: 'Dividir o capítulo 3' });
  await expect(dialogoDividir).toBeVisible();
  await dialogoDividir
    .getByRole('textbox', { name: 'Título provisório da parte 2' })
    .fill('Sem luz');
  const linhaSegundoAcon = dialogoDividir
    .locator('li')
    .filter({ hasText: 'Corte de energia na tempestade' });
  await linhaSegundoAcon.getByRole('radio', { name: 'Parte 2 (cap. 4)' }).check();
  await foto(page, 'mapa-dividir');
  await dialogoDividir.getByRole('button', { name: 'Dividir capítulo' }).click();

  await expect(page.getByText('Versão 5, 7 capítulos.')).toBeVisible();
  await expect(page.getByText('Capítulo 3: Descoberta da carta rasgada')).toBeVisible();
  await expect(page.getByText('Capítulo 4: Corte de energia na tempestade')).toBeVisible();

  // Confere no servidor que historia.json e mapa.json ficaram 100% coerentes
  const mapaDividido = await api.get<{
    mapa: { capitulos: { numero: number; acontecimentos: string[]; tamanho?: { tipo: string } }[] };
  }>(`/api/historias/${serie.id}/mapa`);
  expect(mapaDividido.mapa.capitulos).toHaveLength(7);
  expect(mapaDividido.mapa.capitulos[2]?.acontecimentos).toEqual(['ac000002']);
  expect(mapaDividido.mapa.capitulos[3]?.acontecimentos).toEqual(['ac000003']);

  const historiaPosDividir = await api.get<{
    serie: { capitulosPlanejados: number; tamanhoPorCapitulo?: Record<string, { tipo: string }> };
    acontecimentos: { id: string; momento: unknown }[];
  }>(`/api/historias/${serie.id}`);
  expect(historiaPosDividir.serie.capitulosPlanejados).toBe(7);
  expect(historiaPosDividir.serie.tamanhoPorCapitulo).toEqual({ '3': { tipo: 'gigante' } });
  expect(historiaPosDividir.acontecimentos.find((a) => a.id === 'ac000002')?.momento).toEqual({
    capitulo: 3,
  });
  expect(historiaPosDividir.acontecimentos.find((a) => a.id === 'ac000003')?.momento).toEqual({
    capitulo: 4,
  });

  // Refazer o capítulo 3 com instrução (mantém o acontecimento vinculado)
  await page.getByRole('button', { name: 'Mais ações do capítulo 3' }).click();
  await page.getByRole('menuitem', { name: 'Refazer este capítulo' }).click();
  const dialogoRefazer = page.getByRole('dialog', { name: 'Refazer o capítulo 3' });
  await dialogoRefazer.getByRole('textbox').fill('Mais silêncio e tensão contida.');
  await dialogoRefazer.getByRole('button', { name: 'Refazer capítulo' }).click();
  await expect(page.getByText('Versão 6, 7 capítulos.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Capítulo 3: Descoberta da carta rasgada')).toBeVisible();

  // Juntar capítulos 3 e 4 (reúne os dois acontecimentos de volta no capítulo 3)
  await page.getByRole('button', { name: 'Mais ações do capítulo 3' }).click();
  await page.getByRole('menuitem', { name: 'Juntar com o próximo' }).click();
  await expect(page.getByText('Versão 7, 6 capítulos.')).toBeVisible();
  await expect(page.getByText('Capítulo 3: Descoberta da carta rasgada')).toBeVisible();
  await expect(page.getByText('Capítulo 3: Corte de energia na tempestade')).toBeVisible();

  // Restaurar versão 1 pelo diálogo Versões
  await page.getByRole('button', { name: 'Versões' }).click();
  const dialogoVersoes = page.getByRole('dialog', { name: 'Versões' });
  await expect(dialogoVersoes).toBeVisible();
  await dialogoVersoes
    .locator('li')
    .filter({ hasText: 'Versão 1' })
    .getByRole('button', { name: 'Usar esta versão' })
    .click();
  await expect(page.getByText('Versão 8, 6 capítulos.')).toBeVisible();
});
