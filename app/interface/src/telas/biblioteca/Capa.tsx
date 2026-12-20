import type { Historia, Trabalho } from '@gc/compartilhado';
import { useState } from 'react';
import { Link } from 'react-router';
import { textos } from '../../textos/pt-BR.ts';
import { MenuDaHistoria } from '../historia/MenuDaHistoria.tsx';
import { situacaoDe, tituloDe } from '../historia/situacao.ts';
import estilos from './Biblioteca.module.css';

const t = textos.biblioteca;

/** Uma história na estante: a capa leva a ela; o `⋯` (ou o clique direito) abre o menu. */
export function Capa({ historia, trabalhos }: { historia: Historia; trabalhos: Trabalho[] }) {
  const [menu, setMenu] = useState(false);
  const situacao = situacaoDe(historia, trabalhos);
  const titulo = tituloDe(historia);
  const planejando = historia.rascunhoDoPassoAPasso;
  const acao = planejando
    ? planejando.passo === 'resumo'
      ? t.verPlanejamento
      : t.continuarPlanejamento
    : t.abrir;

  return (
    <li
      className={estilos.item}
      onContextMenu={(evento) => {
        evento.preventDefault();
        setMenu(true);
      }}
    >
      <Link
        className={estilos.capa}
        style={{ background: `var(--capa-${historia.capa.cor})` }}
        to={
          planejando
            ? historia.tipo === 'serie'
              ? `/nova/serie/${historia.id}`
              : `/nova/conto/${historia.id}`
            : `/historia/${historia.id}`
        }
        aria-label={`${acao}: ${titulo}`}
      >
        <span className={estilos.tituloDaCapa}>{titulo}</span>
        {situacao.progresso > 0 || situacao.rodando ? (
          <span
            className={`${estilos.fita} ${situacao.rodando ? estilos.pulsando : ''}`}
            style={{ height: `${Math.max(0.2, situacao.progresso) * 100}%` }}
            aria-hidden="true"
          />
        ) : null}
      </Link>
      <div className={estilos.legendaDaCapa}>
        <div>
          <strong className={estilos.nome}>{titulo}</strong>
          <p className={estilos.situacao}>
            {historia.arquivada ? `${t.arquivada}. ` : ''}
            {historia.tipo === 'serie' && historia.serie
              ? `${t.serie(historia.progresso.capitulosEscritos, historia.serie.capitulosPlanejados)}. `
              : ''}
            {situacao.texto}
            {historia.progresso.palavras > 0 ? `, ${t.palavras(historia.progresso.palavras)}` : ''}
          </p>
        </div>
        <MenuDaHistoria historia={historia} aberto={menu} aoMudar={setMenu} comAbrir />
      </div>
    </li>
  );
}
