import { RegrasRapidas, type RegraRapida } from '@gc/compartilhado';
import { lerJson, lerTextoOpcional } from '../armazem/json.ts';
import type { Caminhos } from '../armazem/pasta.ts';

/**
 * Meu gosto (03_dados.md, seção 4). Neste marco só a leitura, para o montador de pedidos; a edição,
 * o salvamento automático e as telas chegam no marco 1.3.
 */

/** O guia de preferências inteiro (vai junto em toda escrita). Vazio se ainda não existe. */
export async function lerGuia(caminhos: Caminhos): Promise<string> {
  return (await lerTextoOpcional(caminhos.guia)) ?? '';
}

/** As regras rápidas (todas; o montador só usa as ativas). */
export async function lerRegras(caminhos: Caminhos): Promise<RegraRapida[]> {
  return (await lerJson(caminhos.regras, RegrasRapidas))?.regras ?? [];
}
