import { Link } from 'react-router';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NaoEncontrada.module.css';

/** Endereço que não existe (por exemplo, uma tela de uma etapa que ainda não foi construída). */
export function NaoEncontrada() {
  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <TituloDeTela>{textos.naoEncontrada.titulo}</TituloDeTela>
      </header>
      <p className={estilos.texto}>{textos.naoEncontrada.explicacao}</p>
      <Link className={estilos.link} to="/">
        {textos.naoEncontrada.voltar}
      </Link>
    </div>
  );
}
