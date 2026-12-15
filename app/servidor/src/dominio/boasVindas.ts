import type { Config, RespostaDeBoasVindas } from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import { marcarBoasVindasConcluidas } from './config.ts';
import { copiarGuiaInicial, lerGuia, semearRegrasIniciais, tamanhoDoGuiaInicial } from './gosto.ts';

/** O que a tela de boas-vindas mostra (05_interface.md, seção 6.1). */
export async function situacaoDasBoasVindas(
  caminhos: Caminhos,
  config: Config,
  guiaInicial: string | undefined,
): Promise<RespostaDeBoasVindas> {
  const guia = await lerGuia(caminhos);
  const inicial = await tamanhoDoGuiaInicial(guiaInicial);
  return {
    concluida: config.boasVindasConcluidaEm !== undefined,
    pastaDeDados: caminhos.raiz,
    guia: {
      existe: guia !== '',
      caracteres: guia.length,
      inicialDisponivel: inicial !== undefined,
      inicialCaracteres: inicial ?? 0,
    },
  };
}

/**
 * Termina as boas-vindas: copia o guia (se eu quis), traz as regras de sugestão inicial e marca a
 * configuração. Pode ser repetido sem estragar nada: o que já existe fica como está.
 * O aviso de privacidade do passo 4 vale para as duas IAs (04_ia.md, seção 15).
 */
export async function concluirBoasVindas(
  caminhos: Caminhos,
  guiaInicial: string | undefined,
  usarGuia: boolean,
): Promise<Config> {
  if (usarGuia) await copiarGuiaInicial(caminhos, guiaInicial);
  await semearRegrasIniciais(caminhos);
  return marcarBoasVindasConcluidas(caminhos);
}
