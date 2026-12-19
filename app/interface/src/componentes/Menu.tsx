import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import estilos from './Menu.module.css';

export interface ItemDeAcao {
  rotulo: string;
  aoEscolher: () => void;
  /** Aparece, mas não dá para escolher (continua no alcance das setas, com `aria-disabled`). */
  desabilitado?: boolean;
  /** Uma observação ao lado do rótulo ("já tem a cópia"). */
  nota?: string;
}

/** A lista de ações do botão `⋯`: setas para andar, `Esc` ou clique fora para fechar. */
export function Menu({
  rotulo,
  aberto,
  aoMudar,
  itens,
  gatilho,
}: {
  rotulo: string;
  aberto: boolean;
  aoMudar: (aberto: boolean) => void;
  itens: ItemDeAcao[];
  /** Um botão com texto no lugar do `⋯` (por exemplo, "Usar numa história"). */
  gatilho?: ReactNode;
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
        className={`${estilos.botao} ${gatilho ? estilos.comTexto : ''}`}
        aria-label={gatilho ? undefined : rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => aoMudar(!aberto)}
      >
        {gatilho ?? '⋯'}
      </button>
      {aberto ? (
        <div
          role="menu"
          tabIndex={-1}
          aria-label={rotulo}
          className={estilos.lista}
          onKeyDown={aoTeclar}
        >
          {itens.map((item, indice) => (
            <button
              key={`${indice}-${item.rotulo}`}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={estilos.item}
              aria-disabled={item.desabilitado || undefined}
              onClick={() => {
                if (item.desabilitado) return;
                aoMudar(false);
                botao.current?.focus();
                item.aoEscolher();
              }}
            >
              {item.rotulo}
              {item.nota ? <span className={estilos.nota}>{item.nota}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
