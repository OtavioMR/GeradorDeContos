import { memo, type CSSProperties, type ReactNode } from 'react';
import { useConfig } from '../dados/consultas.ts';
import { textos } from '../textos/pt-BR.ts';
import estilos from './Leitor.module.css';

export interface MarcacaoDoTexto {
  id: string;
  trecho: string;
  tipo: 'repeticao' | 'vicio' | 'nome' | 'aviso';
  gravidade?: 'alta' | 'media' | 'baixa' | undefined;
  caseInsensitive?: boolean | undefined;
  palavraInteira?: boolean | undefined;
}

function escaparParaRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface FaixaMarcada {
  inicio: number;
  fim: number;
  marcacao: MarcacaoDoTexto;
}

function acharFaixas(texto: string, marcacoes: readonly MarcacaoDoTexto[]): FaixaMarcada[] {
  const candidatas: FaixaMarcada[] = [];
  for (const marcacao of marcacoes) {
    if (!marcacao.trecho) continue;
    const flags = marcacao.caseInsensitive ? 'giu' : 'gu';
    const corpo = escaparParaRegex(marcacao.trecho);
    const padrao = marcacao.palavraInteira ? `(?<!\\p{L})${corpo}(?!\\p{L})` : corpo;
    const regex = new RegExp(padrao, flags);
    for (let achado = regex.exec(texto); achado; achado = regex.exec(texto)) {
      if (achado[0].length === 0) break;
      candidatas.push({
        inicio: achado.index,
        fim: achado.index + achado[0].length,
        marcacao,
      });
    }
  }
  if (candidatas.length === 0) return [];

  // Prioriza avisos da revisão e trechos mais longos ao resolver sobreposição.
  const peso = (m: MarcacaoDoTexto) =>
    m.tipo === 'aviso' ? 4 : m.tipo === 'nome' ? 3 : m.tipo === 'vicio' ? 2 : 1;
  candidatas.sort((a, b) => {
    const p = peso(b.marcacao) - peso(a.marcacao);
    if (p !== 0) return p;
    const len = b.fim - b.inicio - (a.fim - a.inicio);
    if (len !== 0) return len;
    return a.inicio - b.inicio;
  });

  const aceitas: FaixaMarcada[] = [];
  for (const faixa of candidatas) {
    if (!aceitas.some((outra) => faixa.inicio < outra.fim && faixa.fim > outra.inicio)) {
      aceitas.push(faixa);
    }
  }
  return aceitas.sort((a, b) => a.inicio - b.inicio);
}

/** Texto com `*itálico*` (o único destaque que a prosa usa) e marcações opcionais de Raio-x/revisão. */
function Inline({
  texto,
  marcacoes,
  marcacaoFocada,
}: {
  texto: string;
  marcacoes?: readonly MarcacaoDoTexto[] | undefined;
  marcacaoFocada?: string | undefined;
}) {
  const renderizarPuro = (segmento: string, chaveBase: string): ReactNode => {
    if (!marcacoes || marcacoes.length === 0) return segmento;
    const faixas = acharFaixas(segmento, marcacoes);
    if (faixas.length === 0) return segmento;
    const saida: ReactNode[] = [];
    let pos = 0;
    for (const faixa of faixas) {
      if (faixa.inicio > pos) saida.push(segmento.slice(pos, faixa.inicio));
      saida.push(
        <mark
          key={`${chaveBase}-${faixa.inicio}`}
          className={estilos.marcacao}
          data-tipo={faixa.marcacao.tipo}
          data-gravidade={faixa.marcacao.gravidade}
          data-marcacao-id={faixa.marcacao.id}
          data-foco={marcacaoFocada === faixa.marcacao.id ? 'true' : undefined}
        >
          {segmento.slice(faixa.inicio, faixa.fim)}
        </mark>,
      );
      pos = faixa.fim;
    }
    if (pos < segmento.length) saida.push(segmento.slice(pos));
    return saida;
  };

  const partes: ReactNode[] = [];
  const regra = /\*([^*\n]+)\*/g;
  let fim = 0;
  for (let achado = regra.exec(texto); achado; achado = regra.exec(texto)) {
    if (achado.index > fim) {
      partes.push(renderizarPuro(texto.slice(fim, achado.index), `t-${fim}`));
    }
    partes.push(<em key={achado.index}>{renderizarPuro(achado[1] ?? '', `e-${achado.index}`)}</em>);
    fim = achado.index + achado[0].length;
  }
  if (fim < texto.length) partes.push(renderizarPuro(texto.slice(fim), `t-${fim}`));
  return <>{partes}</>;
}

const Bloco = memo(function Bloco({
  texto,
  primeiro,
  pena,
  destacado,
  marcacoes,
  marcacaoFocada,
}: {
  texto: string;
  primeiro: boolean;
  pena: boolean;
  destacado: boolean;
  marcacoes?: readonly MarcacaoDoTexto[] | undefined;
  marcacaoFocada?: string | undefined;
}) {
  if (texto.trim() === '* * *') {
    return (
      <div
        className={estilos.mudancaDeCena}
        role="separator"
        aria-label={textos.leitor.mudancaDeCena}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M7 1l6 6-6 6-6-6z" fill="none" stroke="currentColor" />
        </svg>
      </div>
    );
  }
  return (
    <p
      className={
        [primeiro ? estilos.primeiro : '', destacado ? estilos.destacado : '']
          .filter(Boolean)
          .join(' ') || undefined
      }
    >
      <Inline texto={texto} marcacoes={marcacoes} marcacaoFocada={marcacaoFocada} />
      {pena ? <span className={estilos.pena} aria-hidden="true" /> : null}
    </p>
  );
});

/** Os parágrafos do texto, separados por linhas em branco. */
export function blocosDoTexto(texto: string): string[] {
  return texto.split(/\n{2,}/).filter((bloco) => bloco.trim() !== '');
}

/**
 * O texto do capítulo, com tipografia de livro: título, ornamento, capitular e um losango entre
 * as cenas (05_interface.md, seção 6.5). Com `escrevendo`, mostra o cursor no fim do texto.
 */
export function Leitor({
  numero,
  titulo,
  texto,
  escrevendo = false,
  destaque,
  marcacoes,
  marcacaoFocada,
  children,
}: {
  numero: number;
  titulo: string;
  texto: string;
  escrevendo?: boolean;
  /** As cenas (a primeira é 0) que estão sendo mudadas. */
  destaque?: ReadonlySet<number>;
  /** Marcações opcionais do Raio-x e da revisão. */
  marcacoes?: readonly MarcacaoDoTexto[] | undefined;
  /** Id da marcação selecionada no painel lateral. */
  marcacaoFocada?: string | undefined;
  /** No modo de edição, o editor entra no lugar dos parágrafos. */
  children?: ReactNode;
}) {
  const config = useConfig().data?.aparencia;
  const blocos = blocosDoTexto(texto);
  // Em que cena está cada bloco.
  const cenaDoBloco: number[] = [];
  blocos.reduce((cena, bloco) => {
    cenaDoBloco.push(cena);
    return bloco.trim() === '* * *' ? cena + 1 : cena;
  }, 0);
  const estiloDaLeitura = {
    '--leitura-tamanho': `${(config?.tamanhoDaLetra ?? 19) / 16}rem`,
  } as CSSProperties;

  return (
    <article
      className={estilos.leitura}
      style={estiloDaLeitura}
      data-largura={config?.larguraDaLeitura ?? 'normal'}
      data-fonte={config?.fonteDeLeitura ?? 'serifada'}
    >
      <header className={estilos.abertura}>
        <p className={estilos.numero}>{textos.leitor.capitulo(numero)}</p>
        {titulo ? <h2 className={estilos.titulo}>{titulo}</h2> : null}
        <svg
          className={estilos.ornamento}
          width="120"
          height="14"
          viewBox="0 0 120 14"
          aria-hidden="true"
        >
          <path d="M0 7h48M72 7h48" stroke="currentColor" strokeWidth="1" />
          <path d="M60 1l6 6-6 6-6-6z" fill="none" stroke="currentColor" />
          <circle cx="60" cy="7" r="1.6" fill="currentColor" />
        </svg>
      </header>
      <div className={estilos.texto} data-corpo-do-capitulo="true">
        {children}
        {blocos.map((bloco, indice) => (
          <Bloco
            key={indice}
            texto={bloco}
            primeiro={indice === 0}
            pena={escrevendo && indice === blocos.length - 1}
            destacado={destaque?.has(cenaDoBloco[indice] ?? 0) ?? false}
            marcacoes={marcacoes}
            marcacaoFocada={marcacaoFocada}
          />
        ))}
        {escrevendo && blocos.length === 0 ? (
          <span className={estilos.pena} aria-hidden="true" />
        ) : null}
      </div>
    </article>
  );
}
