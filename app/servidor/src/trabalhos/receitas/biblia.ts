import { z } from 'zod';
import {
  BibliaCondensada,
  DESCRICOES_SECOES_DA_BIBLIA,
  IdDaSecaoDaBiblia,
  SecaoDaBibliaDaIA,
  TITULOS_SECOES_DA_BIBLIA,
  esquemaDaBiblia,
  secoesParaHistoria,
  type Trabalho,
} from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import {
  aplicarSecaoRefeita,
  gravarResumoDaBiblia,
  lerBiblia,
  lerVersaoDaBiblia,
  salvarNovaBibliaDaIA,
} from '../../dominio/biblia.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { lerHistoria } from '../../dominio/historias.ts';
import { esquemaParaIA } from '../../ia/esquemas.ts';
import { formatarBibliaParaPedido } from '../../pedidos/biblia.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita } from '../receita.ts';

type Emitir = (evento: string, dados: unknown) => void;

const ParametrosRefazerSecao = z.object({
  secaoId: IdDaSecaoDaBiblia,
  instrucao: z.string().optional(),
});

const ParametrosCondensar = z.object({
  versao: z.number().int().positive(),
});

const lerHistoriaId = (trabalho: Trabalho): string => {
  if (!trabalho.historiaId) throw new Error('Esta tarefa precisa de uma história.');
  return trabalho.historiaId;
};

/** `gerar_biblia`: gera a bíblia estruturada (5 seções no conto, 12 na série — D73). */
export function receitaGerarBiblia(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: () => [{ rotulo: 'Gerando a bíblia', tarefa: 'gerar_biblia' }],

    async pedido({ trabalho }) {
      const historiaId = lerHistoriaId(trabalho);
      const [guia, regras, historia] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, historiaId),
      ]);
      const secoes = secoesParaHistoria(historia.tipo);
      const esquema = esquemaDaBiblia(secoes);
      const pedido = await montarPedido({
        tarefa: 'gerar_biblia',
        guia,
        regras,
        historia: await camadaDaHistoria(caminhos, historia),
        dados: {
          secoes: secoes.map((id) => ({
            id,
            titulo: TITULOS_SECOES_DA_BIBLIA[id],
            descricao: DESCRICOES_SECOES_DA_BIBLIA[id],
          })),
        },
      });
      return {
        tarefa: 'gerar_biblia',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: false,
        esquema: esquemaParaIA(esquema),
        validar: (valor) => {
          esquema.parse(valor);
        },
      };
    },

    resumo: () => 'A bíblia ficou pronta',

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const historia = await lerHistoria(caminhos, trabalho.historiaId);
      const secoes = secoesParaHistoria(historia.tipo);
      const esquema = esquemaDaBiblia(secoes);
      const bruto: unknown = JSON.parse(textos.get(1) ?? 'null');
      const lido = esquema.parse(bruto);
      await salvarNovaBibliaDaIA(caminhos, trabalho.historiaId, lido.secoes, secoes);
      emitir?.('dados-alterados', { tipo: 'biblia', id: trabalho.historiaId });
      emitir?.('dados-alterados', { tipo: 'historia', id: trabalho.historiaId });
      emitir?.('dados-alterados', { tipo: 'historias' });
    },
  };
}

/** `refazer_secao_biblia`: refaz uma seção preservando todos os itens travados no código. */
export function receitaRefazerSecaoBiblia(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: (trabalho) => {
      const { secaoId } = ParametrosRefazerSecao.parse(trabalho.parametros);
      return [
        {
          rotulo: `Refazendo "${TITULOS_SECOES_DA_BIBLIA[secaoId]}"`,
          tarefa: 'refazer_secao_biblia',
        },
      ];
    },

    async pedido({ trabalho }) {
      const historiaId = lerHistoriaId(trabalho);
      const { secaoId, instrucao } = ParametrosRefazerSecao.parse(trabalho.parametros);
      const [guia, regras, historia, biblia] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, historiaId),
        lerBiblia(caminhos, historiaId),
      ]);
      if (!biblia) throw new Error('Esta história ainda não tem bíblia.');
      const secao = biblia.secoes.find((item) => item.id === secaoId);
      const travados = (secao?.itens ?? [])
        .filter((item) => item.travado && item.oculto !== true)
        .map((item) => item.texto.trim());

      const pedido = await montarPedido({
        tarefa: 'refazer_secao_biblia',
        guia,
        regras,
        historia: await camadaDaHistoria(caminhos, historia),
        biblia: formatarBibliaParaPedido(biblia),
        dados: {
          secaoId,
          tituloDaSecao: TITULOS_SECOES_DA_BIBLIA[secaoId],
          travados,
          instrucao: instrucao?.trim() ?? '',
        },
      });
      return {
        tarefa: 'refazer_secao_biblia',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: false,
        esquema: esquemaParaIA(SecaoDaBibliaDaIA),
        validar: (valor) => {
          SecaoDaBibliaDaIA.parse(valor);
        },
      };
    },

    resumo: (trabalho) => {
      const parsed = ParametrosRefazerSecao.safeParse(trabalho.parametros);
      const titulo = parsed.success ? TITULOS_SECOES_DA_BIBLIA[parsed.data.secaoId] : 'seção';
      return `Seção "${titulo}" da bíblia refeita`;
    },

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const { secaoId } = ParametrosRefazerSecao.parse(trabalho.parametros);
      const bruto: unknown = JSON.parse(textos.get(1) ?? 'null');
      const lido = SecaoDaBibliaDaIA.parse(bruto);
      await aplicarSecaoRefeita(caminhos, trabalho.historiaId, secaoId, lido.itens);
      emitir?.('dados-alterados', { tipo: 'biblia', id: trabalho.historiaId });
      emitir?.('dados-alterados', { tipo: 'historia', id: trabalho.historiaId });
    },
  };
}

/** `condensar_biblia`: cria a versão condensada da bíblia aprovada (D71). */
export function receitaCondensarBiblia(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: () => [{ rotulo: 'Condensando a bíblia', tarefa: 'condensar_biblia' }],

    async pedido({ trabalho }) {
      const historiaId = lerHistoriaId(trabalho);
      const { versao } = ParametrosCondensar.parse(trabalho.parametros);
      const [guia, regras, historia, biblia] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, historiaId),
        lerVersaoDaBiblia(caminhos, historiaId, versao),
      ]);
      if (!biblia) throw new Error(`Não achei a versão ${versao} da bíblia.`);
      const pedido = await montarPedido({
        tarefa: 'condensar_biblia',
        guia,
        regras,
        historia: await camadaDaHistoria(caminhos, historia),
        biblia: formatarBibliaParaPedido(biblia),
      });
      return {
        tarefa: 'condensar_biblia',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: false,
        esquema: esquemaParaIA(BibliaCondensada),
        validar: (valor) => {
          BibliaCondensada.parse(valor);
        },
      };
    },

    resumo: () => 'Resumo da bíblia pronto para os pedidos',

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const { versao } = ParametrosCondensar.parse(trabalho.parametros);
      const bruto: unknown = JSON.parse(textos.get(1) ?? 'null');
      const lido = BibliaCondensada.parse(bruto);
      await gravarResumoDaBiblia(caminhos, trabalho.historiaId, versao, lido.resumo);
      emitir?.('dados-alterados', { tipo: 'biblia', id: trabalho.historiaId });
    },
  };
}
