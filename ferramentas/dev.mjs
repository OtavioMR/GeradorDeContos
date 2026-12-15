// npm run dev: liga o servidor (recarrega sozinho) e a interface (Vite) com os dados de TESTE.
// Nunca usa a pasta de histórias real: os dados ficam em .dados-dev/.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const chave = randomBytes(24).toString('base64url');

const ambiente = {
  ...process.env,
  NODE_ENV: 'development',
  GC_DADOS: process.env.GC_DADOS ?? join(raiz, '.dados-dev'),
  GC_CHAVE: chave,
  GC_PORTA: process.env.GC_PORTA ?? '4317',
  // No desenvolvimento o servidor não se desliga sozinho quando a janela fecha
  GC_DESLIGAMENTO_AUTOMATICO: '0',
};
// Regra do projeto: nunca uma chave de API no ambiente dos programas
delete ambiente.ANTHROPIC_API_KEY;

const filhos = [];

function ligar(nome, comando, args, cwd) {
  const filho = spawn(process.execPath, [comando, ...args], {
    cwd,
    env: ambiente,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: false,
  });
  const escrever = (fluxo) => (dados) => {
    for (const linha of String(dados).split(/\r?\n/)) {
      if (linha.trim()) fluxo.write(`[${nome}] ${linha}\n`);
    }
  };
  filho.stdout.on('data', escrever(process.stdout));
  filho.stderr.on('data', escrever(process.stderr));
  filho.on('exit', (codigo) => {
    console.log(`[${nome}] encerrou (código ${codigo ?? 'sinal'})`);
    encerrar(codigo ?? 0);
  });
  filhos.push(filho);
}

let encerrando = false;
function encerrar(codigo = 0) {
  if (encerrando) return;
  encerrando = true;
  for (const filho of filhos) {
    if (filho.pid && filho.exitCode === null) {
      // No Windows, derruba a árvore inteira (o tsx watch tem um processo filho)
      spawnSync('taskkill', ['/pid', String(filho.pid), '/T', '/F'], { stdio: 'ignore' });
    }
  }
  process.exit(codigo);
}
process.on('SIGINT', () => encerrar(0));
process.on('SIGTERM', () => encerrar(0));

console.log(`Dados de teste: ${ambiente.GC_DADOS}`);
ligar(
  'servidor',
  join(raiz, 'node_modules/tsx/dist/cli.mjs'),
  ['watch', 'src/principal.ts'],
  join(raiz, 'app/servidor'),
);
ligar('interface', join(raiz, 'node_modules/vite/bin/vite.js'), [], join(raiz, 'app/interface'));
console.log('Interface: http://127.0.0.1:5173/');
