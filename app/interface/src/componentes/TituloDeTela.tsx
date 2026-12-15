import type { ReactNode } from 'react';
import estilos from './TituloDeTela.module.css';

/**
 * O único `h1` da tela. Ao trocar de tela o foco vai para ele (05_interface.md, seção 8.7),
 * por isso aceita foco programático.
 */
export function TituloDeTela({ children }: { children: ReactNode }) {
  return (
    <h1 className={estilos.titulo} tabIndex={-1}>
      {children}
    </h1>
  );
}
