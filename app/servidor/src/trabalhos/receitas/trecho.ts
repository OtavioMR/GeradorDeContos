import { z } from 'zod';
import {
  ACOES_DE_TRECHO,
  IDS_DAS_ACOES_DE_TRECHO,
  modeloPorId,
  type Trabalho,
} from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import { contarOcorrenciasExatas } from '../../analise/raioX.ts';
import {
  lerInfoDoCapitulo,
  lerTextoDoCapitulo,
  recalcularProgressoDaHistoria,
  salvarCapitulo,
} from '../../dominio/capitulos.ts';
import { avaliacoesParaOPedido } from '../../dominio/avaliacoes.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { lerHistoria } from '../../dominio/historias.ts';
import { contarPalavras } from '../../ia/posprocessamento.ts';
import { camadaDaBiblia } from '../../pedidos/biblia.ts';
import { camadaDaContinuidade } from '../../pedidos/continuidade.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita } from '../receita.ts';

type Emitir = (evento: string, dados: unknown) => void;

export const ParametrosDoTrecho = z.object({
  acao: z.enum(IDS_DAS_ACOES_DE_TRECHO),
  /** O trecho como está no arquivo (com os `*` do itálico). */
  original: z.string().min(1),
  /** Um pouco do texto antes e depois, só para a IA encaixar o trecho novo. */
  antes: z.string(),
  depois: z.string(),
  instrucao: z.string().optional(),
  /** A versão do capítulo quando pedi: se ela mudou, o trecho não é mais aplicado. */
  versaoBase: z.number().int().positive(),
});
export type ParametrosDoTrecho = z.infer<typeof ParametrosDoTrecho>;

const lerParametros = (trabalho: Trabalho) => ParametrosDoTrecho.parse(trabalho.parametros);

const ROTULOS: Record<ParametrosDoTrecho['acao'], string> = {
  reescrever: 'Trecho reescrito',
  alongar: 'Trecho alongado',
  encurtar: 'Trecho encurtado',
  mudar_tom: 'Tom do trecho',
  mudar_fala: 'Fala do trecho',
};

/** O que a lista de versões mostra: a ação e, quando houve, o pedido. */
export function rotuloDaVersao(p: Pick<ParametrosDoTrecho, 'acao' | 'instrucao'>): string {
  return p.instrucao ? `${ROTULOS[p.acao]}: ${p.instrucao}` : ROTULOS[p.acao];
}

/** A IA às vezes devolve o trecho entre aspas de código ou com uma marca de cena: tira. */
export function limparTrechoNovo(texto: string): string {
  return texto
    .split(/\r?\n/)
    .filter((linha) => linha.trim() !== '* * *')
    .join('\n')
    .trim();
}

/**
 * `reescrever_trecho` (menu de seleção do texto): um passo só, na faixa rápida. O trecho novo
 * entra no lugar do original numa versão nova (`trecho_reescrito`), com Desfazer na tela.
 */
export function receitaReescreverTrecho(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: () => [{ rotulo: 'Reescrevendo o trecho', tarefa: 'reescrever_trecho' }],

    async pedido({ trabalho }) {
      const p = lerParametros(trabalho);
      const historiaId = trabalho.historiaId ?? '';
      const capitulo = trabalho.capitulo ?? 1;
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
      const avaliacoes = await avaliacoesParaOPedido(caminhos);
      const acao = ACOES_DE_TRECHO[p.acao];
      const palavras = Math.max(10, Math.round((contarPalavras(p.original) * acao.fator) / 5) * 5);
      const pedido = await montarPedido({
        tarefa: 'reescrever_trecho',
        guia,
        regras,
        ...(avaliacoes ? { avaliacoes } : {}),
        historia: camadaHistoria,
        ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
        ...(camadaContinuidade ? { continuidade: camadaContinuidade } : {}),
        dados: {
          capitulo,
          original: p.original,
          antes: p.antes,
          depois: p.depois,
          instrucao: acao.instrucao,
          ...(p.instrucao ? { detalhe: p.instrucao } : {}),
          palavras,
        },
      });
      return {
        tarefa: 'reescrever_trecho',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: true,
        palavrasAlvo: palavras,
      };
    },

    resumo: (trabalho) => `Um trecho do capítulo ${trabalho.capitulo ?? 1} foi reescrito`,

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const historiaId = trabalho.historiaId;
      const capitulo = trabalho.capitulo ?? 1;
      const p = lerParametros(trabalho);
      const novo = limparTrechoNovo(textos.get(1) ?? '');
      if (novo === '') return;

      const [info, texto] = await Promise.all([
        lerInfoDoCapitulo(caminhos, historiaId, capitulo),
        lerTextoDoCapitulo(caminhos, historiaId, capitulo),
      ]);
      if (!info || !texto) return;
      // Já aplicado (esta função roda mais de uma vez por trabalho) ou o capítulo mudou desde o pedido.
      if (info.versoes.some((versao) => versao.trabalho === trabalho.id)) return;
      if (info.versaoAtual !== p.versaoBase) return;
      if (contarOcorrenciasExatas(texto.corpo, p.original) !== 1) return;

      const corpo = texto.corpo.replace(p.original, () => novo);
      const passo = trabalho.passos[0];
      const modelo = passo?.modelo ? modeloPorId(passo.modelo) : undefined;
      await salvarCapitulo(caminhos, historiaId, capitulo, {
        titulo: texto.titulo,
        corpo,
        situacao: info.situacao,
        trabalho: trabalho.id,
        motivo: 'trecho_reescrito',
        instrucao: rotuloDaVersao(p),
        ...(modelo ? { ia: { provedor: modelo.provedor, modelo: modelo.id } } : {}),
        ...(info.tamanho ? { tamanho: info.tamanho } : {}),
        ...(info.ultimoPedido ? { pedido: info.ultimoPedido } : {}),
      });
      await recalcularProgressoDaHistoria(caminhos, historiaId);
      emitir?.('dados-alterados', { tipo: 'historias', id: historiaId });
    },
  };
}
