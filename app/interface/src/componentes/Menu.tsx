import { useEffect, useRef, type KeyboardEvent } from 'react';
import estilos from './Menu.module.css';

export interface ItemDeAcao {
  rotulo: string;
  aoEscolher: () => void;
}

/** A lista de ações do botão `⋯`: setas para andar, `Esc` ou clique fora para fechar. */
export function Menu({
  rotulo,
  aberto,
  aoMudar,
  itens,
}: {
  rotulo: string;
  aberto: boolean;
  aoMudar: (aberto: boolean) => void;
  itens: ItemDeAcao[];
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    caixa.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const fora = (evento: MouseEvent) => {
      if (!caixa.current?.contains(evento.target as Node)) aoMudar(false);
    };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto, aoMudar]);

  const aoTeclar = (evento: KeyboardEvent) => {
    if (evento.key === 'Escape' || evento.key === 'Tab') {
      aoMudar(false);
      botao.current?.focus();
      return;
    }
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return;
    evento.preventDefault();
    const lista = [...(caixa.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const atual = lista.indexOf(document.activeElement as HTMLElement);
    const passo = evento.key === 'ArrowDown' ? 1 : -1;
    lista[(atual + passo + lista.length) % lista.length]?.focus();
  };

  return (
    <div className={estilos.caixa} ref={caixa}>
      <button
        ref={botao}
        type="button"
        className={estilos.botao}
        aria-label={rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => aoMudar(!aberto)}
      >
        {'⋯'}
      </button>
      {aberto ? (
        <div
          role="menu"
          tabIndex={-1}
          aria-label={rotulo}
          className={estilos.lista}
          onKeyDown={aoTeclar}
        >
          {itens.map((item) => (
            <button
              key={item.rotulo}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={estilos.item}
              onClick={() => {
                aoMudar(false);
                botao.current?.focus();
                item.aoEscolher();
              }}
            >
              {item.rotulo}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
