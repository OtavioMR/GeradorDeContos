import { useId, useState } from 'react';
import { textos } from '../textos/pt-BR.ts';
import estilos from './Opcoes.module.css';

/**
 * Um grupo de opções de escolha única ou múltipla: botões que ficam bordôs quando escolhidos.
 * Com `permiteOutra` tem o "Outra…", para escrever do meu jeito (05_interface.md, seção 5).
 */
export function Opcoes({
  rotulo,
  opcoes,
  valores,
  multipla = false,
  permiteOutra = true,
  aoMudar,
}: {
  /** Nome do grupo, lido pelo leitor de tela. */
  rotulo: string;
  opcoes: readonly string[];
  /** O que está escolhido. Valores fora de `opcoes` contam como "Outra…". */
  valores: readonly string[];
  multipla?: boolean;
  permiteOutra?: boolean;
  aoMudar: (valores: string[]) => void;
}) {
  const idDaOutra = useId();
  const conhecidos = valores.filter((valor) => opcoes.includes(valor));
  const outra = valores.find((valor) => !opcoes.includes(valor)) ?? '';
  const [abertaPeloBotao, abrir] = useState(false);
  const outraAberta = abertaPeloBotao || outra !== '';

  const alternar = (opcao: string) => {
    if (multipla) {
      const proximos = conhecidos.includes(opcao)
        ? conhecidos.filter((valor) => valor !== opcao)
        : [...conhecidos, opcao];
      aoMudar(outra ? [...proximos, outra] : proximos);
    } else {
      abrir(false);
      aoMudar([opcao]);
    }
  };

  const escreverOutra = (texto: string) => {
    const base = multipla ? conhecidos : [];
    aoMudar(texto.trim() === '' ? base : [...base, texto]);
  };

  return (
    <div className={estilos.opcoes}>
      <div role="group" aria-label={rotulo} className={estilos.grupo}>
        {opcoes.map((opcao) => (
          <button
            key={opcao}
            type="button"
            className={estilos.opcao}
            aria-pressed={conhecidos.includes(opcao)}
            onClick={() => alternar(opcao)}
          >
            {opcao}
          </button>
        ))}
        {permiteOutra ? (
          <button
            type="button"
            className={estilos.opcao}
            aria-pressed={outraAberta}
            aria-controls={idDaOutra}
            aria-expanded={outraAberta}
            onClick={() => abrir((aberta) => !aberta)}
          >
            {textos.campo.outra}
          </button>
        ) : null}
      </div>
      {permiteOutra && outraAberta ? (
        <input
          id={idDaOutra}
          type="text"
          className={estilos.outra}
          aria-label={textos.campo.outraRotulo(rotulo)}
          value={outra}
          onChange={(evento) => escreverOutra(evento.target.value)}
        />
      ) : null}
    </div>
  );
}
