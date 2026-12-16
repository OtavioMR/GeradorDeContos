import { expect, test, type Page } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

/** Planeja um conto pelo caminho mais curto ("Decide o resto por mim") e chega ao Resumo. */
async function chegarAoResumo(page: Page, premissa: string) {
  await page.goto('/nova/conto');
  await page.getByRole('textbox', { name: 'Sobre o que é o seu conto?' }).fill(premissa);
  await page.getByRole('button', { name: 'Decide o resto por mim' }).click();
  await expect(page.getByRole('heading', { name: 'Resumo do conto' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Escrever o conto' })).toBeEnabled();
}

test('escreve um conto do Resumo até a leitura, com o capítulo salvo e na Biblioteca', async ({
  page,
  request,
}) => {
  await chegarAoResumo(page, 'Um faroleiro que não sabe nadar.');
  await page.getByRole('button', { name: 'Escrever o conto' }).click();

  await expect(page).toHaveURL(/\/historia\/[a-z0-9]{8}\/capitulo\/1$/);
  // A IA de teste é rápida: o capítulo aparece pronto, com título, cenas e o rodapé
  const rodape = page.getByText(/^\d[\d.]* palavras, 3 cenas\./);
  await expect(rodape).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
  await expect(page.getByText('Capítulo 1', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('separator')).toHaveCount(2);
  await expect(rodape).toContainText('Escrito por IA de teste');

  // Recarregar a página mostra o mesmo capítulo (está salvo no disco)
  await page.reload();
  await expect(page.getByText(/^\d[\d.]* palavras, 3 cenas\./)).toBeVisible();

  // A Biblioteca leva de volta ao capítulo
  await page.goto('/');
  const livro = page
    .getByRole('listitem')
    .filter({ hasText: /palavras/ })
    .first();
  await expect(livro).toBeVisible();
  await livro.getByRole('link', { name: /^Abrir/ }).click();
  await page.getByRole('link', { name: 'Ler', exact: true }).click();
  await expect(page).toHaveURL(/\/capitulo\/1$/);

  const capitulos = await apiDoApp(request).get<{ situacao: string }[]>(
    `/api/historias/${page.url().split('/')[4]}/capitulos`,
  );
  expect(capitulos).toHaveLength(1);
  expect(capitulos[0]?.situacao).toBe('pronto');
});

test('"Ver o plano de cenas antes": edita uma cena e escreve a partir do plano', async ({
  page,
}) => {
  await chegarAoResumo(page, 'Uma carta que chega vinte anos atrasada.');
  await page.getByRole('button', { name: 'Ver o plano de cenas antes' }).click();

  await expect(page).toHaveURL(/\/capitulo\/1$/);
  const cena2 = page.getByRole('textbox', { name: 'O que acontece na cena 2' });
  await expect(cena2).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^O que acontece na cena/ })).toHaveCount(3);

  await cena2.fill('Ela devolve o caderno sem dizer nada.');
  await page.getByRole('textbox', { name: /^Neste capítulo eu quero/ }).focus(); // sai do campo: salva
  await page.getByRole('button', { name: 'Aprovar e escrever' }).click();

  await expect(page.getByText(/^\d[\d.]* palavras, 3 cenas\./)).toBeVisible();
});

test('quando a cota acaba, o cartão de decisão aparece e "Parar aqui" devolve a tela de antes', async ({
  page,
}) => {
  await chegarAoResumo(page, 'Qualquer coisa #erro:cota');
  await page.getByRole('button', { name: 'Escrever o conto' }).click();

  const cartao = page.getByRole('region', { name: /^A cota d[oa] .* acabou$/ });
  await expect(cartao).toBeVisible();
  await expect(cartao.getByRole('button', { name: 'Parar aqui' })).toBeVisible();
  await expect(cartao.getByRole('button', { name: /^Esperar e continuar sozinho/ })).toBeVisible();
  // O menu lateral avisa que algo precisa de mim
  await expect(page.getByRole('link', { name: /Precisa de você/ })).toBeVisible();

  await cartao.getByRole('button', { name: 'Parar aqui' }).click();
  await expect(page.getByRole('button', { name: 'Escrever capítulo' })).toBeVisible();
});

test('fechar a janela no meio e abrir de novo: o capítulo continua sendo escrito e fica pronto', async ({
  page,
  request,
}) => {
  await chegarAoResumo(page, 'Dois irmãos herdam uma casa que ninguém quer. #lento');
  // A IA de teste termina rápido; para imitar a janela fechada durante a escrita, a "última vez
  // que a janela esteve aberta" fica antes de o trabalho começar (e depois dos testes anteriores).
  const antesDeComecar = new Date().toISOString();
  await page.getByRole('button', { name: 'Escrever o conto' }).click();
  await expect(page).toHaveURL(/\/capitulo\/1$/);
  const historia = page.url().split('/')[4] ?? '';

  // Fecha a janela (vai para uma página em branco) enquanto o servidor segue escrevendo
  await page.goto('about:blank');
  const api = apiDoApp(request);
  await expect
    .poll(async () => {
      const lista = await api.get<{ historiaId?: string; estado: string }[]>('/api/trabalhos');
      return lista.find((t) => t.historiaId === historia)?.estado;
    })
    .toBe('concluido');

  await page.addInitScript((quando) => localStorage.setItem('gc:visto-em', quando), antesDeComecar);

  // Abre de novo: o capítulo está pronto e o app avisa o que aconteceu enquanto estive fora
  await page.goto('/');
  const aviso = page.getByRole('status').filter({
    has: page.locator(`a[href="/historia/${historia}/capitulo/1"]`),
  });
  await expect(aviso).toContainText(/^Enquanto você estava fora: o capítulo 1 ficou pronto/);
  await aviso.getByRole('link', { name: 'Ler agora' }).click();
  await expect(page.getByText(/^\d[\d.]* palavras, 3 cenas\./)).toBeVisible();
});
