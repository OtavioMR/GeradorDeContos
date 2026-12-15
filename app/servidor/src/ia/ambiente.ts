import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

/**
 * Cópia do ambiente SEM `ANTHROPIC_API_KEY` (regra do projeto: o app nunca usa chave de API,
 * senão o uso seria cobrado à parte). O nome é conferido sem distinguir maiúsculas, porque no
 * Windows as variáveis de ambiente não distinguem.
 */
export function ambienteSemChaveDeApi(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const copia: NodeJS.ProcessEnv = {};
  for (const [nome, valor] of Object.entries(base)) {
    if (nome.toUpperCase() === 'ANTHROPIC_API_KEY') continue;
    copia[nome] = valor;
  }
  return copia;
}

export type NomeDoPrograma = 'claude' | 'agy';

/** Procura o programa: o caminho das Configurações, o lugar de costume e, por fim, o PATH. */
export function localizarPrograma(
  nome: NomeDoPrograma,
  configurado?: string,
  base: NodeJS.ProcessEnv = process.env,
): string | undefined {
  if (configurado && existsSync(configurado)) return configurado;

  const arquivo = process.platform === 'win32' ? `${nome}.exe` : nome;
  const casa = homedir();
  const usual =
    nome === 'claude'
      ? join(casa, '.local', 'bin', arquivo)
      : join(base.LOCALAPPDATA ?? join(casa, 'AppData', 'Local'), 'agy', 'bin', arquivo);
  if (existsSync(usual)) return usual;

  for (const pasta of (base.PATH ?? base.Path ?? '').split(delimiter)) {
    if (!pasta) continue;
    const candidato = join(pasta, arquivo);
    if (existsSync(candidato)) return candidato;
  }
  return undefined;
}
