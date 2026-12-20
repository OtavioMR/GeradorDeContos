import { expect, type APIRequestContext, type Page } from '@playwright/test';

/** A chave de segurança que o servidor escreve na página inicial. */
async function lerChave(request: APIRequestContext): Promise<string> {
  const html = await (await request.get('/')).text();
  const achada = /<meta name="gc-chave" content="([^"]+)"/.exec(html);
  if (!achada?.[1]) throw new Error('A página não trouxe a chave de segurança.');
  return achada[1];
}

/** Pedidos diretos à API, como a própria janela do app faria. */
export function apiDoApp(request: APIRequestContext) {
  let chave: string | undefined;
  const cabecalhos = async () => ({ 'x-chave': (chave ??= await lerChave(request)) });
  return {
    async get<T>(caminho: string): Promise<T> {
      const resposta = await request.get(caminho, { headers: await cabecalhos() });
      expect(resposta.ok(), `GET ${caminho}`).toBe(true);
      return (await resposta.json()) as T;
    },
    /** Cria algo (POST) e devolve o que o servidor respondeu. */
    async criar<T>(caminho: string, dados: object): Promise<T> {
      const resposta = await request.post(caminho, { headers: await cabecalhos(), data: dados });
      expect(resposta.ok(), `POST ${caminho}`).toBe(true);
      return (await resposta.json()) as T;
    },
    async enviar(metodo: 'post' | 'patch' | 'put', caminho: string, dados: object): Promise<void> {
      const resposta = await request[metodo](caminho, { headers: await cabecalhos(), data: dados });
      expect(resposta.ok(), `${metodo.toUpperCase()} ${caminho}`).toBe(true);
    },
  };
}

/**
 * Deixa o app pronto para o fluxo: termina as boas-vindas (sem copiar o guia) e põe a IA de
 * teste em todos os grupos de tarefa, para nada chamar o Claude de verdade.
 */
export async function prepararApp(request: APIRequestContext): Promise<void> {
  const api = apiDoApp(request);
  await api.enviar('post', '/api/boas-vindas/concluir', { usarGuia: false });
  const falso = 'falso';
  await api.enviar('patch', '/api/config', {
    ia: {
      porGrupo: {
        escrita: falso,
        planejamento: falso,
        leves: falso,
        continuidade: falso,
        revisao: falso,
      },
    },
  });
}

/** O passo do "Novo conto" ou "Nova série" em que a tela está (o item marcado como atual). */
export async function passoAtual(page: Page, rotulo = 'Passos do novo conto'): Promise<string> {
  const atual = page.getByRole('navigation', { name: rotulo }).locator('[aria-current="step"]');
  // Os dois primeiros textos são o número e o nome do passo
  return (await atual.locator('span').nth(1).innerText()).trim();
}

/** Fotos das telas nos dois temas, só quando peço (GC_FOTOS=pasta). */
export async function foto(page: Page, nome: string): Promise<void> {
  const pasta = process.env.GC_FOTOS;
  if (!pasta) return;
  for (const tema of ['escuro', 'claro']) {
    await page.evaluate((t) => (document.documentElement.dataset.tema = t), tema);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${pasta}/${nome}-${tema}.png` });
  }
}
