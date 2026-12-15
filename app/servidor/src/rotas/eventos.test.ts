import { afterEach, describe, expect, it } from 'vitest';
import { CHAVE_DE_TESTE, criarAmbiente, type AmbienteDeTeste } from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste | undefined;
afterEach(async () => {
  await ambiente?.fechar();
  ambiente = undefined;
});

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function ligar(esperaDeDesligamentoMs?: number) {
  let porta = 0;
  const desligou = { vezes: 0 };
  ambiente = await criarAmbiente({
    porta: () => porta,
    ...(esperaDeDesligamentoMs === undefined ? {} : { esperaDeDesligamentoMs }),
    aoDesligar: () => desligou.vezes++,
  });
  await ambiente.app.listen({ host: '127.0.0.1', port: 0 });
  porta = (ambiente.app.server.address() as { port: number }).port;
  return { porta, desligou, url: `http://127.0.0.1:${porta}` };
}

async function lerPrimeiroEvento(resposta: Response, manterAberta = false): Promise<string> {
  const leitor = resposta.body!.getReader() as ReadableStreamDefaultReader<Uint8Array>;
  const decodificador = new TextDecoder();
  let texto = '';
  while (!texto.includes('event: ola')) {
    const { value, done } = await leitor.read();
    if (done) break;
    texto += decodificador.decode(value);
    if (texto.includes('data: ') && texto.includes('\n\n', texto.indexOf('event: ola'))) break;
  }
  if (manterAberta) leitor.releaseLock();
  else void leitor.cancel();
  return texto;
}

describe('/api/eventos', () => {
  it('sem a chave, é recusado', async () => {
    const { url, porta } = await ligar();
    const resposta = await fetch(`${url}/api/eventos`, { headers: { host: `127.0.0.1:${porta}` } });
    expect(resposta.status).toBe(401);
  });

  it('com a chave na URL (o EventSource não aceita cabeçalhos), manda o evento "ola"', async () => {
    const { url } = await ligar();
    const controle = new AbortController();
    const resposta = await fetch(`${url}/api/eventos?chave=${CHAVE_DE_TESTE}`, {
      signal: controle.signal,
    });
    expect(resposta.status).toBe(200);
    expect(resposta.headers.get('content-type')).toContain('text/event-stream');
    expect(resposta.headers.get('content-security-policy')).toContain("default-src 'self'");
    const texto = await lerPrimeiroEvento(resposta);
    expect(texto).toContain('event: ola');
    expect(texto).toContain('"trabalhosAtivos":0');
    controle.abort();
  });

  it('com Origin de outro site, é recusado mesmo com a chave', async () => {
    const { url } = await ligar();
    const resposta = await fetch(`${url}/api/eventos?chave=${CHAVE_DE_TESTE}`, {
      headers: { origin: 'https://site-malicioso.example' },
    });
    expect(resposta.status).toBe(403);
  });

  it('a janela conectada impede o desligamento; sem janela, desliga', async () => {
    const { url, desligou } = await ligar(150);
    ambiente!.desligamento.reavaliar();

    const controle = new AbortController();
    const resposta = await fetch(`${url}/api/eventos?chave=${CHAVE_DE_TESTE}`, {
      signal: controle.signal,
    });
    await lerPrimeiroEvento(resposta, true);
    await esperar(400);
    expect(ambiente!.contexto.eventos.quantidade).toBe(1);
    expect(desligou.vezes).toBe(0);

    controle.abort();
    await esperar(500);
    expect(ambiente!.contexto.eventos.quantidade).toBe(0);
    expect(desligou.vezes).toBe(1);
  });

  it('dados-alterados chega a todas as janelas quando a configuração muda', async () => {
    const { url, porta } = await ligar();
    const controle = new AbortController();
    const resposta = await fetch(`${url}/api/eventos?chave=${CHAVE_DE_TESTE}`, {
      signal: controle.signal,
    });
    const leitor = resposta.body!.getReader() as ReadableStreamDefaultReader<Uint8Array>;
    const decodificador = new TextDecoder();
    await leitor.read(); // retry + ola

    await fetch(`${url}/api/config`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        'x-chave': CHAVE_DE_TESTE,
        host: `127.0.0.1:${porta}`,
      },
      body: JSON.stringify({ aparencia: { tema: 'claro' } }),
    });

    let texto = '';
    for (let i = 0; i < 5 && !texto.includes('dados-alterados'); i++) {
      const { value } = await leitor.read();
      texto += decodificador.decode(value);
    }
    expect(texto).toContain('event: dados-alterados');
    expect(texto).toContain('"tipo":"config"');
    controle.abort();
  });
});
