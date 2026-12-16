/**
 * Pós-processamento local da prosa, sem IA (04_ia.md, seção 12.2). Tudo o que for removido
 * volta na lista `removidos`, para o log: assim dá para conferir se a limpeza está certa.
 */

export interface ResultadoDoPosprocessamento {
  texto: string;
  removidos: string[];
}

const MARCA_DE_CENA = '* * *';

/** Linhas que só separam cenas: `***`, `* * *`, `---`, `⁂`, `___`, com ou sem espaços. */
const SEPARADOR_DE_CENA = /^\s*(?:\*\s*\*\s*\*[\s*]*|-(?:\s*-){2,}|_{3,}|⁂|\*{3,}|—{2,}|–{2,})\s*$/;

/** Frases de abertura em que a IA se apresenta ("Aqui está a cena…"). */
const ABERTURA_DA_IA =
  /^\s*(?:claro[!,.]\s*)?(?:aqui\s+(?:est[aá]|vai|v[aã]o|est[aã]o)(?!\p{L})|segue(?:m)?\s+(?:a|o|as|os|uma|um)\s+(?:cena|cap[ií]tulo|texto|vers[aã]o|trecho|continua[cç][aã]o)(?!\p{L})|(?:ok|certo|perfeito)[,!.]|com\s+prazer(?!\p{L})|vou\s+escrever(?!\p{L}))[^\n]*$/iu;

/** Frases de fecho em que a IA comenta o que fez ("Espero que…"). */
const FECHO_DA_IA =
  /^\s*(?:espero\s+que(?!\p{L})|fico\s+[àa]\s+disposi[cç][aã]o|quer\s+que\s+eu(?!\p{L})|posso\s+(?:ajustar|continuar|escrever|reescrever)(?!\p{L})|se\s+(?:quiser|preferir|desejar)[^\n]*(?<!\p{L})(?:ajust|continu|vers[aã]o|cena|cap[ií]tulo|reescrev|alongar|encurtar)[^\n]*|me\s+(?:avise|diga)(?!\p{L})|gostaria\s+que\s+eu(?!\p{L}))[^\n]*$/iu;

/** Rótulos soltos no começo: "**Cena 3**", "Cena 3:", "Capítulo 7". */
const ROTULO_SOLTO =
  /^\s*(?:\*\*|__)?\s*(?:cena|cap[ií]tulo|parte)\s+\d+[^\n]{0,60}?(?:\*\*|__)?\s*:?\s*$/i;

function ehLinhaEmBranco(linha: string): boolean {
  return linha.trim() === '';
}

/** Tira a apresentação ou o comentário da IA no começo e no fim. */
function removerApresentacao(linhas: string[], removidos: string[]): string[] {
  const resultado = [...linhas];

  // Começo: rótulos e frases de abertura, mesmo que venham seguidos.
  for (;;) {
    while (resultado.length > 0 && ehLinhaEmBranco(resultado[0] ?? '')) resultado.shift();
    const primeira = resultado[0];
    if (primeira !== undefined && (ABERTURA_DA_IA.test(primeira) || ROTULO_SOLTO.test(primeira))) {
      removidos.push(primeira.trim());
      resultado.shift();
      continue;
    }
    // "---" logo depois da abertura da IA também some.
    if (primeira !== undefined && removidos.length > 0 && SEPARADOR_DE_CENA.test(primeira)) {
      removidos.push(primeira.trim());
      resultado.shift();
      continue;
    }
    break;
  }

  // Fim: comentários da IA, e o separador que costuma vir antes deles.
  for (;;) {
    while (resultado.length > 0 && ehLinhaEmBranco(resultado[resultado.length - 1] ?? '')) {
      resultado.pop();
    }
    const ultima = resultado[resultado.length - 1];
    if (ultima !== undefined && FECHO_DA_IA.test(ultima)) {
      removidos.push(ultima.trim());
      resultado.pop();
      const antes = resultado[resultado.length - 1];
      while (resultado.length > 0 && ehLinhaEmBranco(resultado[resultado.length - 1] ?? '')) {
        resultado.pop();
      }
      const separador = resultado[resultado.length - 1];
      if (separador !== undefined && SEPARADOR_DE_CENA.test(separador) && antes !== undefined) {
        removidos.push(separador.trim());
        resultado.pop();
      }
      continue;
    }
    break;
  }
  return resultado;
}

/** Hífen ou meia-risca no começo de fala vira travessão. */
function acertarTravessao(linha: string): string {
  return linha.replace(/^(\s*)[-–]\s+(?=\S)/u, '$1— ');
}

/**
 * Corta do começo do texto novo o que repete o fim do texto anterior (11.3): compara os primeiros
 * 200 caracteres novos com os últimos 400 antigos. Devolve o texto novo sem a parte repetida.
 */
export function cortarSobreposicao(
  anterior: string,
  novo: string,
): { texto: string; cortados: number } {
  const fim = anterior.slice(-400);
  const comeco = novo.slice(0, 200);
  const minimo = 20;
  for (let tamanho = Math.min(comeco.length, fim.length); tamanho >= minimo; tamanho--) {
    if (fim.endsWith(comeco.slice(0, tamanho))) {
      return { texto: novo.slice(tamanho).replace(/^\s+/, ''), cortados: tamanho };
    }
  }
  // O novo texto pode começar um pouco depois do começo do trecho repetido.
  const alvo = comeco.slice(0, 60);
  if (alvo.length >= minimo) {
    const posicao = fim.indexOf(alvo);
    if (posicao >= 0) {
      const repetido = fim.slice(posicao);
      if (novo.startsWith(repetido)) {
        return {
          texto: novo.slice(repetido.length).replace(/^\s+/, ''),
          cortados: repetido.length,
        };
      }
    }
  }
  return { texto: novo, cortados: 0 };
}

export interface OpcoesDoPosprocessamento {
  /** O texto já escrito, para cortar a sobreposição quando a IA continua de onde parou. */
  anterior?: string;
}

/** Aplica as cinco limpezas da seção 12.2 a um texto de prosa. */
export function posprocessar(
  bruto: string,
  opcoes: OpcoesDoPosprocessamento = {},
): ResultadoDoPosprocessamento {
  const removidos: string[] = [];
  let linhas = bruto.replace(/\r\n?/g, '\n').split('\n');

  // 1. Apresentação e comentário da IA
  linhas = removerApresentacao(linhas, removidos);

  // 4. Títulos Markdown dentro da prosa (uma linha só de título some; o resto fica)
  linhas = linhas.filter((linha) => {
    if (/^\s{0,3}#{1,6}\s+\S/.test(linha)) {
      removidos.push(linha.trim());
      return false;
    }
    return true;
  });

  // 3. Mudanças de cena padronizadas  2. Travessão nas falas
  linhas = linhas.map((linha) =>
    SEPARADOR_DE_CENA.test(linha) ? MARCA_DE_CENA : acertarTravessao(linha),
  );

  // 4. Linhas em branco em excesso (no máximo uma) e espaços no fim das linhas
  const compactadas: string[] = [];
  for (const linha of linhas) {
    const limpa = linha.replace(/[ \t]+$/g, '');
    if (limpa === '' && (compactadas.length === 0 || compactadas[compactadas.length - 1] === '')) {
      continue;
    }
    compactadas.push(limpa);
  }
  while (compactadas.length > 0 && compactadas[compactadas.length - 1] === '') compactadas.pop();
  // Uma cena não começa nem termina com a marca de mudança de cena: ela só existe entre duas cenas.
  for (const ponta of ['inicio', 'fim'] as const) {
    for (;;) {
      const indice = ponta === 'inicio' ? 0 : compactadas.length - 1;
      const linha = compactadas[indice];
      if (linha === undefined || (linha !== MARCA_DE_CENA && linha !== '')) break;
      if (linha === MARCA_DE_CENA) removidos.push(MARCA_DE_CENA);
      compactadas.splice(indice, 1);
    }
  }
  let texto = compactadas.join('\n');

  // Marca de cena sempre com linhas em branco em volta (no começo ou fim do texto, não vale)
  texto = texto.replace(/\n*^\* \* \*$\n*/gm, '\n\n* * *\n\n').replace(/^\n+|\n+$/g, '');

  // 5. Sobreposição com o texto anterior
  if (opcoes.anterior) {
    const { texto: semRepeticao, cortados } = cortarSobreposicao(opcoes.anterior, texto);
    if (cortados > 0) removidos.push(`(repetição do texto anterior, ${cortados} caracteres)`);
    texto = semRepeticao;
  }

  return { texto, removidos };
}

/**
 * Corta o texto na última frase completa (termina em ponto, exclamação, interrogação, reticências,
 * aspas de fecho ou fim de parágrafo). Serve para retomar um texto interrompido no meio de uma frase.
 */
export function ultimaFraseCompleta(texto: string): string {
  const aparado = texto.replace(/\s+$/, '');
  const final = /[.!?…]["”»')\]]*$/;
  if (final.test(aparado)) return aparado;
  // Procura o último fim de frase seguido de espaço ou quebra de linha.
  const fim = /[.!?…]["”»')\]]*(?=\s)/g;
  let corte = -1;
  for (let achado = fim.exec(aparado); achado; achado = fim.exec(aparado)) {
    corte = achado.index + achado[0].length;
  }
  if (corte > 0) return aparado.slice(0, corte);
  const ultimoParagrafo = aparado.lastIndexOf('\n\n');
  return ultimoParagrafo > 0 ? aparado.slice(0, ultimoParagrafo) : aparado;
}

/** Palavras do texto (03_dados.md, seção 9): letras e números, com hífen ou apóstrofo no meio. */
export function contarPalavras(texto: string): number {
  return texto.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}
