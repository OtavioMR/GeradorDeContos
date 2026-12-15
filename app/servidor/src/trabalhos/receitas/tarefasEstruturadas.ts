import type { z } from 'zod';
import {
  IdeiasDePremissa,
  TitulosSugeridos,
  camposQueAIaDecide,
  campoPorId,
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  quantasSugestoes,
  opcoesValidas,
  temOpcoesFechadas,
  type Campo,
  type Historia,
  type TarefaDeIA,
} from '@gc/compartilhado';

/** O pedido não pode virar trabalho (falta a história, o campo não existe...). */
export class ErroDePedidoDeTarefa extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroDePedidoDeTarefa';
  }
}

/** O que uma tarefa estruturada precisa para montar o pedido e conferir a resposta. */
export interface PreparoEstruturado {
  /** Vira o `--json-schema` e confere a resposta (zod). */
  esquema: z.ZodType;
  /** Variáveis do modelo `.hbs` da tarefa. */
  dados: Record<string, unknown>;
}

export const TAREFAS_DO_PLANEJAMENTO: readonly TarefaDeIA[] = [
  'ideias_de_premissa',
  'sugerir_opcoes',
  'decidir_por_mim',
  'sugerir_titulos',
];

const listaDeTextos = (valor: unknown): string[] =>
  Array.isArray(valor) ? valor.filter((item): item is string => typeof item === 'string') : [];

function campoDosParametros(parametros: Record<string, unknown>): Campo {
  const campo = typeof parametros.campo === 'string' ? campoPorId(parametros.campo) : undefined;
  if (!campo) throw new ErroDePedidoDeTarefa('Essa pergunta não existe no planejamento.');
  return campo;
}

function camposParaDecidir(parametros: Record<string, unknown>, historia: Historia): Campo[] {
  const pedidos = listaDeTextos(parametros.campos);
  if (pedidos.length === 0) return camposQueAIaDecide(historia.escolhas);
  const campos = pedidos.map((id) => campoPorId(id));
  if (campos.some((campo) => campo === undefined)) {
    throw new ErroDePedidoDeTarefa('Uma das perguntas não existe no planejamento.');
  }
  return campos as Campo[];
}

/**
 * Confere o pedido e monta o que a tarefa precisa. Lança `ErroDePedidoDeTarefa` se o pedido não
 * serve (o servidor responde 400 antes de criar o trabalho). `undefined`: não é uma tarefa
 * estruturada do planejamento.
 */
export function prepararTarefaEstruturada(
  tarefa: TarefaDeIA,
  parametros: Record<string, unknown>,
  historia: Historia | undefined,
): PreparoEstruturado | undefined {
  const exigirHistoria = (): Historia => {
    if (!historia) throw new ErroDePedidoDeTarefa('Essa tarefa precisa de uma história.');
    return historia;
  };

  switch (tarefa) {
    case 'ideias_de_premissa': {
      const tema = typeof parametros.tema === 'string' ? parametros.tema.trim() : '';
      return {
        esquema: IdeiasDePremissa,
        dados: { tema, evitar: listaDeTextos(parametros.evitar) },
      };
    }

    case 'sugerir_opcoes': {
      exigirHistoria();
      const campo = campoDosParametros(parametros);
      return {
        esquema: esquemaDeSugestoes(campo),
        dados: {
          rotulo: campo.rotulo,
          dica: campo.dica,
          quantas: quantasSugestoes(campo),
          opcoes: temOpcoesFechadas(campo) ? opcoesValidas(campo) : [],
          evitar: listaDeTextos(parametros.evitar),
        },
      };
    }

    case 'decidir_por_mim': {
      const campos = camposParaDecidir(parametros, exigirHistoria());
      if (campos.length === 0) throw new ErroDePedidoDeTarefa('Não há nada para decidir.');
      return {
        esquema: esquemaDeDecisoes(campos),
        dados: {
          campos: campos.map((campo) => ({
            id: campo.id,
            rotulo: campo.rotulo,
            dica: campo.dica,
            multipla: campo.tipo === 'multipla',
            opcoes: temOpcoesFechadas(campo) ? opcoesValidas(campo) : [],
          })),
        },
      };
    }

    case 'sugerir_titulos': {
      const atual = exigirHistoria();
      if (!atual.premissa.valor?.trim()) {
        throw new ErroDePedidoDeTarefa('Escreva a premissa antes de pedir títulos.');
      }
      return { esquema: TitulosSugeridos, dados: { evitar: listaDeTextos(parametros.evitar) } };
    }

    default:
      return undefined;
  }
}
