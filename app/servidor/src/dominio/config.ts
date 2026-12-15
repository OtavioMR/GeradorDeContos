import { Config, configPadrao, type MudancaDeConfig } from '@gc/compartilhado';
import { atualizarJson, lerJson, type OpcoesDoArmazem } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';

const MIGRACOES = { formatoAtual: 1, migracoes: {} };

/** A configuração salva, ou a padrão se a pasta ainda não tem `config.json`. */
export async function lerConfig(caminhos: Caminhos, opcoes: OpcoesDoArmazem = {}): Promise<Config> {
  return (
    (await lerJson(caminhos.config, Config, { migracoes: MIGRACOES, ...opcoes })) ?? configPadrao()
  );
}

/** Mescla a mudança por seção (o que não veio fica como estava) e grava. */
export function mesclarConfig(atual: Config, mudanca: MudancaDeConfig): Config {
  return {
    ...atual,
    aparencia: { ...atual.aparencia, ...mudanca.aparencia },
    ia: { ...atual.ia, ...mudanca.ia },
    escrita: { ...atual.escrita, ...mudanca.escrita },
    dados: { ...atual.dados, ...mudanca.dados },
    avancado: { ...atual.avancado, ...mudanca.avancado },
    ...(mudanca.ultimaPosicao ? { ultimaPosicao: mudanca.ultimaPosicao } : {}),
  };
}

export async function mudarConfig(
  caminhos: Caminhos,
  mudanca: MudancaDeConfig,
  opcoes: OpcoesDoArmazem = {},
): Promise<Config> {
  return atualizarJson(
    caminhos.config,
    Config,
    configPadrao,
    (atual) => mesclarConfig(atual, mudanca),
    { migracoes: MIGRACOES, ...opcoes },
  );
}

/**
 * Marca o fim das boas-vindas. O aviso de privacidade do último passo vale para as duas IAs
 * (04_ia.md, seção 15); quem já tinha visto o aviso antes mantém a data antiga.
 */
export async function marcarBoasVindasConcluidas(
  caminhos: Caminhos,
  opcoes: OpcoesDoArmazem = {},
): Promise<Config> {
  const agora = new Date().toISOString();
  return atualizarJson(
    caminhos.config,
    Config,
    configPadrao,
    (atual) => ({
      ...atual,
      ia: {
        ...atual.ia,
        avisoDePrivacidadeVisto: {
          claude: agora,
          agy: agora,
          ...atual.ia.avisoDePrivacidadeVisto,
        },
      },
      boasVindasConcluidaEm: atual.boasVindasConcluidaEm ?? agora,
    }),
    { migracoes: MIGRACOES, ...opcoes },
  );
}
