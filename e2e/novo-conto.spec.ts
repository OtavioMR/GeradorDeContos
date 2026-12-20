import { expect, test, type Page } from '@playwright/test';
import { apiDoApp, passoAtual, prepararApp } from './ajudas.ts';

interface HistoriaDaApi {
  id: string;
  titulo: string;
  premissa: { valor?: string; origem: string };
  escolhas: Record<
    string,
    { valor?: string; origem: string; livre?: boolean; justificativa?: string }
  >;
  personagensSimples?: { nome: string; descricao: string }[];
  tamanho: { tipo: string };
  rascunhoDoPassoAPasso?: { passo: string; ritmo?: string; iaCriaPersonagens?: boolean };
}

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

const campo = (page: Page, nome: string) => page.getByRole('region', { name: nome, exact: true });
const botaoDoPasso = (page: Page, nome: string) =>
  page.getByRole('button', { name: nome, exact: true });

async function comecarConto(page: Page, premissa: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Novo conto' }).click();
  await expect(page).toHaveURL(/\/nova\/conto$/);
  await page.getByRole('textbox', { name: 'Sobre o que é o seu conto?' }).fill(premissa);
}

/** Vai para o próximo passo pelo botão do rodapé, que leva o nome do passo. */
async function irPara(page: Page, nome: string) {
  await botaoDoPasso(page, nome).click();
  expect(await passoAtual(page)).toBe(nome);
}

test('planeja um conto do começo ao fim, com as marcas de origem certas', async ({
  page,
  request,
}) => {
  await comecarConto(page, 'Dois colegas só se falam por causa de um trabalho em dupla.');

  // Passo 1: ideias e títulos da IA
  await page.getByRole('button', { name: 'Me dá ideias' }).click();
  const ideias = page.getByRole('region', { name: 'Ideias da IA' });
  await expect(ideias.getByRole('listitem')).toHaveCount(3);
  await ideias
    .getByRole('button', { name: /^Usar esta/ })
    .first()
    .click();
  await expect(ideias).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'Sobre o que é o seu conto?' })).toHaveValue(
    'Exemplo da IA de teste',
  );
  await expect(page.getByRole('textbox', { name: /^Título/ })).toHaveValue(
    'Exemplo da IA de teste',
  );

  await page.getByRole('button', { name: 'Sugerir título' }).click();
  const titulos = page.getByRole('region', { name: 'Títulos sugeridos' });
  await expect(titulos.getByRole('listitem')).toHaveCount(5);
  await titulos
    .getByRole('button', { name: /^Usar esta/ })
    .nth(1)
    .click();
  await expect(page.getByRole('textbox', { name: /^Título/ })).toHaveValue(
    'Exemplo da IA de teste 2',
  );
  await irPara(page, 'Conceito');

  // Conceito: cada marca de origem
  const atmosfera = campo(page, 'Atmosfera');
  await expect(atmosfera.getByText('A IA decide')).toBeVisible();
  await atmosfera.getByRole('button', { name: 'Melancólica', exact: true }).click();
  await expect(atmosfera.getByText('Eu defini')).toBeVisible();

  const pontoDeVista = campo(page, 'Ponto de vista');
  await pontoDeVista.getByRole('button', { name: /^Tanto faz/ }).click();
  await expect(pontoDeVista.getByText('Tanto faz', { exact: true }).first()).toBeVisible();
  const ateAgora = page.getByRole('complementary', { name: 'Até agora' });
  await expect(ateAgora).toContainText('Melancólica');
  await irPara(page, 'Elenco');

  // Elenco: só um nome e uma descrição, e a IA cria os coadjuvantes
  await page.getByRole('button', { name: 'Adicionar personagem' }).click();
  await page.getByRole('textbox', { name: /^Nome/ }).fill('Isadora');
  await page.getByRole('textbox', { name: /^Descrição curta/ }).fill('22, gótica, irônica');
  await page.getByRole('switch', { name: /^A IA cria os coadjuvantes/ }).check();
  await irPara(page, 'Dinâmica');

  // Dinâmica
  const ritmo = campo(page, 'Ritmo do romance');
  await ritmo.getByRole('button', { name: /^Sugerir/ }).click();
  const sugestoes = ritmo.getByRole('region', { name: 'Sugestões da IA' });
  await expect(sugestoes.getByRole('listitem')).toHaveCount(3);
  await sugestoes
    .getByRole('button', { name: /^Usar esta/ })
    .first()
    .click();
  await expect(ritmo.getByText('Eu defini')).toBeVisible();

  const ciume = campo(page, 'Ciúme');
  await ciume.getByRole('button', { name: /^Decide por mim/ }).click();
  await expect(ciume.getByText('A IA decidiu')).toBeVisible();
  await expect(ciume.getByText(/^Motivo:/)).toBeVisible();

  await irPara(page, 'Tom');
  await irPara(page, 'Acontecimentos');
  await irPara(page, 'Final');

  // Final: começa em aberto
  await expect(campo(page, 'Final').getByText('Em aberto', { exact: true }).first()).toBeVisible();
  await irPara(page, 'Tamanho e IA');

  // Tamanho e IA
  await page.getByRole('radio', { name: /Gigante/ }).check();
  await expect(page.getByTestId('estimativa')).toHaveText('Não gasta cota.');
  await botaoDoPasso(page, 'Ver o resumo').click();

  // Resumo decide o que faltava e separa o que defini do que a IA decidiu
  expect(await passoAtual(page)).toBe('Resumo');
  const definido = page.getByRole('region', { name: 'O que você definiu' });
  const decidido = page.getByRole('region', { name: 'O que a IA decidiu' });
  await expect(definido).toContainText('Atmosfera: melancólica');
  await expect(definido).toContainText('Personagens: Isadora');
  await expect(decidido).toContainText('Tipo de conflito');
  await expect(decidido).toContainText('Ciúme');
  await expect(page.getByText('Fica livre para a IA: ponto de vista.')).toBeVisible();
  await expect(page.getByText('Em aberto: final.')).toBeVisible();
  await expect(
    page.getByText(/^Gigante, 8\.000 a 10\.000 palavras, com IA de teste\./),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Guardar e ir para a Biblioteca' }).click();
  await expect(page).toHaveURL(/\/$/);
  const livro = page.getByRole('listitem').filter({ hasText: 'Exemplo da IA de teste 2' });
  await expect(livro).toContainText('Planejamento pronto');

  // O que ficou gravado, com a marca certa em cada escolha
  const historias = await apiDoApp(request).get<HistoriaDaApi[]>('/api/historias');
  const historia = historias.find((h) => h.titulo === 'Exemplo da IA de teste 2');
  expect(historia).toBeDefined();
  expect(historia?.escolhas.atmosfera).toEqual({ valor: 'Melancólica', origem: 'eu' });
  expect(historia?.escolhas.ritmo_romance).toMatchObject({ valor: 'Slow burn', origem: 'eu' });
  expect(historia?.escolhas.ciume).toMatchObject({ origem: 'ia' });
  expect(historia?.escolhas.ciume?.justificativa).toBeTruthy();
  expect(historia?.escolhas.ponto_de_vista).toEqual({ livre: true, origem: 'ia' });
  for (const id of ['genero', 'onde_e_quando', 'tempo_verbal', 'tipo_de_conflito']) {
    expect(historia?.escolhas[id]?.origem, id).toBe('ia');
    expect(historia?.escolhas[id]?.valor, id).toBeTruthy();
  }
  expect(historia?.personagensSimples).toEqual([
    { nome: 'Isadora', descricao: '22, gótica, irônica' },
  ]);
  expect(historia?.tamanho).toEqual({ tipo: 'gigante' });
  expect(historia?.rascunhoDoPassoAPasso).toEqual({
    passo: 'resumo',
    ritmo: 'completo',
    iaCriaPersonagens: true,
  });
});

test('fechar no meio e voltar retoma no mesmo passo', async ({ page }) => {
  await comecarConto(page, 'Uma carta que chega vinte anos atrasada.');
  await irPara(page, 'Conceito');
  await campo(page, 'Atmosfera').getByRole('button', { name: 'Tensa', exact: true }).click();
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();

  // Fecha a janela e abre de novo, pela Biblioteca
  await page.goto('/');
  const livro = page
    .getByRole('listitem')
    .filter({ hasText: 'Conto sem título' })
    .filter({ hasText: 'Planejando: passo 2 de 10' });
  await expect(livro).toHaveCount(1);
  await livro.getByRole('link', { name: /Continuar o planejamento/ }).click();

  expect(await passoAtual(page)).toBe('Conceito');
  await expect(campo(page, 'Atmosfera').getByText('Eu defini')).toBeVisible();
  await expect(
    campo(page, 'Atmosfera').getByRole('button', { name: 'Tensa', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');

  // Voltar a um passo feito
  await page.getByRole('button', { name: /^Premissa/ }).click();
  await expect(page.getByRole('textbox', { name: 'Sobre o que é o seu conto?' })).toHaveValue(
    'Uma carta que chega vinte anos atrasada.',
  );

  // Recarregar a página no meio também retoma
  await irPara(page, 'Conceito');
  await irPara(page, 'Elenco');
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
  await page.reload();
  expect(await passoAtual(page)).toBe('Elenco');
});

test('"Decide o resto por mim" leva ao resumo com tudo decidido', async ({ page }) => {
  await page.goto('/nova/conto');
  const decide = page.getByRole('button', { name: 'Decide o resto por mim' });
  await expect(decide).toBeDisabled();
  await page
    .getByRole('textbox', { name: 'Sobre o que é o seu conto?' })
    .fill('Um faroleiro que não sabe nadar.');
  await decide.click();

  expect(await passoAtual(page)).toBe('Resumo');
  const decidido = page.getByRole('region', { name: 'O que a IA decidiu' });
  await expect(decidido).toContainText('Gênero');
  await expect(decidido).toContainText('Atmosfera');
  await expect(decidido).toContainText('Tipo de conflito');
  await expect(page.getByText('Em aberto: final.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar e ir para a Biblioteca' })).toBeEnabled();
});

test('quando a cota da IA acaba, a tela explica o que fazer e nada fica preso na fila', async ({
  page,
  request,
}) => {
  await comecarConto(page, 'Qualquer coisa #erro:cota');
  await page.getByRole('button', { name: 'Me dá ideias' }).click();
  await expect(page.getByRole('alert')).toContainText('A cota da IA acabou.');
  await expect(page.getByRole('region', { name: 'Ideias da IA' })).toBeHidden();

  // O trabalho que pediu a ideia foi cancelado, para não esperar uma decisão que ninguém vai dar
  const trabalhos = await apiDoApp(request).get<{ estado: string }[]>('/api/trabalhos');
  expect(trabalhos.filter((t) => t.estado === 'aguardando_decisao')).toHaveLength(0);
});

test('dá para planejar só com o teclado', async ({ page }) => {
  await page.goto('/nova/conto');
  const premissa = page.getByRole('textbox', { name: 'Sobre o que é o seu conto?' });
  await premissa.focus();
  await page.keyboard.type('Uma ponte que só aparece na neblina.');

  /** Aperta Tab até o foco chegar no botão com este nome (no máximo 20 vezes). */
  const irAte = async (nome: string) => {
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      const nomeDoFoco = await page.evaluate(
        () => document.activeElement?.textContent?.trim() ?? '',
      );
      if (nomeDoFoco.startsWith(nome)) return;
    }
    throw new Error(`O foco não chegou em "${nome}".`);
  };

  await irAte('Conceito');
  await page.keyboard.press('Enter');
  expect(await passoAtual(page)).toBe('Conceito');

  // Escolhe uma opção e usa "Decide por mim" também pelo teclado
  const atmosfera = campo(page, 'Atmosfera');
  await atmosfera.getByRole('button', { name: 'Leve', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(atmosfera.getByText('Eu defini')).toBeVisible();
  const tempoVerbal = campo(page, 'Tempo verbal');
  await tempoVerbal.getByRole('button', { name: /^Decide por mim/ }).focus();
  await page.keyboard.press('Enter');
  await expect(tempoVerbal.getByText('A IA decidiu')).toBeVisible();
});
