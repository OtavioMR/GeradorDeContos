import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

test('Raio-x acha as repetições do capítulo gigante e painel de revisão funciona na tela', async ({
  page,
  request,
}) => {
  await prepararApp(request);
  const api = apiDoApp(request);

  const historia = await api.criar<{ id: string }>('/api/historias', {
    tipo: 'conto',
    titulo: 'Teste Raio-x Gigante',
  });
  await api.enviar('patch', `/api/historias/${historia.id}`, {
    tamanho: { tipo: 'curto' },
    personagensSimples: [
      { nome: 'Caio', descricao: 'Estudante organizado.' },
      { nome: 'Isadora', descricao: 'Estudante gótica.' },
    ],
    rascunhoDoPassoAPasso: null,
  });

  // Escreve o capítulo 1 com a IA de teste
  const { trabalhoId } = await api.criar<{ trabalhoId: string }>(
    `/api/historias/${historia.id}/capitulos/1/escrever`,
    { modelo: 'falso' },
  );

  // Aguarda o capítulo ficar pronto antes de substituir pelo capítulo gigante real
  await expect
    .poll(
      async () => {
        const res = await api.get<{ capitulo: { situacao: string } | null }>(
          `/api/historias/${historia.id}/capitulos/1`,
        );
        return res.capitulo?.situacao;
      },
      { timeout: 20_000 },
    )
    .toBe('pronto');
  // O capítulo fica "pronto" antes de o trabalho acabar; só então o texto deixa de mudar.
  await expect
    .poll(
      async () =>
        (await api.get<{ trabalho: { estado: string } }>(`/api/trabalhos/${trabalhoId}`)).trabalho
          .estado,
      { timeout: 20_000 },
    )
    .toBe('concluido');

  const capAtual = await api.get<{ texto: string }>(`/api/historias/${historia.id}/capitulos/1`);
  const gigante = await fs.readFile(
    join(process.cwd(), 'planejamento/amostras/textos/claude_sonnet_capitulo_gigante.md'),
    'utf8',
  );
  await api.enviar('put', `/api/historias/${historia.id}/capitulos/1/texto`, {
    texto: gigante,
    anterior: capAtual.texto,
  });

  // Abre o capítulo e abre o painel de Raio-x e revisão
  await page.goto(`/historia/${historia.id}/capitulo/1`);
  await page.getByRole('button', { name: /Raio-x e revisão/ }).click();

  const painel = page.getByRole('complementary', { name: 'Raio-x e revisão' });
  await expect(painel).toBeVisible();
  await expect(painel.getByText(/"com o copo vazio"/)).toBeVisible();
  await expect(painel.getByText('canto da boca')).toBeVisible();
  await expect(painel.getByRole('button', { name: /^olhou/ })).toBeVisible();

  // Clicar na palavra repetida destaca no texto
  await painel.getByRole('button', { name: /^olhou/ }).click();
  await expect(page.locator('mark[data-marcacao-id="palavra-olhou"]').first()).toBeVisible();

  // Vai para a aba Revisão e confere que o botão de revisar está presente e funciona
  await painel.getByRole('tab', { name: /Revisão/ }).click();
  await expect(painel.getByRole('button', { name: /Revisar/ })).toBeVisible();
});
