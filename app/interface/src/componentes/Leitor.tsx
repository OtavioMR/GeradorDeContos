import { memo, type CSSProperties, type ReactNode } from 'react';
import { useConfig } from '../dados/consultas.ts';
import { textos } from '../textos/pt-BR.ts';
import estilos from './Leitor.module.css';

/** Texto com `*itálico*` (o único destaque que a prosa usa). */
function Inline({ texto }: { texto: string }) {
  const partes: ReactNode[] = [];
  const regra = /\*([^*\n]+)\*/g;
  let fim = 0;
  for (let achado = regra.exec(texto); achado; achado = regra.exec(texto)) {
    if (achado.index > fim) partes.push(texto.slice(fim, achado.index));
    partes.push(<em key={achado.index}>{achado[1]}</em>);
    fim = achado.index + achado[0].length;
  }
  if (fim < texto.length) partes.push(texto.slice(fim));
  return <>{partes}</>;
}

const Bloco = memo(function Bloco({
  texto,
  primeiro,
  pena,
  destacado,
}: {
  texto: string;
  primeiro: boolean;
  pena: boolean;
  destacado: boolean;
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
      <Inline texto={texto} />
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
  children,
}: {
  numero: number;
  titulo: string;
  texto: string;
  escrevendo?: boolean;
  /** As cenas (a primeira é 0) que estão sendo mudadas. */
  destaque?: ReadonlySet<number>;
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
      <div className={estilos.texto}>
        {children}
        {blocos.map((bloco, indice) => (
          <Bloco
            key={indice}
            texto={bloco}
            primeiro={indice === 0}
            pena={escrevendo && indice === blocos.length - 1}
            destacado={destaque?.has(cenaDoBloco[indice] ?? 0) ?? false}
          />
        ))}
        {escrevendo && blocos.length === 0 ? (
          <span className={estilos.pena} aria-hidden="true" />
        ) : null}
      </div>
    </article>
  );
}
