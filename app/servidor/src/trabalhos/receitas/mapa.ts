import { z } from 'zod';
import {
  CapituloPlanejadoDaIA,
  TAMANHOS,
  esquemaDoMapa,
  palavrasAlvoDoTamanho,
  tamanhoDoCapitulo,
  type Acontecimento,
  type Tamanho,
  type Trabalho,
} from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { lerHistoria } from '../../dominio/historias.ts';
import { aplicarCapituloRefeito, lerMapa, salvarNovoMapaDaIA } from '../../dominio/mapa.ts';
import { esquemaParaIA } from '../../ia/esquemas.ts';
import { camadaDaBiblia } from '../../pedidos/biblia.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita } from '../receita.ts';

type Emitir = (evento: string, dados: unknown) => void;

const ParametrosReplanejarCapitulo = z.object({
  numero: z.number().int().positive(),
  instrucao: z.string().optional(),
});

const lerHistoriaId = (trabalho: Trabalho): string => {
  if (!trabalho.historiaId) throw new Error('Esta tarefa precisa de uma história.');
  return trabalho.historiaId;
};

const rotuloDoTamanho = (tamanho: Tamanho): string =>
  tamanho.tipo === 'personalizado'
    ? `Personalizado (${palavrasAlvoDoTamanho(tamanho).toLocaleString('pt-BR')} palavras)`
    : TAMANHOS[tamanho.tipo].rotulo;

const quandoDoAcontecimento = (momento: Acontecimento['momento']): string => {
  if (typeof momento === 'object') return `capítulo ${momento.capitulo}`;
  if (momento === 'comeco') return 'no começo';
  if (momento === 'fim') return 'no fim';
  return 'no meio';
};

/** `gerar_mapa`: cria o mapa completo de capítulos da série (faixa longa). */
export function receitaGerarMapa(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: () => [{ rotulo: 'Montando o mapa de capítulos', tarefa: 'mapa_de_capitulos' }],

    async pedido({ trabalho }) {
      const historiaId = lerHistoriaId(trabalho);
      const [guia, regras, historia, atual] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, historiaId),
        lerMapa(caminhos, historiaId),
      ]);
      if (historia.tipo !== 'serie' || !historia.serie) {
        throw new Error('O mapa de capítulos só existe em séries.');
      }
      const totalCapitulos = historia.serie.capitulosPlanejados;
      const esquema = esquemaDoMapa(totalCapitulos);
      const excecoes = Object.entries(historia.serie.tamanhoPorCapitulo ?? {})
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([numero, tamanho]) => ({
          numero: Number(numero),
          tamanho: rotuloDoTamanho(tamanho),
        }));
      const acontecimentos = historia.acontecimentos
        .filter((ac) => ac.oculto !== true && ac.descricao.trim() !== '')
        .map((ac) => ({
          id: ac.id,
          descricao: ac.descricao.trim(),
          quando: quandoDoAcontecimento(ac.momento),
        }));
      const preservados = (atual?.capitulos ?? [])
        .filter((cap) => cap.travado || cap.situacao !== 'planejado')
        .map((cap) => ({
          numero: cap.numero,
          tituloProvisorio: cap.tituloProvisorio,
          objetivo: cap.objetivo,
        }));

      const [camadaHistoria, camadaBiblia] = await Promise.all([
        camadaDaHistoria(caminhos, historia),
        camadaDaBiblia(caminhos, historia),
      ]);
      const pedido = await montarPedido({
        tarefa: 'mapa_de_capitulos',
        guia,
        regras,
        historia: camadaHistoria,
        ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
        dados: { totalCapitulos, excecoes, acontecimentos, preservados },
      });
      return {
        tarefa: 'mapa_de_capitulos',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: false,
        esquema: esquemaParaIA(esquema),
        validar: (valor) => {
          esquema.parse(valor);
        },
      };
    },

    resumo: () => 'O mapa de capítulos ficou pronto',

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const historia = await lerHistoria(caminhos, trabalho.historiaId);
      if (historia.tipo !== 'serie' || !historia.serie) return;
      const esquema = esquemaDoMapa(historia.serie.capitulosPlanejados);
      const bruto: unknown = JSON.parse(textos.get(1) ?? 'null');
      const lido = esquema.parse(bruto);
      await salvarNovoMapaDaIA(caminhos, trabalho.historiaId, lido.capitulos);
      emitir?.('dados-alterados', { tipo: 'mapa', id: trabalho.historiaId });
      emitir?.('dados-alterados', { tipo: 'historia', id: trabalho.historiaId });
      emitir?.('dados-alterados', { tipo: 'historias' });
    },
  };
}

/** `replanejar_capitulo`: refaz um capítulo planejado do mapa preservando os acontecimentos dele. */
export function receitaReplanejarCapitulo(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: (trabalho) => {
      const { numero } = ParametrosReplanejarCapitulo.parse(trabalho.parametros);
      return [{ rotulo: `Refazendo o capítulo ${numero} do mapa`, tarefa: 'replanejar_capitulo' }];
    },

    async pedido({ trabalho }) {
      const historiaId = lerHistoriaId(trabalho);
      const { numero, instrucao } = ParametrosReplanejarCapitulo.parse(trabalho.parametros);
      const [guia, regras, historia, mapa] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, historiaId),
        lerMapa(caminhos, historiaId),
      ]);
      if (!mapa) throw new Error('Esta série ainda não tem mapa de capítulos.');
      const atual = mapa.capitulos.find((c) => c.numero === numero);
      if (!atual) throw new Error(`Não achei o capítulo ${numero}.`);
      const anterior = mapa.capitulos.find((c) => c.numero === numero - 1);
      const proximo = mapa.capitulos.find((c) => c.numero === numero + 1);
      const porId = new Map(historia.acontecimentos.map((ac) => [ac.id, ac]));
      const acontecimentos = atual.acontecimentos
        .map((id) => porId.get(id))
        .filter((ac): ac is Acontecimento => ac !== undefined && ac.oculto !== true)
        .map((ac) => ({ id: ac.id, descricao: ac.descricao.trim() }));
      const outros = mapa.capitulos
        .filter((c) => c.numero !== numero && c.numero !== numero - 1 && c.numero !== numero + 1)
        .map((c) => ({
          numero: c.numero,
          tituloProvisorio: c.tituloProvisorio,
          objetivo: c.objetivo,
        }));

      const [camadaHistoria, camadaBiblia] = await Promise.all([
        camadaDaHistoria(caminhos, historia),
        camadaDaBiblia(caminhos, historia),
      ]);
      const pedido = await montarPedido({
        tarefa: 'replanejar_capitulo',
        guia,
        regras,
        historia: camadaHistoria,
        ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
        dados: {
          numero,
          totalCapitulos: mapa.capitulos.length,
          tamanho: rotuloDoTamanho(atual.tamanho ?? tamanhoDoCapitulo(historia, numero)),
          atual: {
            tituloProvisorio: atual.tituloProvisorio,
            objetivo: atual.objetivo,
            conflito: atual.conflito,
          },
          acontecimentos,
          anterior: anterior
            ? {
                numero: anterior.numero,
                tituloProvisorio: anterior.tituloProvisorio,
                objetivo: anterior.objetivo,
                finalTipo: anterior.final.tipo,
                finalDescricao: anterior.final.descricao,
              }
            : undefined,
          proximo: proximo
            ? {
                numero: proximo.numero,
                tituloProvisorio: proximo.tituloProvisorio,
                objetivo: proximo.objetivo,
                conflito: proximo.conflito,
              }
            : undefined,
          outros,
          instrucao: instrucao?.trim() ?? '',
        },
      });
      return {
        tarefa: 'replanejar_capitulo',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: false,
        esquema: esquemaParaIA(CapituloPlanejadoDaIA),
        validar: (valor) => {
          CapituloPlanejadoDaIA.parse(valor);
        },
      };
    },

    resumo: (trabalho) => {
      const parsed = ParametrosReplanejarCapitulo.safeParse(trabalho.parametros);
      return parsed.success
        ? `Capítulo ${parsed.data.numero} do mapa refeito`
        : 'Capítulo do mapa refeito';
    },

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const { numero } = ParametrosReplanejarCapitulo.parse(trabalho.parametros);
      const bruto: unknown = JSON.parse(textos.get(1) ?? 'null');
      const lido = CapituloPlanejadoDaIA.parse(bruto);
      await aplicarCapituloRefeito(caminhos, trabalho.historiaId, numero, lido);
      emitir?.('dados-alterados', { tipo: 'mapa', id: trabalho.historiaId });
      emitir?.('dados-alterados', { tipo: 'historia', id: trabalho.historiaId });
    },
  };
}
