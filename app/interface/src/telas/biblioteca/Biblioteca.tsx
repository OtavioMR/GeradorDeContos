import { PASSOS_DO_NOVO_CONTO, type Historia } from '@gc/compartilhado';
import { Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import { useHistorias } from '../../dados/historias.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Biblioteca.module.css';

const t = textos.biblioteca;

function Linha({ historia }: { historia: Historia }) {
  const passo = historia.rascunhoDoPassoAPasso?.passo;
  const pronto = passo === 'resumo';
  const numero = passo ? PASSOS_DO_NOVO_CONTO.indexOf(passo) + 1 : 0;
  return (
    <li className={estilos.historia}>
      <div>
        <strong className={estilos.nome}>{historia.titulo.trim() || t.semTitulo}</strong>
        {passo ? (
          <p className={estilos.situacao}>
            {pronto ? t.planejamentoPronto : t.planejando(numero, PASSOS_DO_NOVO_CONTO.length)}
          </p>
        ) : (
          <p className={estilos.situacao}>
            {historia.progresso.palavras > 0 ? `${t.palavras(historia.progresso.palavras)}. ` : ''}
            {historia.situacao === 'escrevendo' ? t.escrevendo : ''}
          </p>
        )}
      </div>
      {passo ? (
        <Link className={estilos.continuar} to={`/nova/conto/${historia.id}`}>
          {pronto ? t.verPlanejamento : t.continuarPlanejamento}
          <span className="soParaLeitorDeTela">
            {textos.geral.doisPontos(historia.titulo.trim() || t.semTitulo)}
          </span>
        </Link>
      ) : (
        <Link className={estilos.continuar} to={`/historia/${historia.id}`}>
          {historia.progresso.capitulosEscritos > 0 ? t.ler : t.continuarLendo}
          <span className="soParaLeitorDeTela">
            {textos.geral.doisPontos(historia.titulo.trim() || t.semTitulo)}
          </span>
        </Link>
      )}
    </li>
  );
}

/**
 * A estante. Por enquanto lista os planejamentos em andamento; a estante completa, com capas e
 * fitas de progresso, chega com o marco 1.7.
 */
export function Biblioteca() {
  const historias = useHistorias();
  const navegar = useNavigate();
  const lista = (historias.data ?? []).filter((historia) => !historia.arquivada);

  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <TituloDeTela>{t.titulo}</TituloDeTela>
        <Botao
          className={estilos.novo}
          variante="principal"
          icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
          onClick={() => void navegar('/nova/conto')}
        >
          {t.novoConto}
        </Botao>
      </header>

      {historias.isError ? <Faixa tom="erro" titulo={t.erroAoCarregar} /> : null}
      {historias.isPending ? <p aria-busy="true">{t.carregando}</p> : null}
      {historias.data && lista.length === 0 ? <Vazio>{t.vazio}</Vazio> : null}
      {lista.length > 0 ? (
        <section aria-label={t.historias}>
          <ul className={estilos.lista}>
            {lista.map((historia) => (
              <Linha key={historia.id} historia={historia} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
