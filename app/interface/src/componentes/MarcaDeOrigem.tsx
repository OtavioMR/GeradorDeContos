import type { MarcaDeOrigem as Marca } from '@gc/compartilhado';
import { textos } from '../textos/pt-BR.ts';
import estilos from './MarcaDeOrigem.module.css';

/**
 * A marca de quem decidiu uma escolha (05_interface.md, seção 9.2). Sempre forma + texto, nunca só
 * cor: "Eu defini" tem contorno dourado e ponto cheio; "A IA decide" e "A IA decidiu", contorno
 * simples e ponto cheio; "Tanto faz", contorno simples sem ponto; "Em aberto", contorno tracejado e
 * ponto vazio. Com `aoClicar` vira um botão que devolve a escolha para a IA.
 */
export function MarcaDeOrigem({
  marca,
  aoClicar,
  rotuloDoBotao,
}: {
  marca: Marca;
  aoClicar?: () => void;
  /** O que o botão faz, para o leitor de tela. */
  rotuloDoBotao?: string;
}) {
  const conteudo = (
    <>
      <span className={estilos.ponto} aria-hidden="true" />
      {textos.marcas[marca]}
    </>
  );
  if (!aoClicar) {
    return (
      <span className={estilos.marca} data-marca={marca}>
        {conteudo}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={`${estilos.marca} ${estilos.botao}`}
      data-marca={marca}
      aria-label={`${textos.marcas[marca]}. ${rotuloDoBotao ?? textos.marcas.voltarParaIaDecide}`}
      onClick={aoClicar}
    >
      {conteudo}
    </button>
  );
}
