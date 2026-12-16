import { randomBytes } from 'node:crypto';
import { appendFileSync, promises as fs } from 'node:fs';
import { join, resolve } from 'node:path';
import { VERSAO_DO_APP } from '@gc/compartilhado';
import { ErroDePastaOcupada, ErroDePastaProtegida } from './armazem/erros.ts';
import { prepararPasta, resolverPastaDeDados } from './armazem/pasta.ts';
import { adquirirTrava } from './armazem/trava.ts';
import { criarLog, limparLogsAntigos } from './registros/log.ts';
import { copiaDiaria } from './backup/copias.ts';
import { lerConfig } from './dominio/config.ts';
import { msPorTrechoParecidoComOSonnet } from './ia/falso.ts';
import { criarServidor } from './servidor.ts';

const PORTA_INICIAL = 4317;
const PORTA_FINAL = 4327;

async function iniciar(): Promise<void> {
  const producao = process.env.NODE_ENV === 'production';
  const pastaDoApp = resolve(process.env.GC_PASTA_DO_APP ?? process.cwd());

  // 1. Onde ficam os dados. No desenvolvimento, só a .dados-dev (ou a pasta de GC_DADOS).
  const localJson = await fs
    .readFile(join(pastaDoApp, 'local.json'), 'utf8')
    .then((texto) => (JSON.parse(texto) as { pastaDeDados?: string }).pastaDeDados)
    .catch(() => undefined);
  const pastaDeDados = resolverPastaDeDados({
    variavel: process.env.GC_DADOS,
    producao,
    pastaDoApp,
    pastaDoLocalJson: localJson,
  });
  const { caminhos, primeiraExecucao } = await prepararPasta(pastaDeDados);

  // 2. Trava: dois servidores na mesma pasta não podem existir.
  const trava = await adquirirTrava(pastaDeDados);

  const log = criarLog(caminhos.registros, !producao || process.env.GC_LOG_NO_TERMINAL === '1');
  await limparLogsAntigos(caminhos.registros);
  log.info({ pastaDeDados, primeiraExecucao, versao: VERSAO_DO_APP }, 'servidor iniciando');

  // 3. (Quando houver um formato novo) migrações. A cópia diária, os trabalhos interrompidos e a
  //    detecção das IAs acontecem depois, mais abaixo.

  // 4. Chave desta execução. No desenvolvimento ela vem de fora, para o Vite poder usar a mesma.
  const chave = process.env.GC_CHAVE ?? randomBytes(24).toString('base64url');

  let portaAtual = 0;
  const desligarSemEspera = process.env.GC_DESLIGAMENTO_AUTOMATICO === '0';
  const esperaEmTeste = Number(process.env.GC_DESLIGAR_APOS_MS);
  const arquivoDaPorta = join(pastaDoApp, '.servidor.json');

  let desligando = false;
  const desligar = async (motivo: string): Promise<void> => {
    if (desligando) return;
    desligando = true;
    log.info({ motivo }, 'servidor desligando');
    try {
      criado.desligamento.parar();
      // Derruba os programas de IA e guarda o texto que já chegou; ao ligar, viram "interrompido".
      await criado.contexto.fila.encerrar();
      criado.contexto.ia.parar();
      criado.contexto.eventos.encerrar();
      await criado.app.close();
    } finally {
      await fs.rm(arquivoDaPorta, { force: true });
      await trava.liberar();
      log.flush();
      process.exit(0);
    }
  };

  const criado = await criarServidor({
    caminhos,
    chave,
    porta: () => portaAtual,
    ...(producao || process.env.GC_INTERFACE
      ? { pastaDaInterface: resolve(process.env.GC_INTERFACE ?? join(pastaDoApp, 'interface')) }
      : {}),
    esperaDeDesligamentoMs: desligarSemEspera
      ? false
      : Number.isFinite(esperaEmTeste) && esperaEmTeste > 0
        ? esperaEmTeste
        : undefined,
    aoDesligar: () => void desligar('sem janelas abertas'),
    logger: log,
    primeiraExecucao,
    // O guia de preferências: no app publicado vem como `guia-inicial.md`, ao lado do app; no
    // desenvolvimento, é o arquivo da raiz do projeto (o servidor roda de dentro de app/servidor).
    guiaInicial: producao
      ? join(pastaDoApp, 'guia-inicial.md')
      : resolve(import.meta.dirname, '../../../guia_de_preferencias_para_fics.md'),
    // A IA de teste só existe fora do app publicado, e imita a velocidade do Sonnet.
    desenvolvimento: !producao,
    falso: { msPorTrecho: Number(process.env.GC_FALSO_MS ?? msPorTrechoParecidoComOSonnet()) },
  });

  // Trabalhos que estavam rodando viram "interrompido"; os que esperavam a vez voltam para a fila.
  await criado.contexto.fila.recuperar();

  // 5. Porta: de 4317 a 4327 (ou a fixa de GC_PORTA, no desenvolvimento).
  const portas = process.env.GC_PORTA
    ? [Number(process.env.GC_PORTA)]
    : Array.from({ length: PORTA_FINAL - PORTA_INICIAL + 1 }, (_, i) => PORTA_INICIAL + i);
  let ligou = false;
  for (const porta of portas) {
    portaAtual = porta;
    try {
      await criado.app.listen({ host: '127.0.0.1', port: porta });
      ligou = true;
      break;
    } catch (erro) {
      if ((erro as { code?: string }).code !== 'EADDRINUSE') throw erro;
    }
  }
  if (!ligou) throw new Error(`Nenhuma porta livre entre ${PORTA_INICIAL} e ${PORTA_FINAL}.`);

  await fs.writeFile(arquivoDaPorta, JSON.stringify({ porta: portaAtual, pid: process.pid }));
  criado.desligamento.reavaliar();
  // A cópia de segurança do dia, sem atrasar a abertura.
  void lerConfig(caminhos)
    .then(async (config) => {
      if (!config.dados.backupDiario) return;
      const nome = await copiaDiaria(caminhos, config.dados.manterBackups);
      if (nome) log.info({ nome }, 'cópia de segurança criada');
    })
    .catch((erro: unknown) => log.warn({ erro: String(erro) }, 'não consegui fazer a cópia'));
  // Detecta o claude e o agy em segundo plano, sem atrasar a abertura.
  void criado.contexto.ia
    .detectar()
    .then(() =>
      criado.contexto.ia.iniciarConsultasPeriodicas(() => criado.contexto.eventos.quantidade),
    )
    .catch((erro: unknown) => log.warn({ erro: String(erro) }, 'não consegui detectar as IAs'));
  log.info({ porta: portaAtual }, 'servidor pronto');
  console.log(`Gerador de Contos: servidor pronto em http://127.0.0.1:${portaAtual}/`);

  process.on('SIGINT', () => void desligar('SIGINT'));
  process.on('SIGTERM', () => void desligar('SIGTERM'));
}

iniciar().catch((erro: unknown) => {
  if (erro instanceof ErroDePastaOcupada || erro instanceof ErroDePastaProtegida) {
    console.error(erro.message);
  } else {
    console.error(erro);
  }
  // No app publicado não há terminal: o motivo fica num arquivo, ao lado do lançador.
  if (process.env.NODE_ENV === 'production') {
    appendFileSync('erro.log', `${new Date().toISOString()} ${String(erro)}\n`);
  }
  process.exit(1);
});
