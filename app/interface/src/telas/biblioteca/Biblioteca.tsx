import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Biblioteca.module.css';

/**
 * A estante. No marco 1.1 ela ainda está vazia: o botão "Novo conto" chega com o marco 1.4,
 * e as histórias com os marcos seguintes.
 */
export function Biblioteca() {
  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <TituloDeTela>{textos.biblioteca.titulo}</TituloDeTela>
      </header>
      <Vazio>{textos.biblioteca.vazio}</Vazio>
    </div>
  );
}
