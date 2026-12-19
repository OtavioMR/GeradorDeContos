import { useId, useRef, type KeyboardEvent } from 'react';
import estilos from './Escala.module.css';

const primeiraMaiuscula = (texto: string) =>
  `${texto.charAt(0).toLocaleUpperCase('pt-BR')}${texto.slice(1)}`;

/**
 * Uma escala de 5 pontos entre dois extremos ("reservado" ↔ "expansivo"). É um grupo de rádio:
 * as setas andam entre os pontos e escolhem, `Home` e `End` vão às pontas. O valor é o texto da
 * posição ("Mais reservado"), como no catálogo da ficha (05_interface.md, seção 5).
 */
export function Escala({
  rotulo,
  opcoes,
  extremos,
  valor,
  aoMudar,
}: {
  /** Nome do grupo, lido pelo leitor de tela. */
  rotulo: string;
  /** As 5 posições, da ponta da esquerda para a da direita. */
  opcoes: readonly string[];
  extremos: readonly [string, string];
  valor: string | undefined;
  aoMudar: (valor: string) => void;
}) {
  const idDoRotulo = useId();
  const pontos = useRef<(HTMLButtonElement | null)[]>([]);
  const indiceEscolhido = valor === undefined ? -1 : opcoes.indexOf(valor);
  // Sem escolha, o Tab entra pelo ponto do meio.
  const indiceDoTab = indiceEscolhido >= 0 ? indiceEscolhido : Math.floor(opcoes.length / 2);

  const ir = (indice: number) => {
    const proximo = Math.min(Math.max(indice, 0), opcoes.length - 1);
    const opcao = opcoes[proximo];
    if (opcao === undefined) return;
    aoMudar(opcao);
    pontos.current[proximo]?.focus();
  };

  const aoTeclar = (evento: KeyboardEvent, indice: number) => {
    const alvo =
      evento.key === 'ArrowRight' || evento.key === 'ArrowDown'
        ? indice + 1
        : evento.key === 'ArrowLeft' || evento.key === 'ArrowUp'
          ? indice - 1
          : evento.key === 'Home'
            ? 0
            : evento.key === 'End'
              ? opcoes.length - 1
              : undefined;
    if (alvo === undefined) return;
    evento.preventDefault();
    ir(alvo);
  };

  return (
    <div className={estilos.escala}>
      <span id={idDoRotulo} className="soParaLeitorDeTela">
        {rotulo}
      </span>
      <div role="radiogroup" aria-labelledby={idDoRotulo} className={estilos.pontos}>
        {opcoes.map((opcao, indice) => (
          <button
            key={opcao}
            ref={(elemento) => {
              pontos.current[indice] = elemento;
            }}
            type="button"
            role="radio"
            aria-checked={indice === indiceEscolhido}
            aria-label={opcao}
            title={opcao}
            tabIndex={indice === indiceDoTab ? 0 : -1}
            className={estilos.ponto}
            onClick={() => aoMudar(opcao)}
            onKeyDown={(evento) => aoTeclar(evento, indice)}
          >
            <span className={estilos.miolo} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className={estilos.extremos} aria-hidden="true">
        <span>{primeiraMaiuscula(extremos[0])}</span>
        <span>{primeiraMaiuscula(extremos[1])}</span>
      </div>
    </div>
  );
}
