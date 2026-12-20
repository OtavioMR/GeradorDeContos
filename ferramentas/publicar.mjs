// Gera a versão de uso diário em publicado/ (02_arquitetura.md, seção 11). Para experimentar sem
// tocar na versão em uso: `node ferramentas/publicar.mjs --destino <pasta> --sem-verificar`.
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const raiz = resolve(import.meta.dirname, '..');
const argumentos = process.argv.slice(2);
const indice = argumentos.indexOf('--destino');
const destino = resolve(indice >= 0 ? argumentos[indice + 1] : join(raiz, 'publicado'));

function rodar(programa, lista) {
  const fim = spawnSync(programa, lista, { cwd: raiz, stdio: 'inherit', shell: false });
  if (fim.status !== 0) {
    console.error(`Falhou: ${programa} ${lista.join(' ')}`);
    process.exit(1);
  }
}
const npm = (...lista) => rodar(process.execPath, [process.env.npm_execpath, ...lista]);

// Com o app ligado, a troca dos arquivos deixaria metade velha e metade nova.
const arquivoDaPorta = join(destino, '.servidor.json');
if (existsSync(arquivoDaPorta)) {
  const { porta } = JSON.parse(readFileSync(arquivoDaPorta, 'utf8'));
  const saude = await fetch(`http://127.0.0.1:${porta}/api/saude`)
    .then((resposta) => resposta.json())
    .catch(() => undefined);
  // Um `npm run dev` na mesma porta não conta.
  if (saude?.publicado) {
    console.error('O app está aberto. Feche as janelas, espere 5 minutos e publique de novo.');
    process.exit(1);
  }
}

if (!argumentos.includes('--sem-verificar')) npm('run', 'verificar');
if (process.env.npm_execpath) npm('run', 'build', '-w', '@gc/interface');
else if (!existsSync(join(raiz, 'app/interface/dist/index.html'))) {
  console.error('Construa a interface antes (npm run build -w @gc/interface).');
  process.exit(1);
}

mkdirSync(destino, { recursive: true });
await build({
  entryPoints: [join(raiz, 'app/servidor/src/principal.ts')],
  outfile: join(destino, 'servidor.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  define: { 'process.env.NODE_ENV': '"production"' },
  // Algumas dependências ainda usam `require`.
  banner: {
    js: "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);",
  },
  logLevel: 'warning',
});
for (const [de, para] of [
  ['app/servidor/src/pedidos/modelos', 'modelos'],
  ['app/servidor/src/exportacao/fontes', 'fontes'],
  ['app/interface/dist', 'interface'],
]) {
  rmSync(join(destino, para), { recursive: true, force: true });
  cpSync(join(raiz, de), join(destino, para), { recursive: true });
}
copyFileSync(join(raiz, 'guia_de_preferencias_para_fics.md'), join(destino, 'guia-inicial.md'));
rodar('powershell.exe', [
  '-NoProfile',
  '-ExecutionPolicy',
  'Bypass',
  '-File',
  join(raiz, 'app/lancador/compilar.ps1'),
  '-Destino',
  destino,
]);
console.log(`Publicado em ${destino}`);
