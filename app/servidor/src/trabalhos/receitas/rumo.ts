import { z } from 'zod';
import {
  CapituloPlanejadoDaIA,
  DESCRICOES_SECOES_DA_BIBLIA,
  IDS_SECOES_DA_BIBLIA,
  RegistroDeContinuidadeDaIA,
  TITULOS_SECOES_DA_BIBLIA,
  Tamanho,
  descreverNumeros,
  esquemaDaTransformacao,
  esquemaDoMapa,
  type Trabalho,
} from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import { lerBiblia, salvarNovaBibliaDaIA } from '../../dominio/biblia.ts';
import { lerTextoDoCapitulo, recalcularProgressoDaHistoria } from '../../dominio/capitulos.ts';
import { gravarRegistroDaIA } from '../../dominio/continuidade.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { atualizarHistoria, lerHistoria } from '../../dominio/historias.ts';
import {
  aplicarMudancaDeTotal,
  lerMapa,
  salvarMapaDoContoTransformado,
} from '../../dominio/mapa.ts';
import { esquemaParaIA } from '../../ia/esquemas.ts';
import { camadaDaBiblia, formatarBibliaParaPedido } from '../../pedidos/biblia.ts';
import { camadaDaContinuidade } from '../../pedidos/continuidade.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita } from '../receita.ts';
import { montarPedidoDeContinuidade } from './continuidade.ts';

/** Mudanças de rumo (marco 3.7): outro número de capítulos, e um conto que vira série. */

type Emitir = (evento: string, dados: unknown) => void;

const ParametrosDaMudancaDeTotal = z.object({
  total: z.number().int().positive(),
  /** Os capítulos que a IA precisa planejar, em ordem. */
  numeros: z.array(z.number().int().positive()).min(1),
  instrucao: z.string().optional(),
});

const ParametrosDaTransformacao = z.object({
  capitulos: z.number().int().positive(),
  tamanho: Tamanho.optional(),
  instrucao: z.string().optional(),
});

const lerHistoriaId = (trabalho: Trabalho): string => {
  if (!trabalho.historiaId) throw new Error('Esta tarefa precisa de uma história.');
  return trabalho.historiaId;
};

const avisarTudo = (emitir: Emitir | undefined, id: string, tipos: string[]) => {
  for (const tipo of tipos) emitir?.('dados-alterados', { tipo, id });
  emitir?.('dados-alterados', { tipo: 'historias' });
};

/** `replanejar_restante`: replaneja só o que ainda não foi escrito, no novo total. */
export function receitaReplanejarRestante(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: () => [
      { rotulo: 'Replanejando os capítulos que faltam', tarefa: 'replanejar_restante' },
    ],

    async pedido({ trabalho }) {
      const historiaId = lerHistoriaId(trabalho);
      const { total, numeros, instrucao } = ParametrosDaMudancaDeTotal.parse(trabalho.parametros);
      const [guia, regras, historia, mapa] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, historiaId),
        lerMapa(caminhos, historiaId),
      ]);
      if (!mapa) throw new Error('Esta série ainda não tem mapa de capítulos.');
      const pedidos = new Set(numeros);
      const mantidos = mapa.capitulos
        .filter((cap) => cap.numero <= total && !pedidos.has(cap.numero))
        .map((cap) => ({
          numero: cap.numero,
          tituloProvisorio: cap.tituloProvisorio,
          objetivo: cap.objetivo,
          final: cap.final.descricao,
          acontecimentos: cap.acontecimentos,
        }));
      const jaEncaixados = new Set(mantidos.flatMap((cap) => cap.acontecimentos));
      const acontecimentos = historia.acontecimentos
        .filter((ac) => ac.oculto !== true && ac.descricao.trim() !== '')
        .filter((ac) => !jaEncaixados.has(ac.id))
        .map((ac) => ({ id: ac.id, descricao: ac.descricao.trim() }));
      // O plano antigo serve de ponto de partida: inclui os capítulos que vão sair.
      const anteriores = mapa.capitulos
        .filter((cap) => pedidos.has(cap.numero) || cap.numero > total)
        .map((cap) => ({
          numero: cap.numero,
          tituloProvisorio: cap.tituloProvisorio,
          objetivo: cap.objetivo,
        }));

      const [camadaHistoria, camadaBiblia, camadaContinuidade] = await Promise.all([
        camadaDaHistoria(caminhos, historia),
        camadaDaBiblia(caminhos, historia),
        camadaDaContinuidade(caminhos, historiaId, total + 1),
      ]);
      const esquema = esquemaDoMapa(numeros.length);
      const pedido = await montarPedido({
        tarefa: 'replanejar_restante',
        guia,
        regras,
        historia: camadaHistoria,
        ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
        ...(camadaContinuidade ? { continuidade: camadaContinuidade } : {}),
        dados: {
          totalAntigo: mapa.capitulos.length,
          total,
          quantidade: numeros.length,
          numeros: descreverNumeros(numeros),
          mantidos,
          anteriores,
          acontecimentos,
          instrucao: instrucao?.trim() ?? '',
        },
      });
      return {
        tarefa: 'replanejar_restante',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: false,
        esquema: esquemaParaIA(esquema),
        validar: (valor) => {
          esquema.parse(valor);
        },
      };
    },

    resumo: (trabalho) => {
      const parsed = ParametrosDaMudancaDeTotal.safeParse(trabalho.parametros);
      return parsed.success
        ? `O mapa agora tem ${parsed.data.total} capítulos`
        : 'O mapa foi replanejado';
    },

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const { total, numeros } = ParametrosDaMudancaDeTotal.parse(trabalho.parametros);
      const lido = z
        .object({ capitulos: z.array(CapituloPlanejadoDaIA).length(numeros.length) })
        .parse(JSON.parse(textos.get(1) ?? 'null'));
      await aplicarMudancaDeTotal(caminhos, trabalho.historiaId, total, numeros, lido.capitulos);
      avisarTudo(emitir, trabalho.historiaId, ['mapa', 'historia']);
    },
  };
}

/**
 * `transformar_em_serie`: amplia a bíblia e monta o mapa (passo 1) e registra a continuidade do
 * conto, agora capítulo 1 (passo 2). Nada muda na história antes de os dois terminarem.
 */
export function receitaTransformarEmSerie(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: () => [
      { rotulo: 'Ampliando a bíblia e montando o mapa', tarefa: 'transformar_em_serie' },
      { rotulo: 'Registrando a continuidade do capítulo 1', tarefa: 'registrar_continuidade' },
    ],

    async pedido({ trabalho, passo }) {
      const historiaId = lerHistoriaId(trabalho);
      const texto = await lerTextoDoCapitulo(caminhos, historiaId, 1);
      if (!texto || texto.corpo.trim() === '') {
        throw new Error('Escreva o conto antes de transformar em série.');
      }
      if (passo.tarefa === 'registrar_continuidade') {
        return montarPedidoDeContinuidade(caminhos, historiaId, 1, texto.corpo);
      }
      const { capitulos, instrucao } = ParametrosDaTransformacao.parse(trabalho.parametros);
      const [guia, regras, historia, biblia] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, historiaId),
        lerBiblia(caminhos, historiaId),
      ]);
      const esquema = esquemaDaTransformacao(IDS_SECOES_DA_BIBLIA, capitulos);
      const pedido = await montarPedido({
        tarefa: 'transformar_em_serie',
        guia,
        regras,
        historia: await camadaDaHistoria(caminhos, historia),
        ...(biblia ? { biblia: formatarBibliaParaPedido(biblia) } : {}),
        dados: {
          totalCapitulos: capitulos,
          conto: texto.corpo.trim(),
          instrucao: instrucao?.trim() ?? '',
          secoes: IDS_SECOES_DA_BIBLIA.map((id) => ({
            id,
            titulo: TITULOS_SECOES_DA_BIBLIA[id],
            descricao: DESCRICOES_SECOES_DA_BIBLIA[id],
          })),
        },
      });
      return {
        tarefa: 'transformar_em_serie',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: false,
        esquema: esquemaParaIA(esquema),
        validar: (valor) => {
          esquema.parse(valor);
        },
      };
    },

    resumo: () => 'O conto virou série',

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const id = trabalho.historiaId;
      const p = ParametrosDaTransformacao.parse(trabalho.parametros);
      const historia = await lerHistoria(caminhos, id);
      if (historia.tipo !== 'conto') return;
      const lido = esquemaDaTransformacao(IDS_SECOES_DA_BIBLIA, p.capitulos).parse(
        JSON.parse(textos.get(1) ?? 'null'),
      );
      const registro = RegistroDeContinuidadeDaIA.parse(JSON.parse(textos.get(2) ?? 'null'));
      const texto = await lerTextoDoCapitulo(caminhos, id, 1);

      // A bíblia ampliada ainda não foi aprovada: a escrita segue na versão que eu aprovei.
      await atualizarHistoria(caminhos, id, (atual) => {
        const serie = {
          ...atual,
          tipo: 'serie' as const,
          serie: { capitulosPlanejados: p.capitulos },
          tamanho: p.tamanho ?? atual.tamanho,
          acontecimentos: atual.acontecimentos.map((ac) => ({
            ...ac,
            momento: { capitulo: 1 },
          })),
        };
        delete serie.rascunhoDoPassoAPasso;
        return serie;
      });
      await salvarNovaBibliaDaIA(caminhos, id, lido.secoes, IDS_SECOES_DA_BIBLIA);
      await salvarMapaDoContoTransformado(caminhos, id, lido.capitulos, texto?.titulo ?? '');
      await gravarRegistroDaIA(
        caminhos,
        id,
        1,
        registro,
        trabalho.passos[1]?.fim ?? new Date().toISOString(),
      );
      await recalcularProgressoDaHistoria(caminhos, id);
      avisarTudo(emitir, id, ['historia', 'biblia', 'mapa', 'continuidade']);
    },
  };
}
