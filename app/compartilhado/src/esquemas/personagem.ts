import { z } from 'zod';
import { DataHora, Escolha, Id } from './comuns.ts';

/**
 * Personagens (01_produto.md, seção 4; 03_dados.md, seção 5.4). A galeria guarda
 * `personagens/<id>.json`; usar um personagem numa história grava uma cópia em
 * `historias/<pasta>/elenco/<id>.json`, com o mesmo id (decisão D55). A cópia muda sozinha:
 * o que ele vive numa história não altera a galeria nem as outras histórias.
 */

/** Ligação com outro personagem: tipo da relação e uma frase sobre como ela está. */
export const Relacao = z.object({
  id: Id,
  /** Outro personagem da galeria, quando houver. */
  personagemId: Id.optional(),
  /** O nome de quem está do outro lado (copiado da ficha, ou escrito à mão). */
  nome: z.string().max(200),
  tipo: z.string().max(100),
  /** "Não se falam desde o enterro do pai." */
  frase: z.string().max(1000),
});
export type Relacao = z.infer<typeof Relacao>;

/** A parte que muda com os capítulos, só na cópia de uma história (01_produto.md, seção 4.5). */
export const NestaHistoria = z.object({
  estadoEmocional: z.string().max(4000).default(''),
  oQueSabe: z.string().max(4000).default(''),
  oQueEsconde: z.string().max(4000).default(''),
  oQueMudou: z.string().max(4000).default(''),
});
export type NestaHistoria = z.infer<typeof NestaHistoria>;

/** Quantos exemplos de fala cabem numa ficha (decisão D63). */
export const MAX_EXEMPLOS_DE_FALA = 8;

/**
 * Um exemplo de fala guardado na ficha (01_produto.md, seção 4.3, Voz): vem do **Testar a voz**
 * ou é escrito à mão. Vai nos pedidos para a IA manter a voz do personagem.
 */
export const ExemploDeFala = z.object({
  id: Id,
  /** A situação da fala ("Irritado", "Com carinho", "Com ciúme" ou outra, escrita à mão). */
  situacao: z.string().max(80),
  texto: z.string().max(1000),
});
export type ExemploDeFala = z.infer<typeof ExemploDeFala>;

/** Os três jeitos de criar (01_produto.md, seção 4.2). */
export const JeitoDeCriar = z.enum(['eu_preencho', 'com_ajuda', 'ia_cria']);
export type JeitoDeCriar = z.infer<typeof JeitoDeCriar>;

export const Personagem = z.object({
  formato: z.literal(1),
  id: Id,
  /** Campo a campo, pelos ids de `ficha.ts`. Campo sem escolha = vazio. */
  campos: z.record(z.string(), Escolha),
  relacoes: z.array(Relacao),
  /** Protagonista "eu": a IA nunca inventa nada sobre ele (01_produto.md, seção 4.4). */
  inspiradoEmMim: z.boolean(),
  jeitoDeCriar: JeitoDeCriar,
  /** A ideia que dei no "Com ajuda da IA". */
  ideia: z.string().optional(),
  /** Resumo de uma linha (marco 2.2): escrito por mim ou pela IA (`resumir_personagem`). */
  resumo: z.string().max(300).optional(),
  /** Exemplos de fala (marco 2.2). Ausente = nenhum. */
  exemplosDeFala: z.array(ExemploDeFala).max(MAX_EXEMPLOS_DE_FALA).optional(),
  criadoEm: DataHora,
  alteradoEm: DataHora,
  /** Só na cópia de uma história. */
  copia: z.object({ historiaId: Id, copiadoEm: DataHora }).optional(),
  /** Só na cópia de uma história. */
  nestaHistoria: NestaHistoria.optional(),
});
export type Personagem = z.infer<typeof Personagem>;
