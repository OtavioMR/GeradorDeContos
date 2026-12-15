// npm run amostras: grava de novo as saídas REAIS do `claude` e do `agy`, usadas nos testes dos leitores.
// Gasta um pouco de cota (3 chamadas pequenas: duas ao Claude Haiku e uma ao Gemini Neon, no esforço
// mais baixo). Use depois de atualizar um dos programas. Só grava se TODAS as chamadas derem certo.
//
// Rode com: npm run amostras
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const destinos = [
  join(raiz, 'planejamento', 'amostras', 'saidas_dos_programas'),
  join(raiz, 'app', 'servidor', 'src', 'testes', 'amostras'),
];

const { argumentosDoClaude } = await import('../app/servidor/src/ia/claude.ts');
const { argumentosDoAgy, entradaDoAgy } = await import('../app/servidor/src/ia/agy.ts');
const { ambienteSemChaveDeApi, localizarPrograma } =
  await import('../app/servidor/src/ia/ambiente.ts');
const { rodarComandoCurto, rodarProcesso } = await import('../app/servidor/src/ia/processo.ts');
const { PADRAO_DE_ID_DE_CONVERSA } = await import('../app/servidor/src/ia/leitorDoAgy.ts');

const pasta = await fs.mkdtemp(join(tmpdir(), 'gc-amostras-'));
const vazia = join(pasta, 'vazia');
await fs.mkdir(vazia);
const env = ambienteSemChaveDeApi();
const novas = new Map();

const claude = localizarPrograma('claude');
const agy = localizarPrograma('agy');
if (!claude || !agy) {
  console.error('Preciso do claude e do agy instalados para gravar as amostras.');
  process.exit(1);
}

const PEDIDO_DE_TEXTO = 'Escreva duas frases sobre uma garota esperando na chuva, numa calçada.';
const SISTEMA = 'Você escreve ficção em português do Brasil. Responda só com o texto pedido.';
const limites = { totalMs: 180_000, semSaidaMs: 120_000 };

async function chamarClaude(nome, extra) {
  const chamada = {
    modelo: 'haiku',
    sistema: SISTEMA,
    mensagem: PEDIDO_DE_TEXTO,
    limites,
    pastaDoTrabalho: pasta,
    ...extra,
  };
  const arquivoDeSistema = join(pasta, `${nome}-sistema.txt`);
  await fs.writeFile(arquivoDeSistema, chamada.sistema, 'utf8');
  const linhas = [];
  const resultado = await rodarProcesso({
    executavel: claude,
    argumentos: argumentosDoClaude(chamada, arquivoDeSistema),
    entrada: chamada.mensagem,
    cwd: vazia,
    env,
    limites,
    aoLinha: (linha) => linhas.push(linha),
  });
  if (resultado.motivo !== 'fim' || !linhas.some((linha) => linha.includes('"type":"result"'))) {
    throw new Error(`O claude não terminou (${resultado.motivo}). ${resultado.stderr}`);
  }
  novas.set(`${nome}.jsonl`, `${linhas.join('\n')}\n`);
  console.log(`claude: ${nome}, ${linhas.length} linhas`);
}

async function chamarAgy(nome, extra) {
  const chamada = {
    modelo: 'gemini-4-neon-low',
    sistema: SISTEMA,
    mensagem: PEDIDO_DE_TEXTO,
    limites,
    pastaDoTrabalho: pasta,
    ...extra,
  };
  const linhas = [];
  const resultado = await rodarProcesso({
    executavel: agy,
    argumentos: argumentosDoAgy(chamada),
    entrada: entradaDoAgy(chamada),
    cwd: vazia,
    env,
    limites,
    aoLinha: (linha) => linhas.push(linha),
  });
  const id = linhas
    .map((linha) => /"conversation_id":"([^"]+)"/.exec(linha)?.[1])
    .find((valor) => valor !== undefined);
  try {
    if (
      resultado.motivo !== 'fim' ||
      !linhas.some((linha) => linha.startsWith('{"event":"result"'))
    ) {
      throw new Error(`O agy não terminou (${resultado.motivo}). ${resultado.stderr}`);
    }
    novas.set(`${nome}.jsonl`, `${linhas.join('\n')}\n`);
    console.log(`agy: ${nome}, ${linhas.length} linhas`);
  } finally {
    // Só a conversa que esta chamada criou, pelo id.
    if (id && PADRAO_DE_ID_DE_CONVERSA.test(id)) {
      await rodarComandoCurto(agy, ['conversations', 'clean', id, '--yes'], { cwd: vazia, env });
      console.log(`agy: conversa ${id} apagada`);
    }
  }
}

try {
  // Comandos que não gastam cota
  const uso = await rodarComandoCurto(agy, ['usage'], { cwd: vazia, env });
  novas.set('agy_usage.txt', `${uso.texto}\n`);
  const modelos = await rodarComandoCurto(agy, ['models'], { cwd: vazia, env });
  novas.set('agy_models.txt', `${modelos.texto}\n`);

  await chamarClaude('claude_texto_ao_vivo', {});
  await chamarClaude('claude_resposta_estruturada', {
    mensagem: 'Sugira 3 títulos para um conto sobre uma garota esperando na chuva.',
    esquema: {
      type: 'object',
      properties: {
        titulos: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 },
      },
      required: ['titulos'],
    },
  });
  await chamarAgy('agy_texto_ao_vivo', {});
  await chamarAgy('agy_resposta_estruturada', {
    mensagem: 'Sugira 3 títulos para um conto sobre uma garota esperando na chuva.',
    esquema: {
      type: 'object',
      properties: {
        titulos: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 },
      },
      required: ['titulos'],
    },
  });

  for (const destino of destinos) {
    await fs.mkdir(destino, { recursive: true });
    for (const [arquivo, conteudo] of novas)
      await fs.writeFile(join(destino, arquivo), conteudo, 'utf8');
  }
  console.log(`\nPronto: ${novas.size} arquivos gravados em:\n  ${destinos.join('\n  ')}`);
  console.log('Rode "npm test" para conferir se os leitores ainda entendem as saídas novas.');
} catch (erro) {
  console.error(`\nNão gravei nada: ${erro instanceof Error ? erro.message : String(erro)}`);
  process.exitCode = 1;
} finally {
  await fs.rm(pasta, { recursive: true, force: true });
}
