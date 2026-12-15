import { defineConfig } from '@playwright/test';

const porta = process.env.GC_PORTA_E2E ?? '4390';
const endereco = `http://127.0.0.1:${porta}`;

/**
 * Fluxos completos no Edge, com a IA de teste (o provedor falso). `npm run e2e` constrói a
 * interface e liga o servidor (`ferramentas/servidor-e2e.mjs`) com uma pasta de dados temporária.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // Os fluxos compartilham a mesma pasta de dados: um de cada vez, na ordem dos arquivos.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: endereco,
    channel: 'msedge',
    headless: true,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node ferramentas/servidor-e2e.mjs',
    url: `${endereco}/api/saude`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
