import type { z } from 'zod';
import {
  AcontecimentosSugeridos,
  CAMPOS_DA_FICHA,
  FalasDeTeste,
  IdeiasDePremissa,
  NumeroDeCapitulosSugerido,
  PreferenciaProposta,
  SurpresasPlanejadas,
  capituloDoAcontecimento,
  PAPEIS,
  ResumoDoPersonagem,
  TAMANHOS,
  TitulosSugeridos,
  camposQueAIaDecide,
  campoDaFichaPorId,
  campoPorId,
  esquemaDaFicha,
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  palavrasAlvoDoTamanho,
  quantasSugestoes,
  opcoesValidas,
  temOpcoesFechadas,
  type Campo,
  type CampoBase,
  type Historia,
  type Personagem,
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
  'criar_personagem',
  'testar_voz',
  'resumir_personagem',
  'sugerir_acontecimentos',
  'sugerir_numero_de_capitulos',
  'generalizar_preferencia',
  'planejar_surpresas',
];

/** Com `parametros.personagemId`, as tarefas de sugerir e decidir valem para a ficha. */
export const MENSAGEM_INSPIRADO_EM_MIM =
  'A IA não inventa nada sobre um personagem inspirado em você.';

/** O que a tarefa precisa saber além dos parâmetros e da história. */
export interface ContextoDaTarefa {
  /** O personagem de `parametros.personagemId` (da galeria, ou a cópia da história). */
  personagem?: Personagem | undefined;
  /** Nomes que a galeria já tem (`criar_personagem` não repete). */
  nomesExistentes?: readonly string[];
}

const listaDeTextos = (valor: unknown): string[] =>
  Array.isArray(valor) ? valor.filter((item): item is string => typeof item === 'string') : [];

function campoDosParametros(
  parametros: Record<string, unknown>,
  personagem: Personagem | undefined,
): CampoBase {
  const id = typeof parametros.campo === 'string' ? parametros.campo : undefined;
  const campo = id === undefined ? undefined : personagem ? campoDaFichaPorId(id) : campoPorId(id);
  if (!campo) {
    throw new ErroDePedidoDeTarefa(
      personagem ? 'Esse campo não existe na ficha.' : 'Essa pergunta não existe no planejamento.',
    );
  }
  return campo;
}

function camposParaDecidir(
  parametros: Record<string, unknown>,
  historia: Historia | undefined,
  personagem: Personagem | undefined,
): CampoBase[] {
  const pedidos = listaDeTextos(parametros.campos);
  if (personagem) {
    // Sem lista, decide o que ainda está vazio na ficha.
    if (pedidos.length === 0) {
      return CAMPOS_DA_FICHA.filter(
        (campo) => (personagem.campos[campo.id]?.valor ?? '').trim() === '',
      );
    }
    const campos = pedidos.map((id) => campoDaFichaPorId(id));
    if (campos.some((campo) => campo === undefined)) {
      throw new ErroDePedidoDeTarefa('Um dos campos não existe na ficha.');
    }
    return campos as CampoBase[];
  }
  if (!historia) throw new ErroDePedidoDeTarefa('Essa tarefa precisa de uma história.');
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
  contexto: ContextoDaTarefa = {},
): PreparoEstruturado | undefined {
  const { personagem } = contexto;
  const quer = typeof parametros.personagemId === 'string';
  if (quer && !personagem) throw new ErroDePedidoDeTarefa('Não achei esse personagem.');
  const sobreOPersonagem = tarefa === 'testar_voz' || tarefa === 'resumir_personagem';
  if (sobreOPersonagem && !quer)
    throw new ErroDePedidoDeTarefa('Essa tarefa precisa de um personagem.');
  if (
    personagem?.inspiradoEmMim &&
    (tarefa === 'sugerir_opcoes' || tarefa === 'decidir_por_mim' || sobreOPersonagem)
  ) {
    throw new ErroDePedidoDeTarefa(MENSAGEM_INSPIRADO_EM_MIM);
  }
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
      if (!personagem) exigirHistoria();
      const campo = campoDosParametros(parametros, personagem);
      return {
        esquema: esquemaDeSugestoes(campo),
        dados: {
          rotulo: campo.rotulo,
          dica: campo.dica,
          personagem: personagem !== undefined,
          quantas: quantasSugestoes(campo),
          opcoes: temOpcoesFechadas(campo) ? opcoesValidas(campo) : [],
          evitar: listaDeTextos(parametros.evitar),
        },
      };
    }

    case 'decidir_por_mim': {
      const campos = camposParaDecidir(parametros, historia, personagem);
      if (campos.length === 0) throw new ErroDePedidoDeTarefa('Não há nada para decidir.');
      return {
        esquema: esquemaDeDecisoes(campos),
        dados: {
          personagem: personagem !== undefined,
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

    case 'criar_personagem': {
      const papel = typeof parametros.papel === 'string' ? parametros.papel.trim() : '';
      if (papel !== '' && !(PAPEIS as readonly string[]).includes(papel)) {
        throw new ErroDePedidoDeTarefa('Esse papel não existe.');
      }
      const ideia = typeof parametros.ideia === 'string' ? parametros.ideia.trim() : '';
      return {
        esquema: esquemaDaFicha(),
        dados: { ideia, papel, nomesExistentes: [...(contexto.nomesExistentes ?? [])] },
      };
    }

    case 'sugerir_titulos': {
      const atual = exigirHistoria();
      if (!atual.premissa.valor?.trim()) {
        throw new ErroDePedidoDeTarefa('Escreva a premissa antes de pedir títulos.');
      }
      return { esquema: TitulosSugeridos, dados: { evitar: listaDeTextos(parametros.evitar) } };
    }

    case 'testar_voz':
      return { esquema: FalasDeTeste, dados: { evitar: listaDeTextos(parametros.evitar) } };

    case 'sugerir_acontecimentos': {
      const atual = exigirHistoria();
      const momentos = { comeco: 'no começo', meio: 'no meio', fim: 'no fim' } as const;
      return {
        esquema: AcontecimentosSugeridos,
        dados: {
          evitar: listaDeTextos(parametros.evitar),
          jaEscolhidos: atual.acontecimentos
            .filter((item) => item.oculto !== true && item.descricao.trim() !== '')
            .map((item) => ({
              descricao: item.descricao.trim(),
              momento:
                typeof item.momento === 'string'
                  ? momentos[item.momento]
                  : `no capítulo ${item.momento.capitulo}`,
            })),
        },
      };
    }

    case 'planejar_surpresas': {
      const atual = exigirHistoria();
      if (!atual.premissa.valor?.trim()) {
        throw new ErroDePedidoDeTarefa('Escreva a premissa antes de planejar surpresas.');
      }
      const serie = atual.tipo === 'serie';
      const total = serie ? (atual.serie?.capitulosPlanejados ?? 1) : 1;
      const pedidas = Number(parametros.quantas);
      const quantas = Number.isInteger(pedidas) ? Math.min(3, Math.max(1, pedidas)) : 2;
      const momentos = { comeco: 'no começo', meio: 'no meio', fim: 'no fim' } as const;
      const quando = (momento: (typeof atual.acontecimentos)[number]['momento']) =>
        serie
          ? `no capítulo ${capituloDoAcontecimento(momento, total)}`
          : typeof momento === 'string'
            ? momentos[momento]
            : 'no meio';
      return {
        esquema: SurpresasPlanejadas,
        dados: {
          serie,
          capitulos: total,
          quantas,
          evitar: listaDeTextos(parametros.evitar),
          // As surpresas que já existem também entram: a IA que planeja é quem pode saber delas.
          jaExistem: atual.acontecimentos
            .filter((item) => item.descricao.trim() !== '')
            .map((item) => ({
              descricao: item.descricao.trim(),
              momento: quando(item.momento),
              surpresa: item.oculto === true,
            })),
        },
      };
    }

    case 'generalizar_preferencia': {
      const pedido = typeof parametros.pedido === 'string' ? parametros.pedido.trim() : '';
      if (pedido === '') throw new ErroDePedidoDeTarefa('Falta o pedido que virou a mudança.');
      return { esquema: PreferenciaProposta, dados: { pedido: pedido.slice(0, 2000) } };
    }

    case 'resumir_personagem':
      return { esquema: ResumoDoPersonagem, dados: {} };

    case 'sugerir_numero_de_capitulos': {
      const atual = exigirHistoria();
      if (!atual.premissa.valor?.trim()) {
        throw new ErroDePedidoDeTarefa(
          'Escreva a premissa antes de pedir uma sugestão de capítulos.',
        );
      }
      const tamanhoPadrao =
        atual.tamanho.tipo === 'personalizado'
          ? `personalizado (${palavrasAlvoDoTamanho(atual.tamanho).toLocaleString('pt-BR')} palavras)`
          : TAMANHOS[atual.tamanho.tipo].rotulo.toLowerCase();
      return { esquema: NumeroDeCapitulosSugerido, dados: { tamanhoPadrao } };
    }

    default:
      return undefined;
  }
}
