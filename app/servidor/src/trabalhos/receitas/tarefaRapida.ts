import { TAREFAS, TarefaDeIA } from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { ultimaFraseCompleta } from '../../ia/posprocessamento.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita } from '../receita.ts';

/** Lê a tarefa pedida dos parâmetros do trabalho. */
export function tarefaDoTrabalho(parametros: Record<string, unknown>): TarefaDeIA {
  return TarefaDeIA.parse(parametros.tarefa);
}

/**
 * Uma tarefa de IA sozinha, num passo só (`sugerir_opcoes`, `testar_ia`, ...). Se o passo foi
 * interrompido no meio de um texto, retoma com a tarefa `continuar` a partir da última frase
 * completa (04_ia.md, seção 11.3).
 */
export function receitaTarefaRapida(caminhos: Caminhos): DefinicaoDeReceita {
  return {
    passos: (trabalho) => [
      { rotulo: 'Pedindo à IA', tarefa: tarefaDoTrabalho(trabalho.parametros) },
    ],

    async pedido({ trabalho, parcial }) {
      const tarefa = tarefaDoTrabalho(trabalho.parametros);
      const info = TAREFAS[tarefa];
      const [guia, regras] = await Promise.all([lerGuia(caminhos), lerRegras(caminhos)]);
      const dados = { ...trabalho.parametros };

      const retomando = !info.estruturada && parcial.trim() !== '';
      const pedido = await montarPedido({
        tarefa: retomando ? 'continuar' : tarefa,
        guia,
        regras,
        dados,
        ...(retomando ? { textoJaEscrito: ultimaFraseCompleta(parcial) } : {}),
      });
      const palavras = typeof dados.palavras === 'number' ? dados.palavras : undefined;
      return {
        tarefa: retomando ? 'continuar' : tarefa,
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: !info.estruturada,
        ...(palavras !== undefined ? { palavrasAlvo: palavras } : {}),
      };
    },

    resumo: (trabalho) => `Tarefa ${String(trabalho.parametros.tarefa)} pronta`,
  };
}
