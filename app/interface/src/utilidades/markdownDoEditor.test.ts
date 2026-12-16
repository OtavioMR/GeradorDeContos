import { describe, expect, it } from 'vitest';
import { paraMarkdown, paraOEditor } from './markdownDoEditor.ts';

describe('conversão do editor', () => {
  it('ida e volta preserva travessões, itálico e mudança de cena', () => {
    const texto = '— Você *sabe* — disse ela.\n\n* * *\n\n*Nunca*, pensou.';
    expect(paraMarkdown(paraOEditor(texto))).toBe(texto);
  });
});
