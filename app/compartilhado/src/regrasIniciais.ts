import type { RegraRapida } from './esquemas/regras.ts';

/**
 * As regras de sugestão inicial contra vícios comuns de escrita de IA (04_ia.md, seção 12.1).
 * Entram na primeira execução e podem ser desativadas ou apagadas.
 */
export const REGRAS_INICIAIS: readonly Pick<RegraRapida, 'texto' | 'tipo'>[] = [
  {
    tipo: 'evitar',
    texto: 'Explicar a emoção logo depois de mostrá-la ("Ela sorriu. Estava feliz.").',
  },
  {
    tipo: 'evitar',
    texto:
      'Frases feitas: "um sorriso que não chegou aos olhos", "soltou o ar que nem sabia que prendia", "algo dentro dele se partiu", "o silêncio disse tudo".',
  },
  { tipo: 'evitar', texto: 'Terminar cenas com uma frase de efeito que resume a moral.' },
  { tipo: 'evitar', texto: 'O tique de listar três adjetivos ou três ações seguidas.' },
  {
    tipo: 'evitar',
    texto:
      'Repetir o mesmo gesto (morder o lábio, engolir em seco, passar a mão no cabelo) mais de uma vez por capítulo.',
  },
  { tipo: 'evitar', texto: 'Descrever roupa em lista.' },
  {
    tipo: 'evitar',
    texto: 'Personagens dizendo exatamente o que sentem em frases completas e organizadas.',
  },
  {
    tipo: 'evitar',
    texto: 'Recapitular, no começo de uma cena, o que acabou de acontecer.',
  },
  {
    tipo: 'evitar',
    texto: 'Usar a construção "não era X, era Y" mais de uma vez por capítulo.',
  },
  { tipo: 'evitar', texto: 'Usar "algo" como sujeito de sentimento ("algo se acendeu nele").' },
];
