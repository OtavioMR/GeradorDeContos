/**
 * Acha, no texto do capítulo, o trecho que o leitor selecionou na tela. A tela mostra o texto sem
 * os `*` do itálico e com os espaços como o navegador junta, então a busca ignora os asteriscos e
 * trata qualquer sequência de espaços e quebras de linha como um espaço só.
 */
export type LocalDoTrecho =
  | { achou: true; inicio: number; fim: number; texto: string }
  | { achou: false; motivo: 'nao_achou' | 'varias_vezes' | 'atravessa_cena' };

interface Normalizado {
  texto: string;
  /** Para cada caractere normalizado, onde ele começa e termina no texto de origem. */
  inicios: number[];
  fins: number[];
}

function normalizar(origem: string, ignorarAsteriscos: boolean): Normalizado {
  let texto = '';
  const inicios: number[] = [];
  const fins: number[] = [];
  let emEspaco = false;
  for (let i = 0; i < origem.length; i += 1) {
    const c = origem.charAt(i);
    if (ignorarAsteriscos && c === '*') continue;
    if (/\s/u.test(c)) {
      if (emEspaco) {
        fins[fins.length - 1] = i + 1;
      } else {
        texto += ' ';
        inicios.push(i);
        fins.push(i + 1);
        emEspaco = true;
      }
      continue;
    }
    emEspaco = false;
    texto += c;
    inicios.push(i);
    fins.push(i + 1);
  }
  return { texto, inicios, fins };
}

const asteriscos = (texto: string) => (texto.match(/\*/g) ?? []).length;

export function localizarTrecho(corpo: string, selecionado: string): LocalDoTrecho {
  const busca = normalizar(selecionado, true).texto.trim();
  if (busca === '') return { achou: false, motivo: 'nao_achou' };
  const alvo = normalizar(corpo, true);

  const primeira = alvo.texto.indexOf(busca);
  if (primeira === -1) return { achou: false, motivo: 'nao_achou' };
  if (alvo.texto.indexOf(busca, primeira + 1) !== -1) {
    return { achou: false, motivo: 'varias_vezes' };
  }

  let inicio = alvo.inicios[primeira] ?? 0;
  let fim = alvo.fins[primeira + busca.length - 1] ?? corpo.length;
  // Um itálico cortado ao meio vai inteiro, para os `*` sempre fecharem dentro do trecho.
  if (asteriscos(corpo.slice(inicio, fim)) % 2 === 1) {
    const fimDoParagrafo = corpo.indexOf('\n\n', fim);
    const limite = fimDoParagrafo === -1 ? corpo.length : fimDoParagrafo;
    const seguinte = corpo.slice(fim, limite).indexOf('*');
    if (seguinte !== -1) {
      fim += seguinte + 1;
    } else {
      const comecoDoParagrafo = corpo.lastIndexOf('\n\n', inicio) + 1;
      const anterior = corpo.slice(comecoDoParagrafo, inicio).lastIndexOf('*');
      if (anterior !== -1) inicio = comecoDoParagrafo + anterior;
    }
  }
  const texto = corpo.slice(inicio, fim);
  if (/^\* \* \*$/m.test(texto)) return { achou: false, motivo: 'atravessa_cena' };
  return { achou: true, inicio, fim, texto };
}
