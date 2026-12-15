import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { esquemaParaIA } from './esquemas.ts';

describe('esquemaParaIA', () => {
  const Exemplo = z.object({
    titulos: z.array(z.string()).min(3),
    nivel: z.enum(['a', 'b']),
    aninhado: z.object({ nota: z.number().int().min(1) }),
  });

  it('não leva a chave $schema (o claude recusa o pedido com ela)', () => {
    expect(esquemaParaIA(Exemplo)).not.toHaveProperty('$schema');
  });

  it('mantém o resto do esquema: tipos, obrigatórios, enum e mínimos', () => {
    const json = esquemaParaIA(Exemplo);
    expect(json).toMatchObject({
      type: 'object',
      required: ['titulos', 'nivel', 'aninhado'],
      properties: {
        titulos: { type: 'array', minItems: 3 },
        nivel: { enum: ['a', 'b'] },
      },
    });
  });
});
