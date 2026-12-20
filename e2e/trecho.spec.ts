import { expect, test, type Page } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

/** Fotos das telas, só quando peço (GC_FOTOS=pasta). */
const FOTOS = process.env.GC_FOTOS;

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

/** Seleciona o conteúdo de um parágrafo do texto, como se eu o arrastasse com o mouse. */
async function selecionarParagrafo(page: Page, indice: number): Promise<string> {
  return page.evaluate((i) => {
    const paragrafo = document.querySelectorAll('[data-corpo-do-capitulo] p')[i];
    if (!paragrafo) throw new Error('Não há esse parágrafo.');
    const faixa = document.createRange();
    faixa.selectNodeContents(paragrafo);
    const selecao = window.getSelection();
    selecao?.removeAllRanges();
    selecao?.addRange(faixa);
    return paragrafo.textContent ?? '';
  }, indice);
}

test('ajustar um trecho: menu de seleção, versão nova e Desfazer', async ({ page, request }) => {
  const api = apiDoApp(request);
  await api.enviar('post', '/api/historias', { titulo: 'O corredor' });
  const lista = await api.get<{ id: string; titulo: string }[]>('/api/historias');
  const historia = lista.find((h) => h.titulo === 'O corredor')!;
  await api.enviar('post', `/api/historias/${historia.id}/capitulos/1/escrever`, {
    modelo: 'falso',
    tamanho: { tipo: 'curto' },
  });

  // A IA de teste escreve em poucos segundos: espera o capítulo ficar pronto.
  await expect
    .poll(
      async () =>
        (
          await api.get<{ capitulo: { situacao: string } | null }>(
            `/api/historias/${historia.id}/capitulos/1`,
          )
        ).capitulo?.situacao,
      { timeout: 30_000 },
    )
    .toBe('pronto');

  const foto = async (nome: string) => {
    if (!FOTOS) return;
    for (const tema of ['escuro', 'claro']) {
      await page.evaluate((t) => (document.documentElement.dataset.tema = t), tema);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${FOTOS}/${nome}-${tema}.png`, fullPage: false });
    }
  };

  await page.goto(`/historia/${historia.id}/capitulo/1`);
  await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();

  // Sem seleção, sem menu.
  const menu = page.getByRole('toolbar', { name: 'Ajustar o trecho selecionado' });
  await expect(menu).toHaveCount(0);

  // Selecionar um parágrafo mostra a barrinha com as cinco ações.
  const original = await selecionarParagrafo(page, 1);
  await expect(menu).toBeVisible();
  for (const nome of ['Reescrever', 'Alongar', 'Encurtar', 'Mudar o tom', 'Mudar esta fala']) {
    await expect(menu.getByRole('button', { name: nome })).toBeVisible();
  }
  await foto('menu-de-selecao');

  // Mudar o tom pergunta antes; Voltar volta ao menu.
  await menu.getByRole('button', { name: 'Mudar o tom' }).click();
  await expect(page.getByLabel('Como deve ficar o tom?')).toBeVisible();
  await foto('mudar-o-tom');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(menu.getByRole('button', { name: 'Reescrever' })).toBeVisible();

  // Reescrever: o parágrafo muda numa versão nova, com Desfazer.
  await menu.getByRole('button', { name: 'Reescrever' }).click();
  await expect(page.getByText('Versão 2 criada.')).toBeVisible({ timeout: 20_000 });
  await expect(menu).toHaveCount(0);
  const texto = page.locator('[data-corpo-do-capitulo]');
  await expect(texto).not.toContainText(original);
  await foto('trecho-reescrito');

  // Desfazer devolve o parágrafo e deixa a versão do ajuste guardada na lista.
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(texto).toContainText(original, { timeout: 10_000 });
  await page.getByRole('link', { name: 'Versões' }).click();
  await expect(page.getByText(/· trecho reescrito ·/)).toBeVisible();
});
