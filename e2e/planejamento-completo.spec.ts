import { expect, test, type Page } from '@playwright/test';
import { apiDoApp, passoAtual, prepararApp } from './ajudas.ts';

interface EscolhaDaApi {
  valor?: string;
  origem: string;
  livre?: boolean;
  justificativa?: string;
}

interface HistoriaDaApi {
  id: string;
  premissa: { valor?: string; origem: string };
  escolhas: Record<string, EscolhaDaApi>;
  personagensSimples?: { nome: string; descricao: string }[];
  elenco: string[];
  acontecimentos: { id: string; descricao: string; momento: unknown; origem: string }[];
  rascunhoDoPassoAPasso?: { passo: string; ritmo?: string; iaCriaPersonagens?: boolean };
}

test.beforeAll(async ({ request }) => {
  await prepararApp(request);
});

const campo = (page: Page, nome: string) => page.getByRole('region', { name: nome, exact: true });
const botao = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true });

async function irPara(page: Page, nome: string) {
  await botao(page, nome).click();
  expect(await passoAtual(page)).toBe(nome);
}

const passosDaBarra = (page: Page) =>
  page.getByRole('navigation', { name: 'Passos do novo conto' }).getByRole('listitem');

test('um conto planejado pelas seis rodadas, no ritmo Completo, separa o que defini do que a IA decidiu', async ({
  page,
  request,
}) => {
  const api = apiDoApp(request);
  const personagem = await api.criar<{ id: string }>('/api/personagens', {
    jeitoDeCriar: 'eu_preencho',
    campos: { nome: { valor: 'Helena Prado', origem: 'eu' } },
  });

  // Premissa, no ritmo Completo (o padrão)
  await page.goto('/nova/conto');
  await page
    .getByRole('textbox', { name: 'Sobre o que é o seu conto?' })
    .fill('Uma restauradora de quadros encontra uma carta escondida atrás de uma tela.');
  await expect(page.getByRole('radio', { name: /^Completo/ })).toBeChecked();
  await expect(passosDaBarra(page)).toHaveCount(10);
  await irPara(page, 'Conceito');

  // Conceito: uma opção minha e um "Decide por mim"
  const atmosfera = campo(page, 'Atmosfera');
  await atmosfera.getByRole('button', { name: 'Sombria', exact: true }).click();
  await expect(atmosfera.getByText('Eu defini')).toBeVisible();
  const tempoVerbal = campo(page, 'Tempo verbal');
  await tempoVerbal.getByRole('button', { name: /^Decide por mim/ }).click();
  await expect(tempoVerbal.getByText('A IA decidiu')).toBeVisible();
  await expect(tempoVerbal.getByText(/^Motivo:/)).toBeVisible();
  await irPara(page, 'Elenco');

  // Elenco: um personagem da galeria e um simples
  await page.getByRole('button', { name: 'Escolher da galeria' }).click();
  await page.getByRole('menuitem', { name: 'Helena Prado' }).click();
  await expect(page.getByText('Helena Prado entrou no elenco.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir a ficha de Helena Prado' })).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar personagem' }).click();
  await page.getByRole('textbox', { name: /^Nome/ }).fill('Tomás');
  await page.getByRole('textbox', { name: /^Descrição curta/ }).fill('58, galerista, calado');
  await irPara(page, 'Dinâmica');

  // Dinâmica: uma opção e um "Tanto faz"
  const ritmo = campo(page, 'Ritmo do romance');
  await ritmo.getByRole('button', { name: 'Slow burn', exact: true }).click();
  await expect(ritmo.getByText('Eu defini')).toBeVisible();
  const ciume = campo(page, 'Ciúme');
  await ciume.getByRole('button', { name: /^Tanto faz/ }).click();
  await expect(ciume.getByText('Tanto faz', { exact: true }).first()).toBeVisible();
  await irPara(page, 'Tom');

  // Tom: um ponto pelo clique e outro pelo teclado
  const humor = campo(page, 'Humor');
  await humor.getByRole('radio', { name: 'Pouco', exact: true }).click();
  await expect(humor.getByRole('radio', { name: 'Pouco', exact: true })).toBeChecked();
  const drama = campo(page, 'Drama');
  await drama.getByRole('radio', { name: 'Na medida', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(drama.getByRole('radio', { name: 'Bastante', exact: true })).toBeChecked();
  await expect(drama.getByText('Eu defini')).toBeVisible();

  // Fechar e reabrir a página no meio: retoma no mesmo passo, com o que escolhi
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
  await page.reload();
  expect(await passoAtual(page)).toBe('Tom');
  await expect(passosDaBarra(page)).toHaveCount(10);
  await expect(
    campo(page, 'Drama').getByRole('radio', { name: 'Bastante', exact: true }),
  ).toBeChecked();
  await irPara(page, 'Acontecimentos');

  // Acontecimentos: um à mão e as sugestões da IA (uma aceita, outra descartada)
  await page.getByRole('button', { name: 'Adicionar acontecimento' }).click();
  await page
    .getByRole('textbox', { name: 'Acontecimento 1' })
    .fill('A restauradora esconde a carta de todo mundo.');
  await expect(
    page.getByRole('group', { name: 'Quando cai o acontecimento 1' }).getByRole('button', {
      name: 'Meio',
      exact: true,
    }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Sugerir acontecimentos' }).click();
  const sugeridos = page.getByRole('region', { name: 'Acontecimentos sugeridos' });
  await expect(sugeridos.getByRole('listitem')).toHaveCount(3);
  await sugeridos
    .getByRole('button', { name: /^Aceitar/ })
    .first()
    .click();
  await expect(sugeridos.getByRole('listitem')).toHaveCount(2);
  await sugeridos
    .getByRole('button', { name: /^Descartar/ })
    .first()
    .click();
  await expect(sugeridos.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('textbox', { name: 'Acontecimento 2' })).toHaveValue(
    'Exemplo da IA de teste',
  );
  await irPara(page, 'Final');

  // Final: começa em aberto; escolho um e volto para "Deixar em aberto"
  const final = campo(page, 'Final');
  await expect(final.getByText('Em aberto', { exact: true }).first()).toBeVisible();
  await final.getByRole('button', { name: 'Agridoce', exact: true }).click();
  await expect(final.getByText('Eu defini')).toBeVisible();
  await final.getByRole('button', { name: /^Deixar em aberto/ }).click();
  await expect(final.getByText('Em aberto', { exact: true }).first()).toBeVisible();
  await irPara(page, 'Tamanho e IA');

  // Tamanho e IA: segue com o padrão
  await expect(page.getByTestId('estimativa')).toHaveText('Não gasta cota.');
  await botao(page, 'Ver o resumo').click();

  // Resumo: o que defini, o que a IA decidiu e o que fica livre
  expect(await passoAtual(page)).toBe('Resumo');
  const definido = page.getByRole('region', { name: 'O que você definiu' });
  const decidido = page.getByRole('region', { name: 'O que a IA decidiu' });
  await expect(definido).toContainText('Uma restauradora de quadros');
  await expect(definido).toContainText('Atmosfera: sombria');
  await expect(definido).toContainText('Elenco: Helena Prado');
  await expect(definido).toContainText('Personagens: Tomás');
  await expect(definido).toContainText('A restauradora esconde a carta de todo mundo. (no meio)');
  await expect(definido).toContainText('Exemplo da IA de teste (');
  await expect(definido).toContainText('Ritmo do romance: slow burn');
  await expect(definido).toContainText('Humor: pouco');
  await expect(definido).toContainText('Drama: bastante');
  await expect(definido).not.toContainText('Tempo verbal');
  await expect(decidido).toContainText('Tempo verbal');
  // O que ficou em "A IA decide" foi decidido ao entrar no Resumo
  await expect(decidido).toContainText('Gênero');
  await expect(decidido).toContainText('Tipo de conflito');
  await expect(decidido).toContainText('Romance');
  await expect(decidido).not.toContainText('Ciúme');
  await expect(page.getByText('Fica livre para a IA: ciúme.')).toBeVisible();
  await expect(page.getByText('Em aberto: final.')).toBeVisible();

  // O que ficou gravado, com a origem certa
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
  const id = /\/nova\/conto\/([a-z0-9]{8})$/.exec(page.url())?.[1] ?? '';
  const historia = await api.get<HistoriaDaApi>(`/api/historias/${id}`);
  const e = historia.escolhas;
  expect(e.atmosfera).toEqual({ valor: 'Sombria', origem: 'eu' });
  expect(e.ritmo_romance).toEqual({ valor: 'Slow burn', origem: 'eu' });
  expect(e.tom_humor).toEqual({ valor: 'Pouco', origem: 'eu' });
  expect(e.tom_drama).toEqual({ valor: 'Bastante', origem: 'eu' });
  expect(e.tempo_verbal).toMatchObject({ origem: 'ia' });
  expect(e.tempo_verbal?.valor).toBeTruthy();
  expect(e.tempo_verbal?.justificativa).toBeTruthy();
  expect(e.ciume).toEqual({ livre: true, origem: 'ia' });
  expect(e.final).toEqual({ origem: 'aberto' });
  for (const idDoCampo of ['genero', 'tipo_de_conflito', 'tom_romance', 'tom_suspense']) {
    expect(e[idDoCampo]?.origem, idDoCampo).toBe('ia');
    expect(e[idDoCampo]?.valor, idDoCampo).toBeTruthy();
  }
  expect(historia.acontecimentos).toHaveLength(2);
  expect(historia.acontecimentos.map((a) => a.origem)).toEqual(['eu', 'eu']);
  expect(historia.acontecimentos[0]?.descricao).toBe(
    'A restauradora esconde a carta de todo mundo.',
  );
  expect(historia.acontecimentos[0]?.momento).toBe('meio');
  expect(historia.elenco).toEqual([personagem.id]);
  expect(historia.personagensSimples).toEqual([
    { nome: 'Tomás', descricao: '58, galerista, calado' },
  ]);
  expect(historia.rascunhoDoPassoAPasso).toMatchObject({ passo: 'resumo', ritmo: 'completo' });
});

test('no ritmo Rápido são 4 passos e o Resumo decide todas as perguntas', async ({
  page,
  request,
}) => {
  await page.goto('/nova/conto');
  await page
    .getByRole('textbox', { name: 'Sobre o que é o seu conto?' })
    .fill('Um relojoeiro que perde a noção do tempo.');
  await page.getByRole('radio', { name: /^Rápido/ }).check();
  await expect(passosDaBarra(page)).toHaveCount(4);
  await expect(passosDaBarra(page)).toHaveText([
    /Premissa/,
    /Tamanho e IA/,
    /Resumo/,
    /Mini bíblia/,
  ]);
  await irPara(page, 'Tamanho e IA');
  await botao(page, 'Ver o resumo').click();

  expect(await passoAtual(page)).toBe('Resumo');
  const decidido = page.getByRole('region', { name: 'O que a IA decidiu' });
  await expect(decidido).toContainText('Gênero');
  await expect(decidido).toContainText('Atmosfera');
  await expect(decidido).toContainText('Ciúme');
  await expect(decidido).toContainText('Humor');
  await expect(decidido).not.toContainText('Final');
  await expect(page.getByText('Em aberto: final.')).toBeVisible();
  await expect(page.getByText('A IA cria os coadjuvantes que faltarem.')).toBeVisible();
  await expect(page.getByText(/^Fica livre para a IA/)).toHaveCount(0);

  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
  const id = /\/nova\/conto\/([a-z0-9]{8})$/.exec(page.url())?.[1] ?? '';
  const historia = await apiDoApp(request).get<HistoriaDaApi>(`/api/historias/${id}`);
  const origens = Object.entries(historia.escolhas).filter(([campoId]) => campoId !== 'final');
  expect(origens.length).toBeGreaterThan(15);
  for (const [campoId, escolha] of origens) {
    expect(escolha.origem, campoId).toBe('ia');
    expect(escolha.valor, campoId).toBeTruthy();
  }
  expect(historia.escolhas.final?.origem ?? 'aberto').toBe('aberto');
  expect(historia.rascunhoDoPassoAPasso).toMatchObject({
    passo: 'resumo',
    ritmo: 'rapido',
    iaCriaPersonagens: true,
  });
});
