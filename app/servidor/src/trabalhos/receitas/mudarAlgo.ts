import { z } from 'zod';
import { esquemaDeMudancas, modeloPorId, type Trabalho } from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import {
  MARCA_DE_CENA,
  lerTextoDoCapitulo,
  recalcularProgressoDaHistoria,
  salvarCapitulo,
  separarCenas,
} from '../../dominio/capitulos.ts';
import { lerHistoria } from '../../dominio/historias.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { esquemaParaIA } from '../../ia/esquemas.ts';
import { contarPalavras } from '../../ia/posprocessamento.ts';
import { camadaDaBiblia } from '../../pedidos/biblia.ts';
import { camadaDoCapituloAnterior } from '../../pedidos/capitulo.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita } from '../receita.ts';

export const ParametrosDaMudanca = z.object({
  /** O capítulo como estava quando pedi a mudança. */
  textoInicial: z.string(),
  instrucao: z.string(),
  /** "Mais longo" e "Mais curto" mudam a meta de palavras de cada cena. */
  fator: z.number().positive().default(1),
});

const SEPARADOR = `\n\n${MARCA_DE_CENA}\n\n`;
const lerParametros = (trabalho: Trabalho) => ParametrosDaMudanca.parse(trabalho.parametros);

/** A IA às vezes põe `* * *` numa cena reescrita: isso criaria uma cena a mais. */
const semMarcas = (cena: string) => separarCenas(cena).join('\n\n');

const comeco = (cena: string) => (cena.length > 300 ? `${cena.slice(0, 300)}…` : cena);

/**
 * `mudar_algo` e `ajuste_rapido` (04_ia.md, seção 11.5): primeiro localiza o que muda, depois
 * reescreve só essas cenas. O capítulo só é gravado quando tudo termina.
 */
export function receitaMudarAlgo(caminhos: Caminhos): DefinicaoDeReceita {
  return {
    passos(trabalho) {
      const total = separarCenas(lerParametros(trabalho).textoInicial).length;
      return [
        { rotulo: 'Procurando o que mudar', tarefa: 'localizar_mudanca' },
        ...Array.from({ length: total }, (_, i) => ({
          rotulo: `Cena ${i + 1} de ${total}`,
          tarefa: 'reescrever_cena' as const,
        })),
      ];
    },

    async pedido({ trabalho, passo, anteriores }) {
      const p = lerParametros(trabalho);
      const cenas = separarCenas(p.textoInicial);
      const capitulo = trabalho.capitulo ?? 1;
      const [guia, regras, historia] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, trabalho.historiaId ?? ''),
      ]);
      const [camadaHistoria, camadaBiblia, camadaAnterior] = await Promise.all([
        camadaDaHistoria(caminhos, historia),
        camadaDaBiblia(caminhos, historia),
        camadaDoCapituloAnterior(caminhos, trabalho.historiaId ?? '', capitulo),
      ]);
      const base = {
        guia,
        regras,
        historia: camadaHistoria,
        ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
        ...(camadaAnterior ? { capituloAnterior: camadaAnterior } : {}),
      };
      const esquema = esquemaDeMudancas(cenas.length);

      if (passo.tarefa === 'localizar_mudanca') {
        const pedido = await montarPedido({
          ...base,
          tarefa: 'localizar_mudanca',
          dados: {
            capitulo,
            instrucao: p.instrucao,
            capituloComCenas: cenas.map((c, i) => `[Cena ${i + 1}]\n${c}`).join('\n\n'),
          },
        });
        return {
          tarefa: 'localizar_mudanca',
          sistema: pedido.sistema,
          mensagem: pedido.mensagem,
          prosa: false,
          esquema: esquemaParaIA(esquema),
          validar: (valor) => {
            esquema.parse(valor);
          },
        };
      }

      const indice = passo.numero - 2; // o passo 1 é localizar
      const original = cenas[indice] ?? '';
      const { mudancas } = esquema.parse(JSON.parse(anteriores.get(1) ?? 'null'));
      const daCena = mudancas.filter((m) => m.cena === indice + 1);
      if (daCena.length === 0) {
        return {
          tarefa: 'reescrever_cena',
          sistema: '',
          mensagem: '',
          prosa: true,
          pronto: original,
        };
      }

      const antes = cenas
        .slice(0, indice)
        .map((cena, i) => semMarcas(anteriores.get(i + 2) ?? cena));
      const palavras = Math.max(100, Math.round((contarPalavras(original) * p.fator) / 10) * 10);
      const pedido = await montarPedido({
        ...base,
        tarefa: 'reescrever_cena',
        textoJaEscrito: antes.join(SEPARADOR),
        dados: {
          cena: indice + 1,
          total: cenas.length,
          original,
          seguintes: cenas
            .slice(indice + 1)
            .map((c, i) => `Cena ${indice + 2 + i} (começo): ${comeco(c)}`)
            .join('\n\n'),
          instrucao: p.instrucao,
          oQueMudar: daCena.map((m) => m.oQueMudar).join(' '),
          palavras,
        },
      });
      return {
        tarefa: 'reescrever_cena',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: true,
        palavrasAlvo: palavras,
      };
    },

    resumo(trabalho) {
      return `O capítulo ${trabalho.capitulo ?? 1} foi mudado`;
    },

    async aoMudar(trabalho, textos) {
      const historiaId = trabalho.historiaId;
      if (!historiaId || trabalho.estado !== 'concluido') return;
      const p = lerParametros(trabalho);
      const capitulo = trabalho.capitulo ?? 1;
      const corpo = separarCenas(p.textoInicial)
        .map((cena, i) => semMarcas(textos.get(i + 2) ?? cena) || cena)
        .join(SEPARADOR);
      const atual = await lerTextoDoCapitulo(caminhos, historiaId, capitulo);
      const escrito = [...trabalho.passos].reverse().find((passo) => passo.modelo);
      const modelo = escrito?.modelo ? modeloPorId(escrito.modelo) : undefined;
      await salvarCapitulo(caminhos, historiaId, capitulo, {
        titulo: atual?.titulo ?? '',
        corpo,
        situacao: 'pronto',
        trabalho: trabalho.id,
        motivo: trabalho.receita === 'ajuste_rapido' ? 'ajuste_rapido' : 'mudar_algo',
        instrucao: p.instrucao,
        ...(modelo ? { ia: { provedor: modelo.provedor, modelo: modelo.id } } : {}),
      });
      await recalcularProgressoDaHistoria(caminhos, historiaId);
    },
  };
}
