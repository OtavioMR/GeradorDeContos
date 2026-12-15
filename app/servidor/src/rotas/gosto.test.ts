import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  Config,
  ErroDaApi,
  REGRAS_INICIAIS,
  RespostaDeBoasVindas,
  RespostaDoGuia,
  RespostaDeRegras,
  RegraRapida,
} from '@gc/compartilhado';
import { lerGuia, lerRegras } from '../dominio/gosto.ts';
import { montarPedido } from '../pedidos/montador.ts';
import {
  cabecalhosValidos,
  criarAmbiente,
  pastaTemporaria,
  removerPasta,
  type AmbienteDeTeste,
} from '../testes/ajudas.ts';

let ambiente: AmbienteDeTeste;
let pastaDoGuia: string;
const TEXTO_DO_GUIA = '# Meu gosto\n\n## 1. O que eu gosto\nRomances que demoram a acontecer.\n';

beforeEach(async () => {
  pastaDoGuia = await pastaTemporaria('gc-guia-');
  await fs.writeFile(join(pastaDoGuia, 'guia.md'), TEXTO_DO_GUIA);
  ambiente = await criarAmbiente({ guiaInicial: join(pastaDoGuia, 'guia.md') });
});
afterEach(async () => {
  await ambiente.fechar();
  await removerPasta(pastaDoGuia);
});

const pedir = (metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, corpo?: object) =>
  ambiente.app.inject({
    method: metodo,
    url,
    headers: cabecalhosValidos,
    ...(corpo ? { payload: corpo } : {}),
  });

describe('boas-vindas', () => {
  it('pasta nova: ainda não concluída, e o guia do app está disponível para copiar', async () => {
    const situacao = RespostaDeBoasVindas.parse((await pedir('GET', '/api/boas-vindas')).json());
    expect(situacao.concluida).toBe(false);
    expect(situacao.pastaDeDados).toBe(ambiente.pasta);
    expect(situacao.guia).toEqual({
      existe: false,
      caracteres: 0,
      inicialDisponivel: true,
      inicialCaracteres: TEXTO_DO_GUIA.length,
    });
  });

  it('concluir com o guia: copia o guia, traz as regras sugeridas e lembra do fim', async () => {
    const resposta = await pedir('POST', '/api/boas-vindas/concluir', { usarGuia: true });
    expect(resposta.statusCode).toBe(200);
    const config = Config.parse(resposta.json());
    expect(config.boasVindasConcluidaEm).toBeDefined();
    expect(Object.keys(config.ia.avisoDePrivacidadeVisto).sort()).toEqual(['agy', 'claude']);

    expect(await lerGuia(ambiente.contexto.caminhos)).toBe(TEXTO_DO_GUIA);
    const regras = await lerRegras(ambiente.contexto.caminhos);
    expect(regras).toHaveLength(REGRAS_INICIAIS.length);
    expect(regras.every((r) => r.ativa && r.origem === 'sugestao-inicial')).toBe(true);

    const depois = RespostaDeBoasVindas.parse((await pedir('GET', '/api/boas-vindas')).json());
    expect(depois.concluida).toBe(true);
    expect(depois.guia.existe).toBe(true);
  });

  it('concluir sem o guia: não copia o guia, mas as regras sugeridas entram', async () => {
    await pedir('POST', '/api/boas-vindas/concluir', { usarGuia: false });
    expect(await lerGuia(ambiente.contexto.caminhos)).toBe('');
    expect(await lerRegras(ambiente.contexto.caminhos)).toHaveLength(REGRAS_INICIAIS.length);
  });

  it('repetir não estraga nada: guia editado e regras apagadas continuam como estão', async () => {
    await pedir('POST', '/api/boas-vindas/concluir', { usarGuia: true });
    const { versao } = RespostaDoGuia.parse((await pedir('GET', '/api/gosto/guia')).json());
    await pedir('PUT', '/api/gosto/guia', { texto: 'Editado por mim', versao });
    const regras = await lerRegras(ambiente.contexto.caminhos);
    await pedir('DELETE', `/api/gosto/regras/${regras[0]!.id}`);

    await pedir('POST', '/api/boas-vindas/concluir', { usarGuia: true });
    expect(await lerGuia(ambiente.contexto.caminhos)).toBe('Editado por mim');
    expect(await lerRegras(ambiente.contexto.caminhos)).toHaveLength(REGRAS_INICIAIS.length - 1);
  });

  it('sem o guia do app (instalação sem ele), a tela sabe e nada quebra', async () => {
    const outro = await criarAmbiente();
    try {
      const situacao = RespostaDeBoasVindas.parse(
        (
          await outro.app.inject({
            method: 'GET',
            url: '/api/boas-vindas',
            headers: cabecalhosValidos,
          })
        ).json(),
      );
      expect(situacao.guia.inicialDisponivel).toBe(false);
    } finally {
      await outro.fechar();
    }
  });
});

describe('guia', () => {
  it('pasta nova: guia vazio', async () => {
    const guia = RespostaDoGuia.parse((await pedir('GET', '/api/gosto/guia')).json());
    expect(guia.texto).toBe('');
  });

  it('grava, lê de novo e sobrevive a "fechar e abrir" (outro servidor, mesma pasta)', async () => {
    const lido = RespostaDoGuia.parse((await pedir('GET', '/api/gosto/guia')).json());
    const resposta = await pedir('PUT', '/api/gosto/guia', {
      texto: 'Com acentuação: ção',
      versao: lido.versao,
    });
    expect(resposta.statusCode).toBe(200);
    const gravado = RespostaDoGuia.parse(resposta.json());
    expect(gravado.versao).not.toBe(lido.versao);

    expect(await fs.readFile(ambiente.contexto.caminhos.guia, 'utf8')).toBe('Com acentuação: ção');
    expect(RespostaDoGuia.parse((await pedir('GET', '/api/gosto/guia')).json())).toEqual(gravado);
  });

  it('a versão que a tela leu continua valendo para a gravação seguinte', async () => {
    const lido = RespostaDoGuia.parse((await pedir('GET', '/api/gosto/guia')).json());
    const primeira = RespostaDoGuia.parse(
      (await pedir('PUT', '/api/gosto/guia', { texto: 'um', versao: lido.versao })).json(),
    );
    const segunda = await pedir('PUT', '/api/gosto/guia', {
      texto: 'dois',
      versao: primeira.versao,
    });
    expect(segunda.statusCode).toBe(200);
  });

  it('gravar com base num texto antigo (outra janela editou) dá CONFLITO e não grava', async () => {
    const lido = RespostaDoGuia.parse((await pedir('GET', '/api/gosto/guia')).json());
    await pedir('PUT', '/api/gosto/guia', { texto: 'da outra janela', versao: lido.versao });

    const resposta = await pedir('PUT', '/api/gosto/guia', {
      texto: 'da minha',
      versao: lido.versao,
    });
    expect(resposta.statusCode).toBe(409);
    expect(ErroDaApi.parse(resposta.json()).erro.codigo).toBe('CONFLITO');
    expect(await lerGuia(ambiente.contexto.caminhos)).toBe('da outra janela');
  });

  it('o guia entra no pedido da IA, inteiro', async () => {
    const lido = RespostaDoGuia.parse((await pedir('GET', '/api/gosto/guia')).json());
    await pedir('PUT', '/api/gosto/guia', { texto: TEXTO_DO_GUIA, versao: lido.versao });
    const pedido = await montarPedido({
      tarefa: 'testar_ia',
      guia: await lerGuia(ambiente.contexto.caminhos),
      regras: [],
    });
    expect(pedido.sistema).toContain('Romances que demoram a acontecer.');
  });
});

describe('regras rápidas', () => {
  it('cria, lista, muda e desativa', async () => {
    const criada = RegraRapida.parse(
      (
        await pedir('POST', '/api/gosto/regras', {
          texto: ' Nunca descrever roupa em lista ',
          tipo: 'evitar',
        })
      ).json(),
    );
    expect(criada).toMatchObject({
      texto: 'Nunca descrever roupa em lista',
      tipo: 'evitar',
      ativa: true,
      origem: 'eu',
    });

    const mudada = RegraRapida.parse(
      (
        await pedir('PATCH', `/api/gosto/regras/${criada.id}`, { ativa: false, tipo: 'fazer' })
      ).json(),
    );
    expect(mudada).toMatchObject({ ativa: false, tipo: 'fazer' });
    const lista = RespostaDeRegras.parse((await pedir('GET', '/api/gosto/regras')).json());
    expect(lista).toEqual([mudada]);
  });

  it('desativar uma regra tira ela do pedido; ativar de novo traz de volta', async () => {
    await pedir('POST', '/api/boas-vindas/concluir', { usarGuia: false });
    const [regra] = await lerRegras(ambiente.contexto.caminhos);
    const montar = async () =>
      (
        await montarPedido({
          tarefa: 'testar_ia',
          guia: '',
          regras: await lerRegras(ambiente.contexto.caminhos),
        })
      ).sistema;

    expect(await montar()).toContain(regra!.texto);
    await pedir('PATCH', `/api/gosto/regras/${regra!.id}`, { ativa: false });
    expect(await montar()).not.toContain(regra!.texto);
    await pedir('PATCH', `/api/gosto/regras/${regra!.id}`, { ativa: true });
    expect(await montar()).toContain(regra!.texto);
  });

  it('apagar vai para a lixeira e Desfazer traz a regra de volta, igual', async () => {
    const criada = RegraRapida.parse(
      (
        await pedir('POST', '/api/gosto/regras', { texto: 'Evitar clichês', tipo: 'evitar' })
      ).json(),
    );
    expect((await pedir('DELETE', `/api/gosto/regras/${criada.id}`)).statusCode).toBe(200);
    expect(await lerRegras(ambiente.contexto.caminhos)).toEqual([]);
    await expect(
      fs.stat(join(ambiente.pasta, 'lixeira', 'regras', `${criada.id}.json`)),
    ).resolves.toBeTruthy();

    const volta = await pedir('POST', `/api/gosto/regras/${criada.id}/restaurar`);
    expect(volta.statusCode).toBe(200);
    expect(await lerRegras(ambiente.contexto.caminhos)).toEqual([criada]);
    expect((await pedir('POST', `/api/gosto/regras/${criada.id}/restaurar`)).statusCode).toBe(404);
  });

  it('recusa regra vazia, tipo inválido e regra que não existe', async () => {
    expect(
      (await pedir('POST', '/api/gosto/regras', { texto: '   ', tipo: 'fazer' })).statusCode,
    ).toBe(400);
    expect(
      (await pedir('POST', '/api/gosto/regras', { texto: 'x', tipo: 'talvez' })).statusCode,
    ).toBe(400);
    expect((await pedir('PATCH', '/api/gosto/regras/abcdefgh', { ativa: false })).statusCode).toBe(
      404,
    );
    expect((await pedir('DELETE', '/api/gosto/regras/abcdefgh')).statusCode).toBe(404);
    expect((await pedir('DELETE', '/api/gosto/regras/..%2f..')).statusCode).toBe(404);
  });

  it('exige a chave de segurança', async () => {
    const resposta = await ambiente.app.inject({
      method: 'GET',
      url: '/api/gosto/regras',
      headers: { host: cabecalhosValidos.host },
    });
    expect(resposta.statusCode).toBe(401);
  });
});
