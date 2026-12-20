import { expect, test } from '@playwright/test';
import { apiDoApp, prepararApp } from './ajudas.ts';

/** Fotos das telas, só quando peço (GC_FOTOS=pasta). */
const FOTOS = process.env.GC_FOTOS;

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

interface HistoriaDaApi {
  id: string;
  titulo: string;
  progresso: { capitulosEscritos: number };
  acontecimentos: { id: string; descricao: string; oculto?: boolean; momento: unknown }[];
}

test('modo surpresa: a IA planeja, o conteúdo fica escondido e aparece depois de escrito', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);
  await api.enviar('post', '/api/historias', { titulo: 'A carta escondida' });
  const lista = await api.get<HistoriaDaApi[]>('/api/historias');
  const historia = lista.find((h) => h.titulo === 'A carta escondida')!;
  await api.enviar('patch', `/api/historias/${historia.id}`, {
    premissa: { valor: 'Duas irmãs herdam uma casa e uma carta nunca aberta.', origem: 'eu' },
    rascunhoDoPassoAPasso: { passo: 'acontecimentos', ritmo: 'completo' },
  });

  const foto = async (nome: string) => {
    if (!FOTOS) return;
    for (const tema of ['escuro', 'claro']) {
      await page.evaluate((t) => (document.documentElement.dataset.tema = t), tema);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${FOTOS}/${nome}-${tema}.png`, fullPage: true });
    }
  };

  await page.goto(`/nova/conto/${historia.id}`);
  const secao = page.getByRole('region', { name: 'Modo surpresa' });
  await expect(secao).toContainText('Nenhuma surpresa planejada');
  await secao.getByRole('button', { name: 'Planejar surpresas' }).click();
  await expect(secao.getByText(/^Uma surpresa planejada para /).first()).toBeVisible({
    timeout: 30_000,
  });
  await foto('modo-surpresa');

  // Ficou guardada como acontecimento oculto, e a tela não mostra o conteúdo.
  const guardada = await api.get<HistoriaDaApi>(`/api/historias/${historia.id}`);
  const ocultas = guardada.acontecimentos.filter((a) => a.oculto === true);
  expect(ocultas.length).toBeGreaterThan(0);
  const segredo = ocultas[0]!.descricao;
  await expect(page.getByText(segredo, { exact: false })).toHaveCount(0);

  // Na bíblia, antes de escrever, também só aparece onde cai.
  await page.goto(`/historia/${historia.id}/biblia`);
  const surpresas = page.getByRole('region', { name: 'Surpresas' });
  await expect(surpresas.getByText(/^Uma surpresa planejada para /).first()).toBeVisible();
  await expect(page.getByText(segredo, { exact: false })).toHaveCount(0);
  await foto('surpresas-na-biblia');

  // Depois de escrito o capítulo, a bíblia mostra o que era.
  await api.enviar('post', `/api/historias/${historia.id}/capitulos/1/escrever`, {
    modelo: 'falso',
    tamanho: { tipo: 'curto' },
  });
  await expect
    .poll(
      async () =>
        (await api.get<HistoriaDaApi>(`/api/historias/${historia.id}`)).progresso.capitulosEscritos,
      {
        timeout: 30_000,
      },
    )
    .toBe(1);
  await page.reload();
  await expect(surpresas.getByText(segredo)).toBeVisible();
  await expect(surpresas.getByText('Revelada no conto')).toBeVisible();
});
