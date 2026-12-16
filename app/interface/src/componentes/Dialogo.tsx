import { useEffect, useId, useRef, type ReactNode } from 'react';
import estilos from './Dialogo.module.css';

/** Janela por cima da tela. O `<dialog>` prende o foco e devolve ao botão de antes ao fechar. */
export function Dialogo({
  titulo,
  aoFechar,
  children,
}: {
  titulo: string;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idDoTitulo = useId();

  useEffect(() => {
    const dialogo = ref.current;
    const antes = document.activeElement as HTMLElement | null;
    dialogo?.showModal();
    dialogo?.querySelector<HTMLElement>('input, button')?.focus();
    return () => {
      dialogo?.close();
      antes?.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={estilos.dialogo}
      aria-labelledby={idDoTitulo}
      onCancel={(evento) => {
        evento.preventDefault();
        aoFechar();
      }}
    >
      <h2 id={idDoTitulo} className={estilos.titulo}>
        {titulo}
      </h2>
      {children}
    </dialog>
  );
}
