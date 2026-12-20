import { TAREFAS, TarefaDeIA } from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import { lerHistoria } from '../../dominio/historias.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { nomesDaGaleria, personagemDaTarefa } from '../../dominio/personagens.ts';
import { esquemaParaIA } from '../../ia/esquemas.ts';
import { ultimaFraseCompleta } from '../../ia/posprocessamento.ts';
import { camadaDaBiblia } from '../../pedidos/biblia.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { formatarFicha } from '../../pedidos/personagem.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita } from '../receita.ts';
import { prepararTarefaEstruturada } from './tarefasEstruturadas.ts';

/** Lê a tarefa pedida dos parâmetros do trabalho. */
export function tarefaDoTrabalho(parametros: Record<string, unknown>): TarefaDeIA {
  return TarefaDeIA.parse(parametros.tarefa);
}

/**
 * Uma tarefa de IA sozinha, num passo só (`sugerir_opcoes`, `testar_ia`, ...). Se o passo foi
 * interrompido no meio de um texto, retoma com a tarefa `continuar` a partir da última frase
 * completa (04_ia.md, seção 11.3). As tarefas estruturadas do planejamento levam a história no
 * pedido, o esquema JSON da resposta e a conferência dela.
 */
export function receitaTarefaRapida(caminhos: Caminhos): DefinicaoDeReceita {
  return {
    passos: (trabalho) => [
      { rotulo: 'Pedindo à IA', tarefa: tarefaDoTrabalho(trabalho.parametros) },
    ],

    async pedido({ trabalho, parcial }) {
      const tarefa = tarefaDoTrabalho(trabalho.parametros);
      const info = TAREFAS[tarefa];
      const [guia, regras, historia] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        trabalho.historiaId
          ? lerHistoria(caminhos, trabalho.historiaId).catch(() => undefined)
          : undefined,
      ]);
      const personagem = await personagemDaTarefa(
        caminhos,
        trabalho.parametros,
        trabalho.historiaId,
      );
      const nomesExistentes = tarefa === 'criar_personagem' ? await nomesDaGaleria(caminhos) : [];
      const preparo = prepararTarefaEstruturada(tarefa, trabalho.parametros, historia, {
        personagem,
        nomesExistentes,
      });
      const dados = { ...trabalho.parametros, ...preparo?.dados };
      // A ficha atual vai na camada "historia"; na cópia, depois da história.
      const daHistoria = historia
        ? await camadaDaHistoria(caminhos, historia, { semOPersonagem: personagem?.id })
        : '';
      const camadaHistoria = personagem
        ? [daHistoria, formatarFicha(personagem)].filter((parte) => parte !== '').join('\n\n')
        : historia
          ? daHistoria
          : undefined;

      const camadaBiblia = historia ? await camadaDaBiblia(caminhos, historia) : undefined;
      const retomando = !info.estruturada && parcial.trim() !== '';
      const pedido = await montarPedido({
        tarefa: retomando ? 'continuar' : tarefa,
        guia,
        regras,
        dados,
        ...(camadaHistoria ? { historia: camadaHistoria } : {}),
        ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
        ...(retomando ? { textoJaEscrito: ultimaFraseCompleta(parcial) } : {}),
      });
      const palavras = typeof dados.palavras === 'number' ? dados.palavras : undefined;
      const esquema = preparo?.esquema;
      return {
        tarefa: retomando ? 'continuar' : tarefa,
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: !info.estruturada,
        ...(esquema
          ? {
              esquema: esquemaParaIA(esquema),
              validar: (valor: unknown) => {
                esquema.parse(valor);
              },
            }
          : {}),
        ...(palavras !== undefined ? { palavrasAlvo: palavras } : {}),
      };
    },

    resumo: (trabalho) => `Tarefa ${String(trabalho.parametros.tarefa)} pronta`,
  };
}
