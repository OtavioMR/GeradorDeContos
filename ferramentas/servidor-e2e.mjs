// Liga o servidor para o `npm run e2e`: pasta de dados nova e temporária, a interface já
// construída e a IA de teste (provedor falso). Nunca toca nas histórias reais nem em `.dados-dev`.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const porta = process.env.GC_PORTA_E2E ?? '4390';
// A pasta de dados fica dentro da pasta temporária e só nasce quando o servidor liga: assim a
// primeira execução é de verdade (a pasta não existia). A pasta do app guarda o `.servidor.json`.
// O Playwright derruba este processo sem aviso no Windows, então a limpeza do fim pode não rodar:
// ao ligar, apaga as pastas temporárias antigas (mais de uma hora) de execuções anteriores.
for (const nome of readdirSync(tmpdir())) {
  const pasta = join(tmpdir(), nome);
  try {
    if (nome.startsWith('gc-e2e-') && Date.now() - statSync(pasta).mtimeMs > 3_600_000) {
      rmSync(pasta, { recursive: true, force: true });
    }
  } catch {
    // Em uso por outro processo: fica para a próxima.
  }
}
const temporaria = mkdtempSync(join(tmpdir(), 'gc-e2e-'));

const ambiente = {
  ...process.env,
  NODE_ENV: 'development',
  GC_DADOS: join(temporaria, 'dados'),
  GC_PASTA_DO_APP: temporaria,
  GC_INTERFACE: join(raiz, 'app/interface/dist'),
  GC_CHAVE: randomBytes(24).toString('base64url'),
  GC_PORTA: porta,
  GC_DESLIGAMENTO_AUTOMATICO: '0',
  // A IA de teste responde na hora: o fluxo todo leva segundos
  GC_FALSO_MS: '0',
};
delete ambiente.ANTHROPIC_API_KEY;

const servidor = spawn(
  process.execPath,
  [join(raiz, 'node_modules/tsx/dist/cli.mjs'), 'src/principal.ts'],
  { cwd: join(raiz, 'app/servidor'), env: ambiente, stdio: 'inherit', shell: false },
);

let encerrando = false;
function encerrar(codigo = 0) {
  if (encerrando) return;
  encerrando = true;
  if (servidor.pid && servidor.exitCode === null) {
    spawnSync('taskkill', ['/pid', String(servidor.pid), '/T', '/F'], { stdio: 'ignore' });
  }
  rmSync(temporaria, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  process.exit(codigo);
}
servidor.on('exit', (codigo) => encerrar(codigo ?? 0));
process.on('SIGINT', () => encerrar(0));
process.on('SIGTERM', () => encerrar(0));
