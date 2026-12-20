import { z } from 'zod';
import { DataHora, Id, IdDoModelo, Provedor } from './comuns.ts';

/** Tarefas de IA da Etapa 1 (04_ia.md, seção 8). As das etapas seguintes entram com os seus marcos. */
export const TarefaDeIA = z.enum([
  'ideias_de_premissa',
  'sugerir_opcoes',
  'decidir_por_mim',
  'sugerir_titulos',
  'plano_de_cenas',
  'escrever_cena',
  'escrever_capitulo_curto',
  'continuar',
  'localizar_mudanca',
  'reescrever_cena',
  'testar_ia',
  'criar_personagem',
  'testar_voz',
  'resumir_personagem',
  'sugerir_acontecimentos',
  'gerar_biblia',
  'refazer_secao_biblia',
  'condensar_biblia',
  'sugerir_numero_de_capitulos',
  'mapa_de_capitulos',
  'replanejar_capitulo',
  'replanejar_restante',
  'transformar_em_serie',
  'registrar_continuidade',
  'revisar_capitulo',
  'reescrever_trecho',
  'generalizar_preferencia',
  'planejar_surpresas',
]);
export type TarefaDeIA = z.infer<typeof TarefaDeIA>;

export const Receita = z.enum([
  'gerar_capitulo',
  'continuar_capitulo',
  'refazer_capitulo',
  'mudar_algo',
  'ajuste_rapido',
  'tarefa_rapida',
  'gerar_biblia',
  'refazer_secao_biblia',
  'condensar_biblia',
  'gerar_mapa',
  'replanejar_capitulo',
  'replanejar_restante',
  'transformar_em_serie',
  'registrar_continuidade',
  'revisar_capitulo',
  'reescrever_trecho',
]);
export type Receita = z.infer<typeof Receita>;

export const EstadoDoTrabalho = z.enum([
  'na_fila',
  'rodando',
  'pausado',
  'aguardando_decisao',
  'concluido',
  'falhou',
  'cancelado',
  'interrompido',
]);
export type EstadoDoTrabalho = z.infer<typeof EstadoDoTrabalho>;

export const Passo = z.object({
  numero: z.number().int().positive(),
  /** "Cena 3 de 8" */
  rotulo: z.string(),
  tarefa: TarefaDeIA,
  estado: z.enum(['pendente', 'rodando', 'concluido', 'falhou']),
  modelo: IdDoModelo.optional(),
  inicio: DataHora.optional(),
  fim: DataHora.optional(),
  palavras: z.number().int().optional(),
  tokens: z
    .object({ entrada: z.number().int(), saida: z.number().int(), cacheLido: z.number().int() })
    .optional(),
});
export type Passo = z.infer<typeof Passo>;

export const Trabalho = z.object({
  formato: z.literal(1),
  id: Id,
  receita: Receita,
  faixa: z.enum(['longa', 'rapida']),
  historiaId: Id.optional(),
  capitulo: z.number().int().positive().optional(),
  parametros: z.record(z.string(), z.unknown()),
  estado: EstadoDoTrabalho,
  criadoEm: DataHora,
  iniciadoEm: DataHora.optional(),
  terminadoEm: DataHora.optional(),
  passos: z.array(Passo),
  decisao: z
    .object({
      motivo: z.enum(['cota', 'erro']),
      opcoes: z.array(z.string()),
      ate: DataHora.optional(),
    })
    .optional(),
  erro: z.object({ codigo: z.string(), mensagem: z.string() }).optional(),
  /** "Esperar a cota e continuar sozinho". */
  agendadoPara: DataHora.optional(),
});
export type Trabalho = z.infer<typeof Trabalho>;

/** Uma linha de `registros/uso-AAAA-MM.jsonl`. */
export const LinhaDeUso = z.object({
  em: DataHora,
  tarefa: TarefaDeIA,
  historia: Id.optional(),
  provedor: Provedor,
  modelo: z.string(),
  segundos: z.number(),
  tokens: z.object({ entrada: z.number(), saida: z.number(), cacheLido: z.number() }),
  resultado: z.string(),
  cota: z.object({ cincoHoras: z.number().optional(), semana: z.number().optional() }).optional(),
});
export type LinhaDeUso = z.infer<typeof LinhaDeUso>;
