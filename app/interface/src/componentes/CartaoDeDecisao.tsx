import type { ReactNode } from 'react';
import estilos from './CartaoDeDecisao.module.css';

/**
 * Quando um trabalho para e precisa de uma escolha minha (a cota acabou, por exemplo): título,
 * explicação e de 2 a 4 botões. Fica em `--alerta`, para chamar atenção sem assustar.
 */
export function CartaoDeDecisao({
  titulo,
  children,
  acoes,
}: {
  titulo: string;
  children?: ReactNode;
  acoes: ReactNode;
}) {
  return (
    <section className={estilos.cartao} aria-label={titulo}>
      <h3 className={estilos.titulo}>{titulo}</h3>
      {children ? <p className={estilos.texto}>{children}</p> : null}
      <div className={estilos.acoes}>{acoes}</div>
    </section>
  );
}
