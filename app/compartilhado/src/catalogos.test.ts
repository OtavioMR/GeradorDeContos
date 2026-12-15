import { describe, expect, it } from 'vitest';
import { CAMPOS, camposDoContoBasico, opcoesValidas, OPCAO_MISTO } from './campos.ts';
import { MODELOS, modeloPorId } from './modelos.ts';
import { cenasDoTamanho, palavrasAlvoDoTamanho, TAMANHOS } from './tamanhos.ts';
import { prepararPagina } from './pagina.ts';

describe('catálogo de campos', () => {
  it('não repete ids', () => {
    const ids = CAMPOS.map((campo) => campo.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('o conto básico tem os nove campos do planejamento', () => {
    expect(camposDoContoBasico().map((campo) => campo.id)).toEqual([
      'genero',
      'atmosfera',
      'onde_e_quando',
      'ponto_de_vista',
      'tempo_verbal',
      'ritmo_romance',
      'ciume',
      'tipo_de_conflito',
      'final',
    ]);
  });

  it('todo campo de opções tem opções, e "Misto" só entra onde é permitido', () => {
    for (const campo of CAMPOS) {
      if (campo.tipo === 'opcoes' || campo.tipo === 'multipla') {
        expect(campo.opcoes.length).toBeGreaterThan(1);
      }
    }
    const ciume = CAMPOS.find((campo) => campo.id === 'ciume')!;
    expect(opcoesValidas(ciume)).toContain(OPCAO_MISTO);
    const tempo = CAMPOS.find((campo) => campo.id === 'tempo_verbal')!;
    expect(opcoesValidas(tempo)).not.toContain(OPCAO_MISTO);
  });

  it('o final pode ficar em aberto', () => {
    expect(CAMPOS.find((campo) => campo.id === 'final')?.permiteEmAberto).toBe(true);
  });
});

describe('tamanhos', () => {
  it('seguem a tabela do planejamento', () => {
    expect(TAMANHOS.curto).toMatchObject({ minimo: 1500, maximo: 2000, cenas: 2 });
    expect(TAMANHOS.normal).toMatchObject({ minimo: 2500, maximo: 4000, alvo: 3300, cenas: 3 });
    expect(TAMANHOS.longo).toMatchObject({ minimo: 5000, maximo: 6000, alvo: 5500, cenas: 5 });
    expect(TAMANHOS.gigante).toMatchObject({ minimo: 8000, maximo: 10000, alvo: 9000, cenas: 8 });
  });

  it('o personalizado usa uma cena a cada 1.100 palavras', () => {
    expect(cenasDoTamanho({ tipo: 'personalizado', palavras: 5500 })).toBe(5);
    expect(cenasDoTamanho({ tipo: 'personalizado', cenas: 4 })).toBe(4);
    expect(palavrasAlvoDoTamanho({ tipo: 'personalizado', cenas: 2 })).toBe(2200);
    expect(cenasDoTamanho({ tipo: 'gigante' })).toBe(8);
  });
});

describe('catálogo de modelos', () => {
  it('não repete ids e tem a IA de teste', () => {
    const ids = MODELOS.map((modelo) => modelo.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(modeloPorId('falso')?.provedor).toBe('falso');
    expect(modeloPorId('claude-sonnet')?.modelo).toBe('sonnet');
  });
});

describe('página inicial', () => {
  const html =
    '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><title>x</title></head><body></body></html>';

  it('escreve a chave e o tema antes de enviar', () => {
    const pronto = prepararPagina(html, { chave: 'abc123', tema: 'claro' });
    expect(pronto).toContain('<html data-tema="claro" lang="pt-BR">');
    expect(pronto).toContain('<meta name="gc-chave" content="abc123">');
    expect(pronto).toContain('<meta name="gc-tema" content="claro">');
  });

  it('com "seguir o Windows" começa no escuro e deixa a interface ajustar', () => {
    const pronto = prepararPagina(html, { chave: 'k', tema: 'sistema' });
    expect(pronto).toContain('data-tema="escuro"');
    expect(pronto).toContain('<meta name="gc-tema" content="sistema">');
  });
});
