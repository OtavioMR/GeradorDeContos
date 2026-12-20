import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGRAS_INICIAIS, type RegraRapida } from '@gc/compartilhado';
import { describe, expect, it } from 'vitest';
import {
  analisarRaioX,
  contarOcorrenciasExatas,
  formatarRaioXParaPedido,
  substituirTrechosUnicos,
} from './raioX.ts';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const CAPITULO_GIGANTE = join(
  RAIZ,
  'planejamento/amostras/textos/claude_sonnet_capitulo_gigante.md',
);

const regrasAtivas: RegraRapida[] = REGRAS_INICIAIS.map((regra, indice) => ({
  id: `regra-${indice + 1}`,
  texto: regra.texto,
  tipo: regra.tipo,
  ativa: true,
  origem: 'sugestao-inicial',
  criadaEm: '2026-12-19T00:00:00.000Z',
}));

describe('analisarRaioX', () => {
  it('encontra as repetições, gestos e ritmo do capítulo gigante de teste', async () => {
    const corpo = await fs.readFile(CAPITULO_GIGANTE, 'utf8');
    const resultado = analisarRaioX({
      corpo,
      regras: regrasAtivas,
      nomesConhecidos: ['Caio', 'Isadora', 'Amaral', 'Bruno', 'Letícia', 'Nivaldo'],
    });

    // Frase repetida emblemática do capítulo gigante ("com o copo vazio", 3x)
    expect(
      resultado.frasesRepetidas.some(
        (item) => item.frase === 'com o copo vazio' && item.ocorrencias >= 3,
      ),
    ).toBe(true);

    // Palavras demais (nomes do elenco não entram; "olhou" / "copo" / "guarda-chuva" entram)
    const palavras = resultado.palavrasDemais.map((item) => item.palavra);
    expect(palavras).toContain('olhou');
    expect(palavras).toContain('copo');
    expect(palavras).not.toContain('caio');
    expect(palavras).not.toContain('isadora');

    // Gestos repetidos (canto da boca, sobrancelhas, etc.)
    expect(resultado.gestosRepetidos.length).toBeGreaterThan(0);
    expect(resultado.gestosRepetidos.some((g) => g.gesto === 'canto da boca')).toBe(true);

    // Construção "não era X, era Y" aparece 2 vezes no gigante
    expect(resultado.vicios.some((v) => v.ocorrencias >= 2)).toBe(true);

    // Ritmo: 6 cenas, mais de 7.500 palavras, diálogo acima de 40%
    expect(resultado.ritmo.palavrasTotal).toBeGreaterThan(7500);
    expect(resultado.ritmo.palavrasPorCena).toHaveLength(6);
    expect(resultado.ritmo.proporcaoDeDialogo).toBeGreaterThan(0.4);

    // Resumo para pedido inclui as frases repetidas
    const resumo = formatarRaioXParaPedido(resultado);
    expect(resumo).toContain('com o copo vazio');
  });

  it('detecta frases repetidas do capítulo anterior e nomes suspeitos', () => {
    const anterior = 'Ela fechou a janela de madeira antiga antes que o vento frio entrasse.';
    const corpo =
      'Na sala vazia, Isadorra olhou para fora. Ela fechou a janela de madeira antiga sem dizer nada. Um sorriso que não chegou aos olhos apareceu.';
    const resultado = analisarRaioX({
      corpo,
      textoAnterior: anterior,
      regras: regrasAtivas,
      nomesConhecidos: ['Isadora'],
    });

    expect(
      resultado.frasesRepetidas.some(
        (item) =>
          item.noCapituloAnterior && item.frase.includes('fechou a janela de madeira antiga'),
      ),
    ).toBe(true);
    expect(
      resultado.nomesSuspeitos.some(
        (item) => item.encontrado === 'Isadorra' && item.parecidoCom === 'Isadora',
      ),
    ).toBe(true);
    expect(resultado.vicios.some((v) => v.trecho.toLowerCase().includes('sorriso'))).toBe(true);
  });

  it('ignora regras desativadas na detecção de vícios', () => {
    const corpo = 'Ela soltou o ar que nem sabia que prendia enquanto olhava o mar.';
    const regrasDesativadas = regrasAtivas.map((regra) => ({ ...regra, ativa: false }));
    const resultado = analisarRaioX({ corpo, regras: regrasDesativadas });
    expect(resultado.vicios).toHaveLength(0);
  });
});

describe('substituirTrechosUnicos', () => {
  it('aplica apenas trechos únicos e sem sobreposição', () => {
    const texto = 'Ele pegou o copo azul. Depois olhou a porta. Ela deixou o copo azul ali.';
    expect(contarOcorrenciasExatas(texto, 'copo azul')).toBe(2);
    expect(contarOcorrenciasExatas(texto, 'olhou a porta')).toBe(1);

    const resultado = substituirTrechosUnicos(texto, [
      { id: 'dup', trecho: 'copo azul', sugestao: 'copo verde' },
      { id: 'unico1', trecho: 'olhou a porta', sugestao: 'observou a porta' },
      { id: 'sobrepoe', trecho: 'Depois olhou a porta.', sugestao: 'Depois fitou a saída.' },
      { id: 'ausente', trecho: 'não existe', sugestao: 'ok' },
    ]);

    expect(resultado.aplicados).toEqual(['unico1']);
    expect(resultado.ignorados.sort()).toEqual(['ausente', 'dup', 'sobrepoe']);
    expect(resultado.texto).toBe(
      'Ele pegou o copo azul. Depois observou a porta. Ela deixou o copo azul ali.',
    );
  });
});
