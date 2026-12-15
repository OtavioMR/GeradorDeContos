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
