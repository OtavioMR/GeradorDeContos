import { z } from 'zod';
import { RegistroDeContinuidadeDaIA, type Trabalho } from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import { lerTextoDoCapitulo } from '../../dominio/capitulos.ts';
import { gravarRegistroDaIA } from '../../dominio/continuidade.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { lerHistoria } from '../../dominio/historias.ts';
import { esquemaParaIA } from '../../ia/esquemas.ts';
import { camadaDaBiblia } from '../../pedidos/biblia.ts';
import { camadaDaContinuidade } from '../../pedidos/continuidade.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita, PedidoDoPasso } from '../receita.ts';

type Emitir = (evento: string, dados: unknown) => void;

export const ParametrosDaContinuidade = z.object({
  /** Se true, marca os registros de capítulos posteriores como desatualizados. */
  reescrito: z.boolean().optional(),
});

/** Helper compartilhado para montar o pedido de `registrar_continuidade`. */
export async function montarPedidoDeContinuidade(
  caminhos: Caminhos,
  historiaId: string,
  capitulo: number,
  textoDoCapitulo: string,
): Promise<PedidoDoPasso> {
  const [guia, regras, historia] = await Promise.all([
    lerGuia(caminhos),
    lerRegras(caminhos),
    lerHistoria(caminhos, historiaId),
  ]);
  const [camadaHistoria, camadaBiblia, camadaContinuidade] = await Promise.all([
    camadaDaHistoria(caminhos, historia),
    camadaDaBiblia(caminhos, historia),
    camadaDaContinuidade(caminhos, historiaId, capitulo),
  ]);
  const pedido = await montarPedido({
    tarefa: 'registrar_continuidade',
    guia,
    regras,
    historia: camadaHistoria,
    ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
    ...(camadaContinuidade ? { continuidade: camadaContinuidade } : {}),
    dados: {
      capitulo,
      textoDoCapitulo: textoDoCapitulo.trim(),
    },
  });
  return {
    tarefa: 'registrar_continuidade',
    sistema: pedido.sistema,
    mensagem: pedido.mensagem,
    prosa: false,
    esquema: esquemaParaIA(RegistroDeContinuidadeDaIA),
    validar: (valor) => {
      RegistroDeContinuidadeDaIA.parse(valor);
    },
  };
}

/** Receita avulsa `registrar_continuidade`: gera ou refaz o registro de um capítulo existente. */
export function receitaRegistrarContinuidade(
  caminhos: Caminhos,
  emitir?: Emitir,
): DefinicaoDeReceita {
  return {
    passos: (trabalho: Trabalho) => [
      {
        rotulo: `Registrando continuidade do capítulo ${trabalho.capitulo ?? 1}`,
        tarefa: 'registrar_continuidade',
      },
    ],

    async pedido({ trabalho }) {
      const historiaId = trabalho.historiaId;
      if (!historiaId) throw new Error('Esta tarefa precisa de uma história.');
      const capitulo = trabalho.capitulo ?? 1;
      const texto = await lerTextoDoCapitulo(caminhos, historiaId, capitulo);
      if (!texto || texto.corpo.trim() === '') {
        throw new Error(`O capítulo ${capitulo} ainda não tem texto para registrar.`);
      }
      return montarPedidoDeContinuidade(caminhos, historiaId, capitulo, texto.corpo);
    },

    resumo: (trabalho) => `Continuidade do capítulo ${trabalho.capitulo ?? 1} registrada`,

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const capitulo = trabalho.capitulo ?? 1;
      const p = ParametrosDaContinuidade.parse(trabalho.parametros ?? {});
      const bruto: unknown = JSON.parse(textos.get(1) ?? 'null');
      const lido = RegistroDeContinuidadeDaIA.parse(bruto);
      const passo = trabalho.passos[0];
      await gravarRegistroDaIA(
        caminhos,
        trabalho.historiaId,
        capitulo,
        lido,
        passo?.fim ?? new Date().toISOString(),
        { marcarPosterioresComoDesatualizados: Boolean(p.reescrito) },
      );
      emitir?.('dados-alterados', { tipo: 'continuidade', id: trabalho.historiaId });
    },
  };
}
