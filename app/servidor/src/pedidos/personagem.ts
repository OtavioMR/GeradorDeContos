import {
  CAMPOS_DA_FICHA,
  CAMPOS_DA_FICHA_RESUMIDA,
  PARTES_DA_FICHA,
  ROTULOS_DAS_PARTES,
  type Personagem,
} from '@gc/compartilhado';

const MARCA = {
  eu: 'definido pelo leitor: não alterar',
  ia: 'preenchido pela IA: pode desenvolver',
} as const;

const AVISO_INSPIRADO =
  'Inspirado no leitor: use somente o que está nesta ficha; nunca invente detalhes da vida real dele.';

const LIMITE_DO_VALOR_RESUMIDO = 300;

/** Rótulo de cada situação de fala conhecida; as escritas à mão ficam como o leitor escreveu. */
function linhasDeExemplos(personagem: Personagem): string[] {
  return (personagem.exemplosDeFala ?? [])
    .filter((exemplo) => exemplo.texto.trim() !== '')
    .map((exemplo) => {
      const texto = exemplo.texto.trim();
      const fala = /^[—–-]/.test(texto) ? texto : `— ${texto}`;
      const situacao = exemplo.situacao.trim();
      return `- ${situacao ? `(${situacao}) ` : ''}${fala}`;
    });
}

/** A parte "Nesta história" da cópia: só o que está preenchido. `undefined` se nada. */
function parteNestaHistoria(personagem: Personagem): string | undefined {
  const nesta = personagem.nestaHistoria;
  if (!nesta) return undefined;
  const linhas = [
    ['Estado emocional', nesta.estadoEmocional],
    ['O que sabe', nesta.oQueSabe],
    ['O que esconde', nesta.oQueEsconde],
    ['O que mudou', nesta.oQueMudou],
  ]
    .filter(([, valor]) => (valor ?? '').trim() !== '')
    .map(([rotulo, valor]) => `${rotulo}: ${(valor ?? '').trim()}`);
  return linhas.length > 0 ? `Nesta história:\n${linhas.join('\n')}` : undefined;
}

function linhasDeRelacoes(personagem: Personagem): string[] {
  return personagem.relacoes
    .filter((relacao) => relacao.nome.trim() !== '')
    .map(
      (relacao) =>
        `- ${relacao.nome.trim()} (${relacao.tipo.trim() || 'relação'})${relacao.frase.trim() ? `: ${relacao.frase.trim()}` : ''}`,
    );
}

function cortar(texto: string, limite: number): string {
  return texto.length <= limite ? texto : `${texto.slice(0, limite - 1).trimEnd()}…`;
}

/**
 * A ficha resumida de um personagem do elenco (04_ia.md, seção 10): nome, resumo, só os campos
 * essenciais, relações, o que mudou nesta história e os exemplos de fala. Compacta: sem marca de
 * origem por campo, cada valor cortado em ~300 caracteres.
 */
export function formatarFichaResumida(personagem: Personagem): string {
  const nome = personagem.campos.nome?.valor?.trim() || 'Sem nome';
  const partes: string[] = [`${nome}${personagem.inspiradoEmMim ? ' (inspirado no leitor)' : ''}`];
  const resumo = personagem.resumo?.trim();
  if (resumo) partes.push(`Resumo: ${resumo}`);

  for (const campo of CAMPOS_DA_FICHA.filter((c) => CAMPOS_DA_FICHA_RESUMIDA.includes(c.id))) {
    const valor = personagem.campos[campo.id]?.valor?.trim() ?? '';
    if (valor !== '') partes.push(`${campo.rotulo}: ${cortar(valor, LIMITE_DO_VALOR_RESUMIDO)}`);
  }

  const relacoes = linhasDeRelacoes(personagem);
  if (relacoes.length > 0) partes.push(`Relações:\n${relacoes.join('\n')}`);
  const nesta = parteNestaHistoria(personagem);
  if (nesta) partes.push(nesta);
  if (personagem.inspiradoEmMim) partes.push(AVISO_INSPIRADO);
  const exemplos = linhasDeExemplos(personagem);
  if (exemplos.length > 0)
    partes.push(`Exemplos de fala (mantenha esta voz):\n${exemplos.join('\n')}`);
  return partes.join('\n');
}

/**
 * A ficha do personagem para a camada 4 do pedido (04_ia.md, seção 9.1): campo a campo, por parte,
 * com a origem por extenso, mais as relações. Campo vazio não aparece.
 */
export function formatarFicha(personagem: Personagem): string {
  const partes: string[] = [];
  for (const parte of PARTES_DA_FICHA) {
    const linhas: string[] = [];
    for (const campo of CAMPOS_DA_FICHA.filter((c) => c.parte === parte)) {
      const escolha = personagem.campos[campo.id];
      const valor = escolha?.valor?.trim() ?? '';
      if (!escolha || valor === '') continue;
      const marca = escolha.origem === 'ia' ? MARCA.ia : MARCA.eu;
      linhas.push(`${campo.rotulo}: ${valor}  [${marca}]`);
    }
    if (linhas.length > 0) partes.push(`${ROTULOS_DAS_PARTES[parte]}:\n${linhas.join('\n')}`);
  }

  const relacoes = linhasDeRelacoes(personagem);
  if (relacoes.length > 0) partes.push(`Relações:\n${relacoes.join('\n')}`);

  const nesta = parteNestaHistoria(personagem);
  if (nesta) partes.push(nesta);
  const exemplos = linhasDeExemplos(personagem);
  if (exemplos.length > 0)
    partes.push(`Exemplos de fala (mantenha esta voz):\n${exemplos.join('\n')}`);

  const resumo = personagem.resumo?.trim();
  const cabecalho = [
    ...(resumo ? [`Resumo: ${resumo}`] : []),
    ...(personagem.inspiradoEmMim ? [AVISO_INSPIRADO] : []),
  ];
  if (partes.length === 0 && cabecalho.length === 0) return 'Ficha do personagem: ainda vazia.';
  return `Ficha do personagem:\n${cabecalho.join('\n')}${cabecalho.length > 0 ? '\n' : ''}\n${partes.join('\n\n')}`.trimEnd();
}
