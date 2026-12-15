import { z } from 'zod';

/**
 * Converte um esquema zod no JSON Schema que vai em `--json-schema`. O zod escreve a chave `$schema`
 * (endereço do rascunho 2020-12) e o `claude` recusa o pedido por causa dela ("no schema with key
 * or ref"): por isso ela sai. Testado com o `claude` e o `agy` de verdade, num esquema do tamanho de
 * uma bíblia (2 mil caracteres).
 */
export function esquemaParaIA(esquema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(esquema) as Record<string, unknown>;
  delete json.$schema;
  return json;
}
