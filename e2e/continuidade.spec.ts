import { expect, test } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

test('painel da história mostra relações, quem sabe o quê, pontas soltas, fatos fixos e registros editáveis', async ({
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

  // Aguarda a aba Relações mostrar o primeiro registro gerado
  await expect(page.getByRole('img', { name: /Evolução de/ })).toBeVisible({ timeout: 20_000 });

  // Aba Registros: corrige o resumo curto e salva
  await page.getByRole('tab', { name: 'Registros' }).click();
  await expect(page.getByRole('button', { name: 'Salvar alterações' })).toBeVisible();
  await page.getByLabel('Resumo curto (linha do tempo)').fill('Resumo corrigido pelo leitor.');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Corrigido por você').first()).toBeVisible();

  // Aba Fatos fixos: adiciona fato manual
  await page.getByRole('tab', { name: 'Fatos fixos' }).click();
  await page.getByLabel('Descrição do fato').fill('A chave dourada ficou sob o tapete.');
  await page.getByRole('button', { name: 'Adicionar fato' }).click();
  await expect(page.getByText('A chave dourada ficou sob o tapete.')).toBeVisible();

  // Aba Quem sabe o quê e Pontas soltas
  await page.getByRole('tab', { name: 'Quem sabe o quê' }).click();
  await expect(page.getByRole('table', { name: 'Tabela de fatos por personagem' })).toBeVisible();

  await page.getByRole('tab', { name: 'Pontas soltas' }).click();
  await expect(page.getByRole('button', { name: /Abertas/ })).toBeVisible();

  // Escreve o capítulo 2 e confere evolução de 2 capítulos na aba Relações
  await api.criar<{ trabalhoId: string }>(`/api/historias/${historia.id}/capitulos/2/escrever`, {
    modelo: 'falso',
  });
  await page.getByRole('tab', { name: 'Relações' }).click();
  await expect(page.getByRole('img', { name: /em 2 capítulos/ })).toBeVisible({ timeout: 20_000 });
});
