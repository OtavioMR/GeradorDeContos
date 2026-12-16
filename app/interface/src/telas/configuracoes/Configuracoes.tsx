import { NavLink, Navigate, useParams } from 'react-router';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { textos } from '../../textos/pt-BR.ts';
import { NaoEncontrada } from '../naoEncontrada/NaoEncontrada.tsx';
import { AbaDeDados } from './AbaDeDados.tsx';
import { AbaSobre } from './AbaSobre.tsx';
import { AbaDeEscrita } from './AbaDeEscrita.tsx';
import { AbaDeIAs } from './AbaDeIAs.tsx';
import { AjustesDeAparencia } from './AjustesDeAparencia.tsx';
import estilos from './Configuracoes.module.css';

/** As abas que já funcionam. */
const ABAS = [
  { id: 'aparencia', rotulo: textos.aparencia.titulo },
  { id: 'ias', rotulo: textos.configuracoes.ias.aba },
  { id: 'escrita', rotulo: textos.escrita.aba },
  { id: 'dados', rotulo: textos.dados.aba },
  { id: 'sobre', rotulo: textos.sobre.aba },
] as const;

export function Configuracoes() {
  const { aba } = useParams();
  if (aba === undefined) return <Navigate to="/configuracoes/aparencia" replace />;
  if (!ABAS.some((item) => item.id === aba)) return <NaoEncontrada />;

  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <TituloDeTela>{textos.configuracoes.titulo}</TituloDeTela>
      </header>
      <div className={estilos.corpo}>
        <nav className={estilos.abas} aria-label={textos.configuracoes.abas}>
          {ABAS.map((item) => (
            <NavLink key={item.id} to={`/configuracoes/${item.id}`} className={estilos.aba}>
              {item.rotulo}
            </NavLink>
          ))}
        </nav>
        <div className={estilos.conteudo}>
          {aba === 'aparencia' ? <AjustesDeAparencia /> : null}
          {aba === 'ias' ? <AbaDeIAs /> : null}
          {aba === 'escrita' ? <AbaDeEscrita /> : null}
          {aba === 'dados' ? <AbaDeDados /> : null}
          {aba === 'sobre' ? <AbaSobre /> : null}
        </div>
      </div>
    </div>
  );
}
