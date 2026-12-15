import type { ReactNode } from 'react';
import estilos from './Faixa.module.css';

/** Mensagem no topo de uma tela, para estados da tela inteira. */
export function Faixa({
  tom = 'alerta',
  titulo,
  children,
  icone,
}: {
  tom?: 'alerta' | 'erro';
  titulo: string;
  children?: ReactNode;
  icone?: ReactNode;
}) {
  return (
    <div className={`${estilos.faixa} ${estilos[tom]}`} role="status">
      {icone}
      <div>
        <strong className={estilos.titulo}>{titulo}</strong>
        {children ? <p className={estilos.detalhe}>{children}</p> : null}
      </div>
    </div>
  );
}
