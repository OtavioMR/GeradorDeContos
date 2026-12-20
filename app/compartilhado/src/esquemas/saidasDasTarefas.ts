import { z } from 'zod';
import { opcoesValidas, temOpcoesFechadas, type CampoBase } from '../campos.ts';
import { CAMPOS_DA_FICHA } from '../ficha.ts';
import { GravidadeDeAviso, TipoDeAvisoDeRevisao, TipoDeFinal } from './capitulo.ts';
import { Origem, type Escolha } from './comuns.ts';
import type { IdDaSecaoDaBiblia } from './biblia.ts';
import { TipoDeFatoFixo } from './continuidade.ts';
import { MAX_CAPITULOS_DA_SERIE, MIN_CAPITULOS_DA_SERIE, MomentoDoConto } from './historia.ts';

/**
 * O formato JSON de cada tarefa estruturada (04_ia.md, seção 8). O mesmo esquema vira o
 * `--json-schema` do pedido e confere a resposta (todo dado que vem da IA passa pelo zod).
 * Atenção: nada de `minLength` grande, porque a IA de teste preenche textos com o mínimo.
 */

const Texto = z.string().trim().min(1);

export const Ideia = z.object({
  titulo: Texto.describe('Título curto, de 2 a 6 palavras'),
  premissa: Texto.describe('A ideia em duas frases'),
  gancho: Texto.describe('O que prende o leitor, em uma frase'),
  genero: Texto.describe('O gênero principal'),
});
export type Ideia = z.infer<typeof Ideia>;

export const IdeiasDePremissa = z.object({ ideias: z.array(Ideia).length(3) });
export type IdeiasDePremissa = z.infer<typeof IdeiasDePremissa>;

export const OpcaoSugerida = z.object({
  valor: Texto,
  motivo: Texto.describe('Uma frase explicando por que combina com a história'),
});
export type OpcaoSugerida = z.infer<typeof OpcaoSugerida>;

export const TitulosSugeridos = z.object({ titulos: z.array(Texto).length(5) });
export type TitulosSugeridos = z.infer<typeof TitulosSugeridos>;

export interface DecisaoDaIA {
  valor: string;
  justificativa: string;
}
export type DecisoesDaIA = Record<string, DecisaoDaIA>;

/** Quantas sugestões cabem num campo: três, ou menos se o campo só tem duas opções. */
export function quantasSugestoes(campo: CampoBase): number {
  const fechado = campo.tipo !== 'texto' && opcoesValidas(campo).length > 0;
  return fechado ? Math.min(3, opcoesValidas(campo).length) : 3;
}

/**
 * O esquema das sugestões de um campo. Nos campos de lista fechada o valor só pode ser uma das
 * opções (inclusive "Misto", quando o campo permite).
 */
export function esquemaDeSugestoes(campo: CampoBase) {
  const opcoes = opcoesValidas(campo);
  const valor = campo.tipo !== 'texto' && opcoes.length > 0 ? z.enum(opcoes as [string]) : Texto;
  return z.object({
    opcoes: z
      .array(z.object({ valor, motivo: OpcaoSugerida.shape.motivo }))
      .length(quantasSugestoes(campo)),
  });
}

/**
 * O esquema de "Decide por mim": uma decisão para cada campo pedido, com o valor e uma frase de
 * motivo. Na escolha múltipla o valor é uma lista de opções (junta-se com vírgula depois).
 */
export function esquemaDeDecisoes(campos: readonly CampoBase[]) {
  const forma: Record<string, z.ZodType> = {};
  for (const campo of campos) {
    const opcoes = opcoesValidas(campo);
    let valor: z.ZodType;
    if (campo.tipo === 'multipla' && opcoes.length > 0) {
      valor = z.array(z.enum(opcoes as [string])).min(1);
    } else if (temOpcoesFechadas(campo) && opcoes.length > 0) {
      valor = z.enum(opcoes as [string]);
    } else {
      valor = Texto;
    }
    forma[campo.id] = z.object({
      valor,
      justificativa: Texto.describe('Uma frase explicando a escolha'),
    });
  }
  return z.object({ decisoes: z.object(forma) });
}

/** Junta o valor devolvido pela IA ("Romance" ou ["Romance","Suspense"]) no texto que se grava. */
export function valorDaDecisao(bruto: unknown): string {
  return Array.isArray(bruto) ? bruto.join(', ') : String(bruto);
}

/**
 * O plano de cenas de um capítulo (03_dados.md, seção 5.3), com tantas cenas quanto o tamanho pede.
 * Os alvos de palavras não vêm da IA: o app calcula e recalcula cena a cena (04_ia.md, 11.2).
 */
export function esquemaDoPlano(cenas: number) {
  return z.object({
    titulo: Texto.describe('O título do capítulo, curto e sem aspas'),
    cenas: z
      .array(
        z.object({
          objetivo: Texto.describe('O que tem que acontecer nesta cena, em uma ou duas frases'),
          local: Texto.describe('Onde a cena se passa'),
          momento: Texto.describe('Quando: dia, hora, clima'),
          personagens: z.array(Texto).describe('Quem aparece na cena'),
          avancoEmocional: Texto.describe('O que muda entre os personagens nesta cena'),
        }),
      )
      .length(cenas),
    final: z.object({
      tipo: TipoDeFinal.describe('Como o capítulo termina'),
      descricao: Texto.describe('O que acontece no último momento do capítulo'),
    }),
  });
}
export type PlanoDaIA = z.infer<ReturnType<typeof esquemaDoPlano>>;

/** `localizar_mudanca`: quais cenas mudam e o que muda em cada uma (04_ia.md, seção 11.5). */
export function esquemaDeMudancas(cenas: number) {
  return z.object({
    mudancas: z
      .array(
        z.object({
          cena: z.number().int().min(1).max(cenas).describe('O número da cena que precisa mudar'),
          oQueMudar: Texto.describe('O que muda nesta cena, em uma ou duas frases'),
        }),
      )
      .min(1),
  });
}

/**
 * `criar_personagem`: a ficha inteira (01_produto.md, seção 4.2), montada a partir do catálogo
 * da ficha. Nos campos de lista fechada a IA só pode usar as opções do catálogo.
 */
export function esquemaDaFicha() {
  const forma: Record<string, z.ZodType> = {};
  for (const campo of CAMPOS_DA_FICHA) {
    const opcoes = opcoesValidas(campo);
    if (campo.tipo === 'multipla' && opcoes.length > 0) {
      forma[campo.id] = z.array(z.enum(opcoes as [string])).min(1);
    } else if (temOpcoesFechadas(campo) && opcoes.length > 0) {
      forma[campo.id] = z.enum(opcoes as [string]);
    } else {
      forma[campo.id] = Texto.describe(campo.dica);
    }
  }
  return z.object({
    ficha: z.object(forma),
    resumo: Texto.max(300).describe(
      'Quem é o personagem numa linha só (até 20 palavras), com o que ele tem de mais específico',
    ),
  });
}

/**
 * `testar_voz` (01_produto.md, seção 4.3): três falas curtas do personagem, uma em cada situação
 * de `SITUACOES_DA_VOZ`.
 */
export const FalasDeTeste = z.object({
  irritado: Texto.max(1000).describe('Uma fala curta do personagem irritado, com travessão'),
  carinho: Texto.max(1000).describe('Uma fala curta do personagem com carinho, com travessão'),
  ciume: Texto.max(1000).describe('Uma fala curta do personagem com ciúme, com travessão'),
});
export type FalasDeTeste = z.infer<typeof FalasDeTeste>;

/** `resumir_personagem`: quem é o personagem, numa linha. */
export const ResumoDoPersonagem = z.object({
  resumo: Texto.max(300).describe('Quem é o personagem numa linha só (até 20 palavras)'),
});
export type ResumoDoPersonagem = z.infer<typeof ResumoDoPersonagem>;

/** A ficha devolvida pela IA, campo a campo, com a marca "A IA decidiu" (até eu revisar). */
export function escolhasDaFicha(ficha: Record<string, unknown>): Record<string, Escolha> {
  const escolhas: Record<string, Escolha> = {};
  for (const campo of CAMPOS_DA_FICHA) {
    const bruto = ficha[campo.id];
    if (bruto === undefined || bruto === null) continue;
    const valor = valorDaDecisao(bruto).trim();
    if (valor !== '') escolhas[campo.id] = { valor, origem: 'ia' };
  }
  return escolhas;
}

/**
 * `sugerir_acontecimentos` (Rodada 5): três grandes acontecimentos que nascem dos personagens, cada
 * um com o momento aproximado do conto e o motivo numa frase. Eu aceito ou descarto cada um.
 */
export const AcontecimentoSugerido = z.object({
  descricao: Texto.max(300).describe('O acontecimento numa frase, sem resolver o que vem depois'),
  momento: MomentoDoConto.describe('Onde cai no conto: comeco, meio ou fim'),
  motivo: Texto.max(300).describe('Por que nasce destes personagens, numa frase curta'),
});
export type AcontecimentoSugerido = z.infer<typeof AcontecimentoSugerido>;

export const AcontecimentosSugeridos = z.object({
  acontecimentos: z.array(AcontecimentoSugerido).length(3),
});
export type AcontecimentosSugeridos = z.infer<typeof AcontecimentosSugeridos>;

/**
 * `planejar_surpresas` (modo surpresa, 04_ia.md): reviravoltas que ficam escondidas de mim até
 * aparecerem no texto. Numa série vale o `capitulo`; num conto, o `momento`.
 */
export const SurpresaPlanejada = z.object({
  descricao: Texto.max(300).describe(
    'A reviravolta numa ou duas frases: o que acontece e por que muda a leitura da história',
  ),
  capitulo: z
    .number()
    .int()
    .min(1)
    .max(100)
    .describe('Série: o número do capítulo em que a surpresa aparece. Conto: sempre 1'),
  momento: MomentoDoConto.describe(
    'Conto: onde cai (comeco, meio ou fim). Série: onde cai dentro do capítulo',
  ),
});
export type SurpresaPlanejada = z.infer<typeof SurpresaPlanejada>;

export const SurpresasPlanejadas = z.object({
  surpresas: z.array(SurpresaPlanejada).min(1).max(3),
});
export type SurpresasPlanejadas = z.infer<typeof SurpresasPlanejadas>;

/** Um item de bíblia devolvido pela IA. */
export const ItemDaBibliaDaIA = z.object({
  texto: Texto.describe('Um a três parágrafos curtos em Markdown simples'),
  origem: Origem.describe(
    'eu se veio do leitor, ia se a IA desenvolveu, aberto se ficou em aberto',
  ),
});
export type ItemDaBibliaDaIA = z.infer<typeof ItemDaBibliaDaIA>;

/**
 * `gerar_biblia`: bíblia estruturada com chaves fixas por seção (compatível com `--json-schema`
 * e com o provedor falso). Sem `minLength` grande para o provedor falso passar.
 */
export function esquemaDaBiblia(secoes: readonly IdDaSecaoDaBiblia[]) {
  const forma: Record<string, z.ZodType> = {};
  for (const secao of secoes) {
    forma[secao] = z.array(ItemDaBibliaDaIA).min(1);
  }
  return z.object({ secoes: z.object(forma) });
}

/** `refazer_secao_biblia`: novos itens não travados para uma seção. */
export const SecaoDaBibliaDaIA = z.object({
  itens: z.array(ItemDaBibliaDaIA).min(1),
});
export type SecaoDaBibliaDaIA = z.infer<typeof SecaoDaBibliaDaIA>;

/** `condensar_biblia`: versão curta da bíblia aprovada para pedidos que passem do teto. */
export const BibliaCondensada = z.object({
  resumo: Texto.describe('Versão condensada da bíblia em Markdown, mantendo os fatos essenciais'),
});
export type BibliaCondensada = z.infer<typeof BibliaCondensada>;

/** `sugerir_numero_de_capitulos`: sugestão de tamanho para uma série. */
export const NumeroDeCapitulosSugerido = z.object({
  capitulos: z
    .number()
    .int()
    .min(MIN_CAPITULOS_DA_SERIE)
    .max(MAX_CAPITULOS_DA_SERIE)
    .describe('Número ideal de capítulos para desenvolver esta premissa'),
  motivo: Texto.max(300).describe(
    'Uma frase curta explicando por que esse número combina com a história',
  ),
});
export type NumeroDeCapitulosSugerido = z.infer<typeof NumeroDeCapitulosSugerido>;

/** Um capítulo planejado devolvido por `mapa_de_capitulos` ou `replanejar_capitulo`. */
export const CapituloPlanejadoDaIA = z.object({
  tituloProvisorio: Texto.max(160).describe('Título provisório curto, sem aspas nem número'),
  objetivo: Texto.max(800).describe(
    'O que precisa acontecer neste capítulo, em uma ou duas frases',
  ),
  cenasPrincipais: z
    .array(Texto.max(400))
    .min(2)
    .max(10)
    .describe('Lista das principais cenas do capítulo, em ordem'),
  avancoEmocional: Texto.max(600).describe(
    'O que muda emocionalmente entre os personagens neste capítulo',
  ),
  conflito: Texto.max(600).describe('O principal conflito ou tensão do capítulo'),
  final: z.object({
    tipo: TipoDeFinal.describe(
      'Como o capítulo termina: varie entre gancho, decisao, calmo e revelacao',
    ),
    descricao: Texto.max(400).describe('O que acontece no último momento do capítulo'),
  }),
  acontecimentos: z
    .array(z.string())
    .describe('Ids dos acontecimentos obrigatórios da rodada 5 que caem neste capítulo'),
});
export type CapituloPlanejadoDaIA = z.infer<typeof CapituloPlanejadoDaIA>;

/** `mapa_de_capitulos`: exatamente `quantidade` capítulos planejados em ordem. */
export function esquemaDoMapa(quantidade: number) {
  return z.object({
    capitulos: z.array(CapituloPlanejadoDaIA).length(quantidade),
  });
}

/**
 * `transformar_em_serie`: a bíblia ampliada (todas as seções) e o mapa, com o conto já escrito
 * como capítulo 1.
 */
export function esquemaDaTransformacao(secoes: readonly IdDaSecaoDaBiblia[], quantidade: number) {
  return z.object({
    secoes: esquemaDaBiblia(secoes).shape.secoes,
    capitulos: z.array(CapituloPlanejadoDaIA).length(quantidade),
  });
}

/**
 * `registrar_continuidade`: saída estruturada de continuidade de um capítulo (03_dados.md, 7.1).
 * Usa `z.array(Texto).length(2)` em `entre` (não `z.tuple`) para compatibilidade com
 * `--json-schema` e com o `ProvedorFalso`.
 */
export const RegistroDeContinuidadeDaIA = z.object({
  periodo: Texto.describe('Quando a ação do capítulo acontece (ex.: sábado, 14 de março, manhã)'),
  resumoFactual: Texto.describe('O que aconteceu de fato no capítulo, sem interpretação inventada'),
  resumoCurto: Texto.max(300).describe('Uma frase curta para a linha do tempo'),
  personagens: z.array(
    z.object({
      nome: Texto,
      estadoEmocional: Texto,
      sabeAgora: z.array(Texto),
      esconde: z.array(Texto),
      mudou: z.string().trim().optional(),
    }),
  ),
  relacoes: z.array(
    z.object({
      entre: z.array(Texto).length(2).describe('Os dois nomes do par'),
      proximidade: z.number().int().min(1).max(5),
      confianca: z.number().int().min(1).max(5),
      tensao: z.number().int().min(1).max(5),
      nota: z.string().trim(),
    }),
  ),
  revelado: z.array(
    z.object({
      fato: Texto,
      para: z.array(Texto).describe('Quem ficou sabendo ("leitor" ou nomes)'),
    }),
  ),
  escondido: z.array(
    z.object({
      fato: Texto,
      quemSabe: z.array(Texto),
      quemSuspeita: z.array(Texto),
      quemAcreditaErrado: z.array(
        z.object({
          quem: Texto,
          acredita: Texto,
        }),
      ),
    }),
  ),
  pendencias: z.array(
    z.object({
      id: z.string().trim().optional(),
      descricao: Texto,
      estado: z.enum(['aberta', 'resolvida']),
      desde: z.number().int().positive(),
    }),
  ),
  fatosFixos: z.array(
    z.object({
      fato: Texto,
      tipo: TipoDeFatoFixo,
    }),
  ),
  proximoPasso: Texto.describe('O que tende a acontecer ou ser retomado no capítulo seguinte'),
});
export type RegistroDeContinuidadeDaIA = z.infer<typeof RegistroDeContinuidadeDaIA>;

/** `revisar_capitulo`: revisão automática de um capítulo (04_ia.md, seção 12.4). */
export const AvisoDeRevisaoDaIA = z.object({
  tipo: TipoDeAvisoDeRevisao.describe('continuidade, contradicao, repeticao, nome ou tempo'),
  gravidade: GravidadeDeAviso.describe('alta, media ou baixa'),
  trecho: Texto.describe('Citação EXATA do capítulo, copiada caractere por caractere'),
  problema: Texto.describe('Explicação clara do problema encontrado'),
  sugestao: Texto.describe('Texto exato que substitui o trecho'),
  referencia: Texto.describe('Onde está a base do problema (ex.: capítulo 3, cena 2)'),
});
export type AvisoDeRevisaoDaIA = z.infer<typeof AvisoDeRevisaoDaIA>;

export const RevisaoDaIA = z.object({
  avisos: z.array(AvisoDeRevisaoDaIA),
});
export type RevisaoDaIA = z.infer<typeof RevisaoDaIA>;

/**
 * `generalizar_preferencia` (04_ia.md, seção 11.5): a regra curta que nasce de um "Mudar algo".
 * Eu leio, edito e decido se guardo (05_interface.md, seção 7.6).
 */
export const PreferenciaProposta = z.object({
  texto: Texto.max(200).describe(
    'A regra numa frase curta e geral, sem nomes de personagens nem de lugares desta história',
  ),
  tipo: z.enum(['fazer', 'evitar']).describe('fazer: algo a buscar; evitar: algo a não fazer'),
});
export type PreferenciaProposta = z.infer<typeof PreferenciaProposta>;
