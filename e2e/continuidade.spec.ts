import { expect, test } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

test('registra continuidade na série, corrige registro, adiciona fato manual e escreve próximo capítulo', async ({
  page,
  request,
}) => {
  await prepararApp(request);
  const api = apiDoApp(request);

  const historia = await api.criar<{ id: string }>('/api/historias', {
    tipo: 'serie',
    titulo: 'Série Teste Continuidade',
    capitulosPlanejados: 4,
  });
  await api.enviar('patch', `/api/historias/${historia.id}`, {
    tamanho: { tipo: 'curto' },
    rascunhoDoPassoAPasso: null,
  });

  // Escreve o capítulo 1 (que registra continuidade/01.json automaticamente)
  await api.criar<{ trabalhoId: string }>(`/api/historias/${historia.id}/capitulos/1/escrever`, {
    modelo: 'falso',
  });

  await page.goto(`/historia/${historia.id}/continuidade`);
  await expect(
    page.getByRole('heading', { name: /Continuidade de Série Teste Continuidade/ }),
  ).toBeVisible();

  // Espera o registro do capítulo 1 aparecer após o término do trabalho
  await expect(page.getByRole('button', { name: 'Salvar alterações' })).toBeVisible({
    timeout: 20_000,
  });

  // Corrige o resumo curto e salva
  await page.getByLabel('Resumo curto (linha do tempo)').fill('Resumo corrigido pelo leitor.');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Corrigido por você').first()).toBeVisible();

  // Aba Fatos fixos: adiciona fato manual
  await page.getByRole('tab', { name: 'Fatos fixos' }).click();
  await page.getByLabel('Descrição do fato').fill('A chave dourada ficou sob o tapete.');
  await page.getByRole('button', { name: 'Adicionar fato' }).click();
  await expect(page.getByText('A chave dourada ficou sob o tapete.')).toBeVisible();

  // Aba Estado atual: confere fato manual consolidado
  await page.getByRole('tab', { name: 'Estado atual' }).click();
  await expect(page.getByText('A chave dourada ficou sob o tapete.')).toBeVisible();

  // Escreve o capítulo 2 e confere que o registro do capítulo 2 aparece
  await api.criar<{ trabalhoId: string }>(`/api/historias/${historia.id}/capitulos/2/escrever`, {
    modelo: 'falso',
  });
  await page.getByRole('tab', { name: 'Registros' }).click();
  await expect(page.getByRole('button', { name: /Capítulo 2/ })).toBeVisible({ timeout: 20_000 });
});
