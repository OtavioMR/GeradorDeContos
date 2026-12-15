import type { ReactNode } from 'react';
import estilos from './Vazio.module.css';

/** Tela ou lista sem conteúdo: uma frase que explica e, quando existir, a ação principal. */
export function Vazio({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
  return (
    <div className={estilos.vazio}>
      <p className={estilos.texto}>{children}</p>
      {acao}
    </div>
  );
}
