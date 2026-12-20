import { z } from 'zod';
import { DataHora, Id, Origem } from './comuns.ts';

/** As 12 seções da bíblia completa (séries) — 03_dados.md, seção 6.1. */
export const IDS_SECOES_DA_BIBLIA = [
  'identidade',
  'premissa',
  'sinopse',
  'personagens',
  'dinamica',
  'mundo',
  'linha_do_tempo',
  'conflitos',
  'segredos',
  'arcos',
  'estilo',
  'liberdade',
] as const;

/** No conto único a bíblia é curta (03_dados.md, seção 6.1, D73). */
export const IDS_SECOES_DO_CONTO = [
  'identidade',
  'premissa',
  'personagens',
  'dinamica',
  'estilo',
] as const;

export const IdDaSecaoDaBiblia = z.enum(IDS_SECOES_DA_BIBLIA);
export type IdDaSecaoDaBiblia = z.infer<typeof IdDaSecaoDaBiblia>;

export const TITULOS_SECOES_DA_BIBLIA: Record<IdDaSecaoDaBiblia, string> = {
  identidade: 'Título e identidade',
  premissa: 'Premissa',
  sinopse: 'Sinopse longa',
  personagens: 'Personagens',
  dinamica: 'Dinâmica dos relacionamentos',
  mundo: 'Mundo e ambientação',
  linha_do_tempo: 'Linha do tempo',
  conflitos: 'Conflitos',
  segredos: 'Segredos e revelações',
  arcos: 'Arcos',
  estilo: 'Regras de estilo',
  liberdade: 'Liberdade criativa',
};

export const DESCRICOES_SECOES_DA_BIBLIA: Record<IdDaSecaoDaBiblia, string> = {
  identidade: 'Título provisório ou final, gênero, subgêneros, tom, atmosfera e temas centrais.',
  premissa: 'A ideia central da história e o gancho emocional.',
  sinopse: 'Resumo detalhado do começo, desenvolvimento e fim previsto.',
  personagens: 'Ficha resumida, função e arco emocional de cada personagem.',
  dinamica: 'Como as relações começam, evoluem, entram em conflito e se transformam.',
  mundo: 'Época, cidade, lugares recorrentes e detalhes da rotina.',
  linha_do_tempo: 'Datas, idades e passagem de tempo ao longo da história.',
  conflitos: 'Conflitos internos, externos, românticos e familiares.',
  segredos: 'Quem sabe o quê, o que está escondido e quando cada revelação acontece.',
  arcos: 'Começo, viradas importantes e fim previsto.',
  estilo: 'Ponto de vista, tempo verbal, ritmo, voz narrativa e cuidados de linguagem.',
  liberdade: 'O que a IA pode inventar sozinha e o que não pode mudar.',
};

export const ItemDaBiblia = z.object({
  id: Id,
  /** Markdown curto (1 a 3 parágrafos). */
  texto: z.string(),
  origem: Origem,
  /** A IA nunca muda; "refazer seção" preserva. */
  travado: z.boolean().default(false),
  /** Modo surpresa (Etapa 4): escondido até ser revelado. */
  oculto: z.boolean().optional(),
  revelarNoCapitulo: z.number().int().positive().optional(),
  personagemId: Id.optional(),
});
export type ItemDaBiblia = z.infer<typeof ItemDaBiblia>;

export const SecaoDaBiblia = z.object({
  id: IdDaSecaoDaBiblia,
  titulo: z.string(),
  itens: z.array(ItemDaBiblia),
});
export type SecaoDaBiblia = z.infer<typeof SecaoDaBiblia>;

export const MotivoDaVersaoDaBiblia = z.enum(['gerada', 'secao_refeita', 'editada', 'restaurada']);
export type MotivoDaVersaoDaBiblia = z.infer<typeof MotivoDaVersaoDaBiblia>;

export const Biblia = z.object({
  formato: z.literal(1),
  versao: z.number().int().positive(),
  geradaEm: DataHora,
  alteradaEm: DataHora.optional(),
  motivo: MotivoDaVersaoDaBiblia.optional(),
  aprovadaEm: DataHora.optional(),
  secoes: z.array(SecaoDaBiblia),
  /** Versão condensada para pedidos quando a bíblia passa do teto (04_ia.md, seção 10). */
  resumoParaPedidos: z.string().optional(),
});
export type Biblia = z.infer<typeof Biblia>;

export const ResumoDeVersaoDaBiblia = z.object({
  versao: z.number().int().positive(),
  geradaEm: DataHora,
  alteradaEm: DataHora.optional(),
  motivo: MotivoDaVersaoDaBiblia.optional(),
  aprovada: z.boolean(),
  itens: z.number().int().nonnegative(),
});
export type ResumoDeVersaoDaBiblia = z.infer<typeof ResumoDeVersaoDaBiblia>;

/** Quais seções entram por padrão ao gerar a bíblia (D73). */
export function secoesParaHistoria(tipo: 'conto' | 'serie'): readonly IdDaSecaoDaBiblia[] {
  return tipo === 'serie' ? IDS_SECOES_DA_BIBLIA : IDS_SECOES_DO_CONTO;
}
