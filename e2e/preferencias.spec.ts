import { expect, test, type Locator } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

/** Fotos das telas, só quando peço (GC_FOTOS=pasta). */
const FOTOS = process.env.GC_FOTOS;

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

test('aprender com o uso: guardar como preferência, avaliar e ver em Meu gosto', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);
  await api.enviar('post', '/api/historias', { titulo: 'O vidro' });
  const lista = await api.get<{ id: string; titulo: string }[]>('/api/historias');
  const historia = lista.find((h) => h.titulo === 'O vidro')!;
  const base = `/api/historias/${historia.id}/capitulos/1`;
  await api.enviar('post', `${base}/escrever`, { modelo: 'falso', tamanho: { tipo: 'curto' } });

  const foto = async (nome: string, alvo?: Locator) => {
    if (!FOTOS) return;
    for (const tema of ['escuro', 'claro']) {
      await page.evaluate((t) => (document.documentElement.dataset.tema = t), tema);
      await page.waitForTimeout(400);
      const caminho = `${FOTOS}/${nome}-${tema}.png`;
      if (alvo) await alvo.screenshot({ path: caminho });
      else await page.screenshot({ path: caminho, fullPage: false });
    }
  };

  await page.goto(`/historia/${historia.id}/capitulo/1`);
  await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();

  // Um "Mudar algo" (e não um ajuste rápido): depois dele, a IA propõe uma regra.
  const pedido = 'ela devia estar mais magoada na cena do corredor';
  await page.getByRole('textbox', { name: 'Mudar algo' }).fill(pedido);
  await page.getByRole('button', { name: 'Mudar', exact: true }).click();
  await expect(page.getByText('Versão 2 criada.')).toBeVisible({ timeout: 30_000 });

  const pergunta = page.getByRole('region', { name: 'Guardar como preferência?' });
  await expect(pergunta).toBeVisible({ timeout: 20_000 });
  await expect(pergunta).toContainText(pedido);
  const campo = pergunta.getByRole('textbox', { name: 'Regra proposta (você pode editar)' });
  await expect(campo).toBeVisible({ timeout: 20_000 });
  await foto('guardar-como-preferencia', pergunta);

  // Edito a regra e guardo; a pergunta some e não volta depois de recarregar.
  await campo.fill('Mostrar a mágoa pelos gestos, sem o narrador explicar');
  await pergunta.getByRole('button', { name: 'Guardar' }).click();
  await expect(pergunta).toHaveCount(0);
  await expect(page.getByText('Regra guardada em Meu gosto')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Guardar como preferência?' })).toHaveCount(0);

  // A regra está em Meu gosto, marcada como aprendida.
  await page.goto('/gosto?aba=regras');
  const regra = page.getByRole('textbox', {
    name: 'Texto: Mostrar a mágoa pelos gestos, sem o narrador explicar',
  });
  await expect(regra).toBeVisible();
  await expect(page.getByText('Aprendida')).toBeVisible();

  // Um ajuste rápido não pergunta nada.
  await page.goto(`/historia/${historia.id}/capitulo/1`);
  await page.getByRole('button', { name: 'Mais curto' }).click();
  await expect(page.getByText('Versão 3 criada.')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('region', { name: 'Guardar como preferência?' })).toHaveCount(0);

  // Avalio o capítulo e vejo a avaliação em Meu gosto › Avaliações.
  await page.getByRole('button', { name: 'Gostei', exact: true }).click();
  const comentario = page.getByRole('textbox', { name: 'Comentário (opcional)' });
  await comentario.fill('Adorei o silêncio no corredor');
  await comentario.blur();
  await expect(page.getByRole('button', { name: 'Gostei', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.goto('/gosto?aba=avaliacoes');
  await expect(page.getByText('1 capítulo avaliado: 1 gostei, 0 não gostei')).toBeVisible();
  await expect(page.getByText('Adorei o silêncio no corredor')).toBeVisible();
  await foto('avaliacoes');

  // Usar nos pedidos começa desligado e liga com um clique.
  const usar = page.getByRole('checkbox', { name: 'Usar meus comentários nos pedidos à IA' });
  await expect(usar).not.toBeChecked();
  await usar.click();
  await expect(usar).toBeChecked();
  await expect
    .poll(
      async () =>
        (await api.get<{ escrita: { usarAvaliacoesNosPedidos: boolean } }>('/api/config')).escrita
          .usarAvaliacoesNosPedidos,
    )
    .toBe(true);
  await page.getByRole('link', { name: /Abrir o capítulo 1 de O vidro/ }).click();
  await expect(page.getByRole('button', { name: 'Editar' })).toBeVisible();
});
