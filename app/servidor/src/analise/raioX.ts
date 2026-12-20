import type {
  FraseRepetida,
  GestoRepetido,
  NomeSuspeito,
  PalavraRepetida,
  RegraRapida,
  ResultadoDoRaioX,
  RitmoDoTexto,
  VicioEncontrado,
} from '@gc/compartilhado';
import { contarPalavras } from '../ia/posprocessamento.ts';

/**
 * Análise local do texto, sem IA (04_ia.md, seção 12.3): palavras em excesso, frases repetidas,
 * vícios das regras ativas, gestos repetidos, nomes suspeitos e ritmo.
 */

const STOPWORDS = new Set([
  'a',
  'à',
  'às',
  'acerca',
  'agora',
  'ainda',
  'algo',
  'algum',
  'alguma',
  'algumas',
  'alguns',
  'ali',
  'alguém',
  'antes',
  'ao',
  'aos',
  'apenas',
  'após',
  'aquele',
  'aquela',
  'aqueles',
  'aquelas',
  'aquilo',
  'aqui',
  'as',
  'assim',
  'até',
  'bem',
  'bom',
  'boa',
  'cada',
  'coisa',
  'coisas',
  'com',
  'como',
  'contra',
  'da',
  'das',
  'de',
  'dela',
  'delas',
  'dele',
  'deles',
  'depois',
  'desde',
  'dessa',
  'dessas',
  'desse',
  'desses',
  'desta',
  'destas',
  'deste',
  'destes',
  'deu',
  'devia',
  'disse',
  'disso',
  'disto',
  'dizia',
  'do',
  'dois',
  'dos',
  'duas',
  'e',
  'é',
  'ela',
  'elas',
  'ele',
  'eles',
  'em',
  'enquanto',
  'então',
  'entre',
  'era',
  'eram',
  'essa',
  'essas',
  'esse',
  'esses',
  'esta',
  'está',
  'estão',
  'estas',
  'estava',
  'estavam',
  'este',
  'estes',
  'esteve',
  'estiver',
  'eu',
  'faz',
  'fazer',
  'fazia',
  'feito',
  'fez',
  'ficar',
  'ficou',
  'ficava',
  'foi',
  'for',
  'fora',
  'foram',
  'fosse',
  'fui',
  'gente',
  'há',
  'havia',
  'ia',
  'iam',
  'ir',
  'isso',
  'isto',
  'já',
  'lá',
  'lhe',
  'lhes',
  'logo',
  'mais',
  'mas',
  'me',
  'mesma',
  'mesmo',
  'meu',
  'meus',
  'mim',
  'minha',
  'minhas',
  'muito',
  'muita',
  'muitos',
  'muitas',
  'na',
  'nada',
  'não',
  'nas',
  'nem',
  'nenhum',
  'nenhuma',
  'nessa',
  'nessas',
  'nesse',
  'nesses',
  'nesta',
  'nestas',
  'neste',
  'nestes',
  'ninguém',
  'no',
  'nos',
  'nós',
  'nossa',
  'nossas',
  'nosso',
  'nossos',
  'num',
  'numa',
  'nunca',
  'o',
  'onde',
  'os',
  'ou',
  'outra',
  'outras',
  'outro',
  'outros',
  'para',
  'parecia',
  'pela',
  'pelas',
  'pelo',
  'pelos',
  'pode',
  'podia',
  'pois',
  'por',
  'porém',
  'porque',
  'pouco',
  'pouca',
  'pra',
  'pro',
  'próprio',
  'própria',
  'quais',
  'qual',
  'quando',
  'quanto',
  'quase',
  'que',
  'quem',
  'quer',
  'queria',
  'quis',
  'sabe',
  'saber',
  'sabia',
  'são',
  'se',
  'seja',
  'sem',
  'sempre',
  'sendo',
  'ser',
  'seria',
  'seu',
  'seus',
  'si',
  'sido',
  'sim',
  'só',
  'sobre',
  'sua',
  'suas',
  'tá',
  'talvez',
  'também',
  'tão',
  'tava',
  'te',
  'tem',
  'têm',
  'tempo',
  'tenho',
  'ter',
  'teu',
  'teus',
  'teve',
  'tinha',
  'tinham',
  'toda',
  'todas',
  'todo',
  'todos',
  'três',
  'tu',
  'tua',
  'tuas',
  'tudo',
  'um',
  'uma',
  'umas',
  'uns',
  'vai',
  'vão',
  'vez',
  'vezes',
  'veio',
  'ver',
  'vir',
  'você',
  'vocês',
  'voltar',
  'voltou',
  'vou',
]);

const REGEX_PALAVRA = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
const SEPARADOR_DE_CENA = /^\* \* \*$/m;

interface PadraoDeGesto {
  rotulo: string;
  regex: RegExp;
  minimo?: number;
}

const GESTOS_COMUNS: readonly PadraoDeGesto[] = [
  { rotulo: 'morder o lábio', regex: /\bmord(?:eu|er|ia|endo|eu os?)\s+o(?:s)?\s+l[áa]bios?\b/giu },
  { rotulo: 'engolir em seco', regex: /\bengol(?:iu|ir|ia|indo)\s+em\s+seco\b/giu },
  {
    rotulo: 'passar a mão no cabelo',
    regex: /\bpass(?:ou|ar|ava|ando)\s+a\s+m[ãa]o\s+n[oa]s?\s+cabelos?\b/giu,
  },
  { rotulo: 'canto da boca', regex: /\bcantos?\s+da\s+boca\b/giu },
  {
    rotulo: 'sobrancelhas',
    regex:
      /\b(?:ergu(?:eu|ia|er|endo|eria)|levant(?:ou|ava|ar)|franz(?:iu|ia|ir)|sub(?:iu|iram|ia))\s+(?:a|as|uma|o)?\s*sobrancelhas?\b|\bsobrancelhas?\s+(?:erguidas?|franzidas?|subiram)\b/giu,
  },
  { rotulo: 'franzir a testa', regex: /\bfranz(?:iu|ia|ir|indo)\s+a\s+testa\b/giu },
  { rotulo: 'soltar o ar', regex: /\bsolt(?:ou|ar|ava|ando)\s+o\s+ar\b/giu },
  { rotulo: 'cruzar os braços', regex: /\bcruz(?:ou|ar|ava|ando)\s+os\s+bra[çc]os\b/giu },
  { rotulo: 'apertar os punhos', regex: /\bapert(?:ou|ar|ava|ando)\s+os\s+punhos\b/giu },
  { rotulo: 'revirar os olhos', regex: /\brevir(?:ou|ar|ava|ando)\s+os\s+olhos\b/giu },
  { rotulo: 'desviar o olhar', regex: /\bdesvi(?:ou|ar|ava|ando)\s+o\s+olhar\b/giu },
  { rotulo: 'dar de ombros', regex: /\b(?:deu|dar|dava|dando)\s+de\s+ombros\b/giu },
  { rotulo: 'apertar os lábios', regex: /\bapert(?:ou|ar|ava|ando)\s+os\s+l[áa]bios\b/giu },
  { rotulo: 'fechar os olhos', regex: /\bfech(?:ou|ar|ava|ando)\s+os\s+olhos\b/giu },
  { rotulo: 'respirar fundo', regex: /\brespir(?:ou|ar|ava|ando)\s+fundo\b/giu },
  {
    rotulo: 'olhar para baixo',
    regex: /\b(?:olh(?:ou|ar|ava|ando)|baix(?:ou|ar|ava))\s+(?:para\s+baixo|os\s+olhos)\b/giu,
  },
  {
    rotulo: 'passar a língua no lábio',
    regex: /\bpass(?:ou|ar|ava|ando)\s+a\s+l[íi]ngua\s+n[oa]\s+l[áa]bios?\b/giu,
  },
  { rotulo: 'piscar', regex: /\bpisc(?:ou|ar|ava|ando)\b/giu, minimo: 3 },
];

/** Normaliza texto para comparação insensível a acento/caixa. */
function normalizarSimples(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function palavrasMinusculas(texto: string): string[] {
  return (texto.match(REGEX_PALAVRA) ?? []).map((p) => p.toLowerCase());
}

/** Distância de Levenshtein (para nomes com possível erro de digitação). */
function distanciaEdicao(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0] ?? 0;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const atual = dp[j] ?? 0;
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(atual + 1, (dp[j - 1] ?? 0) + 1, prev + custo);
      prev = atual;
    }
  }
  return dp[n] ?? Math.max(m, n);
}

function partesDosNomes(nomesConhecidos: readonly string[]): Set<string> {
  const conjunto = new Set<string>();
  for (const nome of nomesConhecidos) {
    for (const parte of nome.match(REGEX_PALAVRA) ?? []) {
      const limpa = parte.toLowerCase();
      if (limpa.length >= 2 && !STOPWORDS.has(limpa)) {
        conjunto.add(limpa);
      }
    }
  }
  return conjunto;
}

function detectarPalavrasDemais(
  palavras: readonly string[],
  nomesSet: ReadonlySet<string>,
): PalavraRepetida[] {
  const total = palavras.length;
  if (total < 150) return [];

  const contagem = new Map<string, number>();
  for (const palavra of palavras) {
    if (palavra.length < 4) continue;
    if (STOPWORDS.has(palavra) || nomesSet.has(palavra)) continue;
    contagem.set(palavra, (contagem.get(palavra) ?? 0) + 1);
  }

  const minOcorrencias = total >= 5000 ? 10 : total >= 2000 ? 7 : 5;
  const minPorMil = total >= 5000 ? 1.4 : total >= 2000 ? 2.0 : 2.8;

  const resultado: PalavraRepetida[] = [];
  for (const [palavra, ocorrencias] of contagem.entries()) {
    const porMil = Number(((ocorrencias / total) * 1000).toFixed(1));
    if (ocorrencias >= minOcorrencias && porMil >= minPorMil) {
      resultado.push({ palavra, ocorrencias, porMil });
    }
  }

  return resultado
    .sort((a, b) => b.porMil - a.porMil || b.ocorrencias - a.ocorrencias)
    .slice(0, 15);
}

function ngramTemConteudo(frase: string): boolean {
  const tokens = frase.split(' ');
  const naoStop = tokens.filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return naoStop.length >= 2;
}

function detectarFrasesRepetidas(
  palavras: readonly string[],
  palavrasAnteriores: readonly string[],
): FraseRepetida[] {
  const contagem = new Map<string, number>();
  for (let n = 4; n <= 8; n++) {
    for (let i = 0; i <= palavras.length - n; i++) {
      const frase = palavras.slice(i, i + n).join(' ');
      contagem.set(frase, (contagem.get(frase) ?? 0) + 1);
    }
  }

  const frasesAnteriores = new Set<string>();
  if (palavrasAnteriores.length >= 4) {
    for (let n = 4; n <= 8; n++) {
      for (let i = 0; i <= palavrasAnteriores.length - n; i++) {
        const frase = palavrasAnteriores.slice(i, i + n).join(' ');
        if (ngramTemConteudo(frase)) frasesAnteriores.add(frase);
      }
    }
  }

  const candidatas: FraseRepetida[] = [];
  for (const [frase, ocorrencias] of contagem.entries()) {
    const noAnterior = frasesAnteriores.has(frase);
    const repetidaAqui = ocorrencias >= 3 && ngramTemConteudo(frase);
    if (repetidaAqui || (noAnterior && ocorrencias >= 1)) {
      candidatas.push({ frase, ocorrencias, noCapituloAnterior: noAnterior });
    }
  }

  // Prefere frases mais longas e remove sub-frases redundantes com a mesma contagem.
  candidatas.sort((a, b) => {
    if (b.ocorrencias !== a.ocorrencias) return b.ocorrencias - a.ocorrencias;
    return b.frase.split(' ').length - a.frase.split(' ').length;
  });

  const filtradas: FraseRepetida[] = [];
  for (const item of candidatas) {
    const coberta = filtradas.some(
      (maior) =>
        maior.frase.includes(item.frase) &&
        maior.ocorrencias >= item.ocorrencias &&
        (!item.noCapituloAnterior || maior.noCapituloAnterior),
    );
    if (!coberta) filtradas.push(item);
    if (filtradas.length >= 20) break;
  }

  return filtradas;
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extrairFrasesAspas(texto: string): string[] {
  const frases: string[] = [];
  const regex = /["“]([^"”]{6,80})["”]/g;
  for (let m = regex.exec(texto); m; m = regex.exec(texto)) {
    const trecho = (m[1] ?? '').trim();
    if (trecho) frases.push(trecho);
  }
  return frases;
}

function detectarVicios(corpo: string, regras: readonly RegraRapida[]): VicioEncontrado[] {
  const evitarAtivas = regras.filter((r) => r.ativa && r.tipo === 'evitar');
  if (evitarAtivas.length === 0) return [];

  const encontrados: VicioEncontrado[] = [];
  const vistos = new Set<string>();

  const adicionar = (trecho: string, regra: string, ocorrencias: number) => {
    const chave = `${normalizarSimples(trecho)}|${normalizarSimples(regra)}`;
    if (vistos.has(chave) || ocorrencias < 1) return;
    vistos.add(chave);
    encontrados.push({ trecho, regra, ocorrencias });
  };

  for (const regra of evitarAtivas) {
    const norm = normalizarSimples(regra.texto);

    // 1. Padrão "não era X, era Y" (mais de uma vez por capítulo)
    if (norm.includes('nao era x') && norm.includes('era y')) {
      const regex = /\bnão\s+era\s+[^.!?\n]{1,60}(?:,\s*(?:mas\s+|e\s+)?|\.\s*)era\b/giu;
      const matches = [...corpo.matchAll(regex)].map((m) => m[0].trim());
      if (matches.length >= 2) {
        adicionar(matches[0] ?? 'não era …, era …', regra.texto, matches.length);
      }
      continue;
    }

    // 2. Padrão "algo" como sujeito de sentimento
    if (norm.includes('"algo"') && norm.includes('sentimento')) {
      const regex =
        /\balgo\s+(?:dentro\s+d(?:e|ele|ela|eles|elas)\s+\p{L}+|se\s+(?:acendeu|partiu|quebrou|abriu|fechou|apertou|moveu|soltou)|(?:aperta|apertou|esfriou|aqueceu)\s+nele|nela)\b/giu;
      const matches = [...corpo.matchAll(regex)].map((m) => m[0].trim());
      if (matches.length >= 1) {
        adicionar(matches[0] ?? 'algo…', regra.texto, matches.length);
      }
      continue;
    }

    // 3. Frases fixas entre aspas (ignora exemplos explicativos de emoção "Ela sorriu. Estava feliz.")
    if (norm.includes('explicar a emocao') || norm.includes('morder o labio')) continue;
    for (const frase of extrairFrasesAspas(regra.texto)) {
      if (frase.split(/\s+/).length < 3) continue;
      const regex = new RegExp(`(?<!\\p{L})${escaparRegex(frase)}(?!\\p{L})`, 'giu');
      const matches = [...corpo.matchAll(regex)];
      if (matches.length > 0) {
        adicionar(matches[0]?.[0] ?? frase, regra.texto, matches.length);
      }
    }
  }

  return encontrados;
}

function detectarGestosRepetidos(corpo: string): GestoRepetido[] {
  const resultado: GestoRepetido[] = [];
  for (const gesto of GESTOS_COMUNS) {
    const matches = [...corpo.matchAll(gesto.regex)].map((m) => m[0].trim());
    const minimo = gesto.minimo ?? 2;
    if (matches.length >= minimo) {
      const exemplos = [...new Set(matches)].slice(0, 3);
      resultado.push({ gesto: gesto.rotulo, ocorrencias: matches.length, exemplos });
    }
  }
  return resultado.sort((a, b) => b.ocorrencias - a.ocorrencias);
}

function detectarNomesSuspeitos(corpo: string, nomesConhecidos: readonly string[]): NomeSuspeito[] {
  const partes = [...partesDosNomes(nomesConhecidos)].filter((p) => p.length >= 4);
  if (partes.length === 0) return [];

  const exatos = new Set(partes.map(normalizarSimples));
  // Captura palavras com inicial maiúscula (no meio da frase ou, com rigor maior, também no início).
  const regex = /(?<![A-ZÁÉÍÓÚÂÊÔÃÕÇa-záéíóúâêôãõç])([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]{3,})/gu;
  const achados = new Map<string, { parecidoCom: string; ocorrencias: number }>();

  for (const match of corpo.matchAll(regex)) {
    const palavra = match[1];
    if (!palavra) continue;
    const indice = match.index ?? 0;
    const antes = corpo.slice(Math.max(0, indice - 4), indice);
    const noMeioDaFrase = /[\p{Ll}\p{N},;]\s+$/u.test(antes);
    const norm = normalizarSimples(palavra);
    if (exatos.has(norm) || STOPWORDS.has(palavra.toLowerCase())) continue;

    for (const nome of partes) {
      const nomeNorm = normalizarSimples(nome);
      const maxDist = noMeioDaFrase ? (nomeNorm.length >= 5 ? 2 : 1) : nomeNorm.length >= 5 ? 1 : 0;
      if (maxDist === 0 || Math.abs(norm.length - nomeNorm.length) > maxDist) continue;
      const dist = distanciaEdicao(norm, nomeNorm);
      if (dist > 0 && dist <= maxDist) {
        const capitalizado = nome.charAt(0).toUpperCase() + nome.slice(1);
        const atual = achados.get(palavra);
        if (atual) atual.ocorrencias += 1;
        else achados.set(palavra, { parecidoCom: capitalizado, ocorrencias: 1 });
        break;
      }
    }
  }

  return [...achados.entries()]
    .map(([encontrado, info]) => ({
      encontrado,
      parecidoCom: info.parecidoCom,
      ocorrencias: info.ocorrencias,
    }))
    .sort((a, b) => b.ocorrencias - a.ocorrencias);
}

function calcularRitmo(corpo: string): RitmoDoTexto {
  const cenas = corpo
    .split(SEPARADOR_DE_CENA)
    .map((parte) => parte.trim())
    .filter((parte) => parte !== '');

  const palavrasPorCena = cenas.map((texto, indice) => ({
    cena: indice + 1,
    palavras: contarPalavras(texto),
  }));

  const paragrafos = corpo
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p !== '' && p !== '* * *');

  const paragrafosTotal = paragrafos.length;
  const paragrafosDeDialogo = paragrafos.filter((p) => /^[—–-]\s*/.test(p)).length;
  const palavrasTotal = contarPalavras(corpo);
  const frases = corpo
    .replace(/\* \* \*/g, '')
    .split(/[.!?…]+(?:\s|$)/)
    .map((f) => f.trim())
    .filter((f) => f.length > 0 && contarPalavras(f) > 0);

  return {
    palavrasTotal,
    paragrafosTotal,
    paragrafosDeDialogo,
    proporcaoDeDialogo:
      paragrafosTotal > 0 ? Number((paragrafosDeDialogo / paragrafosTotal).toFixed(3)) : 0,
    mediaPalavrasPorFrase:
      frases.length > 0 ? Number((palavrasTotal / frases.length).toFixed(1)) : 0,
    mediaPalavrasPorParagrafo:
      paragrafosTotal > 0 ? Number((palavrasTotal / paragrafosTotal).toFixed(1)) : 0,
    palavrasPorCena,
  };
}

export interface EntradaDoRaioX {
  corpo: string;
  textoAnterior?: string | undefined;
  regras?: readonly RegraRapida[];
  nomesConhecidos?: readonly string[];
}

/** Roda todas as verificações locais do Raio-x no corpo do capítulo. */
export function analisarRaioX(entrada: EntradaDoRaioX): ResultadoDoRaioX {
  const corpo = entrada.corpo.trim();
  const palavras = palavrasMinusculas(corpo);
  const palavrasAnteriores = entrada.textoAnterior ? palavrasMinusculas(entrada.textoAnterior) : [];
  const nomes = entrada.nomesConhecidos ?? [];
  const nomesSet = partesDosNomes(nomes);

  return {
    palavrasDemais: detectarPalavrasDemais(palavras, nomesSet),
    frasesRepetidas: detectarFrasesRepetidas(palavras, palavrasAnteriores),
    vicios: detectarVicios(corpo, entrada.regras ?? []),
    gestosRepetidos: detectarGestosRepetidos(corpo),
    nomesSuspeitos: detectarNomesSuspeitos(corpo, nomes),
    ritmo: calcularRitmo(corpo),
  };
}

/** Conta quantas vezes um trecho exato aparece no texto. */
export function contarOcorrenciasExatas(texto: string, trecho: string): number {
  if (!trecho) return 0;
  let total = 0;
  let inicio = 0;
  for (;;) {
    const pos = texto.indexOf(trecho, inicio);
    if (pos === -1) break;
    total += 1;
    inicio = pos + trecho.length;
  }
  return total;
}

export interface SubstituicaoDeRevisao {
  id: string;
  trecho: string;
  sugestao: string;
}

/**
 * Aplica apenas substituições cujo trecho aparece exatamente uma vez no texto atual e não se
 * sobrepõe a outro aviso já selecionado.
 */
export function substituirTrechosUnicos(
  texto: string,
  substituicoes: readonly SubstituicaoDeRevisao[],
): { texto: string; aplicados: string[]; ignorados: string[] } {
  const faixas: { id: string; inicio: number; fim: number; sugestao: string }[] = [];
  const ignorados: string[] = [];

  for (const item of substituicoes) {
    if (!item.trecho || contarOcorrenciasExatas(texto, item.trecho) !== 1) {
      ignorados.push(item.id);
      continue;
    }
    const inicio = texto.indexOf(item.trecho);
    const fim = inicio + item.trecho.length;
    const sobrepoe = faixas.some((f) => inicio < f.fim && fim > f.inicio);
    if (sobrepoe) {
      ignorados.push(item.id);
      continue;
    }
    faixas.push({ id: item.id, inicio, fim, sugestao: item.sugestao });
  }

  // Substitui do fim para o começo para não deslocar os índices.
  faixas.sort((a, b) => b.inicio - a.inicio);
  let novo = texto;
  for (const faixa of faixas) {
    novo = novo.slice(0, faixa.inicio) + faixa.sugestao + novo.slice(faixa.fim);
  }

  return {
    texto: novo,
    aplicados: faixas.map((f) => f.id),
    ignorados,
  };
}

/** Resume o Raio-x para enviar como dica ao `revisar_capitulo` (evita avisos repetidos). */
export function formatarRaioXParaPedido(raioX: ResultadoDoRaioX): string {
  const linhas: string[] = [];
  if (raioX.frasesRepetidas.length > 0) {
    linhas.push(
      `Frases repetidas já encontradas: ${raioX.frasesRepetidas
        .map(
          (f) =>
            `"${f.frase}" (${f.ocorrencias}×${f.noCapituloAnterior ? ', também no cap. anterior' : ''})`,
        )
        .join('; ')}.`,
    );
  }
  if (raioX.gestosRepetidos.length > 0) {
    linhas.push(
      `Gestos repetidos já encontrados: ${raioX.gestosRepetidos
        .map((g) => `${g.gesto} (${g.ocorrencias}×)`)
        .join('; ')}.`,
    );
  }
  if (raioX.vicios.length > 0) {
    linhas.push(
      `Vícios das regras já encontrados: ${raioX.vicios
        .map((v) => `"${v.trecho}" (${v.ocorrencias}×)`)
        .join('; ')}.`,
    );
  }
  if (raioX.nomesSuspeitos.length > 0) {
    linhas.push(
      `Nomes suspeitos já encontrados: ${raioX.nomesSuspeitos
        .map((n) => `"${n.encontrado}" (parecido com ${n.parecidoCom})`)
        .join('; ')}.`,
    );
  }
  if (raioX.palavrasDemais.length > 0) {
    linhas.push(
      `Palavras frequentes já sinalizadas: ${raioX.palavrasDemais
        .slice(0, 8)
        .map((p) => `${p.palavra} (${p.ocorrencias}×)`)
        .join(', ')}.`,
    );
  }
  if (linhas.length === 0) return 'Nenhum ponto simples foi sinalizado pelo Raio-x local.';
  return linhas.join('\n');
}
