import { existsSync, promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Handlebars from 'handlebars';
import { TAREFAS, type Escolha, type RegraRapida, type TarefaDeIA } from '@gc/compartilhado';
import { instrucaoBase } from './instrucaoBase.ts';
import { aplicarOrcamento, type Camada, type NomeDaCamada } from './orcamento.ts';

const PASTA_DOS_MODELOS = join(dirname(fileURLToPath(import.meta.url)), 'modelos');

/** Não há modelo de pedido para a tarefa (ela chega com o marco dela). */
export class ErroDeTarefaIndisponivel extends Error {
  constructor(public readonly tarefa: TarefaDeIA) {
    super(`A tarefa ${tarefa} ainda não está disponível.`);
    this.name = 'ErroDeTarefaIndisponivel';
  }
}

export function tarefaTemModelo(tarefa: TarefaDeIA, pasta: string = PASTA_DOS_MODELOS): boolean {
  return existsSync(join(pasta, `${tarefa}.hbs`));
}

const compilados = new Map<string, HandlebarsTemplateDelegate>();

async function modeloDa(tarefa: TarefaDeIA, pasta: string): Promise<HandlebarsTemplateDelegate> {
  const caminho = join(pasta, `${tarefa}.hbs`);
  const guardado = compilados.get(caminho);
  if (guardado) return guardado;
  let fonte: string;
  try {
    fonte = await fs.readFile(caminho, 'utf8');
  } catch (erro) {
    if ((erro as { code?: string }).code === 'ENOENT') throw new ErroDeTarefaIndisponivel(tarefa);
    throw erro;
  }
  // Sem escape de HTML: o pedido é texto puro, e `&` ou `<` não podem virar `&amp;` nem `&lt;`.
  const modelo = Handlebars.compile(fonte, { noEscape: true });
  compilados.set(caminho, modelo);
  return modelo;
}

const ROTULO_DA_ORIGEM = {
  eu: 'definido pelo leitor: não alterar',
  ia: 'decidido pela IA: pode desenvolver',
} as const;

export interface EscolhaComRotulo {
  rotulo: string;
  escolha: Escolha;
}

/**
 * As escolhas do planejamento, cada uma com a origem por extenso, para a IA saber o que pode
 * desenvolver (04_ia.md, seção 9.1).
 */
export function formatarEscolhas(escolhas: EscolhaComRotulo[]): string {
  return escolhas
    .map(({ rotulo, escolha }) => {
      if (escolha.livre) return `${rotulo}: livre  [a IA decide caso a caso]`;
      if (escolha.origem === 'aberto' || escolha.valor === undefined || escolha.valor === '') {
        return `${rotulo}: em aberto  [ainda não decidido]`;
      }
      const marca = ROTULO_DA_ORIGEM[escolha.origem];
      const travada = escolha.travada ? '; nunca mudar' : '';
      return `${rotulo}: ${escolha.valor}  [${marca}${travada}]`;
    })
    .join('\n');
}

/** As regras rápidas ativas, agrupadas em "fazer" e "evitar". Regra desativada não entra. */
export function formatarRegras(regras: readonly RegraRapida[]): string {
  const ativas = regras.filter((regra) => regra.ativa);
  const fazer = ativas.filter((regra) => regra.tipo === 'fazer');
  const evitar = ativas.filter((regra) => regra.tipo === 'evitar');
  const partes: string[] = [];
  if (fazer.length > 0)
    partes.push(`Fazer:\n${fazer.map((regra) => `- ${regra.texto}`).join('\n')}`);
  if (evitar.length > 0) {
    partes.push(`Evitar:\n${evitar.map((regra) => `- ${regra.texto}`).join('\n')}`);
  }
  return partes.join('\n\n');
}

export interface EntradaDoPedido {
  tarefa: TarefaDeIA;
  /** Camada 2: o guia de preferências inteiro. */
  guia: string;
  /** Camada 3: todas as regras; só as ativas entram. */
  regras: readonly RegraRapida[];
  /** Camada 3, depois das regras: comentários meus sobre capítulos antigos (opcional, 4.3). */
  avaliacoes?: string;
  /** Camada 4: escolhas e fichas, já formatadas. */
  historia?: string;
  /** Camada 5: bíblia aprovada (Etapa 2). */
  biblia?: string;
  /** Camada 6: continuidade (Etapa 3). */
  continuidade?: string;
  /** Camada 7: final do capítulo anterior (Etapa 3). */
  capituloAnterior?: string;
  /** Camada 8: plano do capítulo, com a cena atual marcada. */
  plano?: string;
  /** Camada 9: texto já escrito deste capítulo. */
  textoJaEscrito?: string;
  /** Variáveis do modelo da tarefa (camada 10). */
  dados?: Record<string, unknown>;
  /** Para testes: outra pasta de modelos. */
  pastaDosModelos?: string;
}

export interface PedidoMontado {
  sistema: string;
  mensagem: string;
  estruturada: boolean;
  tokensPorCamada: Record<string, number>;
  avisos: string[];
}

const tem = (texto: string | undefined): texto is string =>
  texto !== undefined && texto.trim() !== '';

function envolver(etiqueta: string, texto: string): string {
  return `<${etiqueta}>\n${texto.trim()}\n</${etiqueta}>`;
}

/**
 * Monta o pedido em camadas, sempre na mesma ordem, do mais fixo para o mais específico
 * (04_ia.md, seção 9). As camadas 1 a 3 vão no sistema; as outras, na mensagem, com a tarefa
 * por último. Partes que se repetem (guia, bíblia) ficam no começo para o cache do programa.
 */
export async function montarPedido(entrada: EntradaDoPedido): Promise<PedidoMontado> {
  const info = TAREFAS[entrada.tarefa];
  const modelo = await modeloDa(entrada.tarefa, entrada.pastaDosModelos ?? PASTA_DOS_MODELOS);
  const tarefa = modelo(entrada.dados ?? {}).trim();

  const regras = [formatarRegras(entrada.regras), entrada.avaliacoes?.trim() ?? '']
    .filter((parte) => parte !== '')
    .join('\n\n');
  const candidatas: [NomeDaCamada, string, string | undefined][] = [
    ['papel', 'papel', instrucaoBase(info.estruturada)],
    ['guia', 'guia', tem(entrada.guia) ? entrada.guia : undefined],
    ['regras', 'regras', regras || undefined],
    ['historia', 'historia', entrada.historia],
    ['biblia', 'biblia', entrada.biblia],
    ['continuidade', 'continuidade', entrada.continuidade],
    ['capitulo_anterior', 'capitulo_anterior', entrada.capituloAnterior],
    ['plano', 'plano', entrada.plano],
    ['texto_ja_escrito', 'texto_ja_escrito', entrada.textoJaEscrito],
    ['tarefa', 'tarefa', tarefa],
  ];
  const camadas: Camada[] = candidatas
    .filter((candidata): candidata is [NomeDaCamada, string, string] => tem(candidata[2]))
    .map(([nome, , texto]) => ({ nome, texto }));

  const orcamento = aplicarOrcamento(camadas);
  const texto = (nome: NomeDaCamada): string | undefined =>
    orcamento.camadas.find((camada) => camada.nome === nome)?.texto;

  const sistema = [
    texto('papel'),
    texto('guia') ? envolver('guia', texto('guia') ?? '') : undefined,
    texto('regras') ? envolver('regras', texto('regras') ?? '') : undefined,
  ]
    .filter(tem)
    .join('\n\n');

  // A tarefa já vem com as suas próprias etiquetas (<tarefa>…</tarefa>) no modelo.
  const mensagem = [
    texto('historia') ? envolver('historia', texto('historia') ?? '') : undefined,
    texto('biblia') ? envolver('biblia', texto('biblia') ?? '') : undefined,
    texto('continuidade') ? envolver('continuidade', texto('continuidade') ?? '') : undefined,
    texto('capitulo_anterior')
      ? envolver('capitulo_anterior', texto('capitulo_anterior') ?? '')
      : undefined,
    texto('plano') ? envolver('plano', texto('plano') ?? '') : undefined,
    texto('texto_ja_escrito')
      ? envolver('texto_ja_escrito', texto('texto_ja_escrito') ?? '')
      : undefined,
    texto('tarefa'),
  ]
    .filter(tem)
    .join('\n\n');

  return {
    sistema,
    mensagem,
    estruturada: info.estruturada,
    tokensPorCamada: orcamento.tokensPorCamada,
    avisos: orcamento.avisos,
  };
}
