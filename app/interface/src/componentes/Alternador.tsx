import type { ComponentProps, ReactNode } from 'react';
import estilos from './Alternador.module.css';

interface PropsDoAlternador extends Omit<ComponentProps<'input'>, 'type' | 'role' | 'children'> {
  /** O que o alternador liga ou desliga (também é o nome lido pelo leitor de tela). */
  rotulo: ReactNode;
}

/** Liga e desliga. É uma caixa de seleção com papel de interruptor: teclado e leitor de tela já funcionam. */
export function Alternador({ rotulo, className, ...resto }: PropsDoAlternador) {
  return (
    <label className={[estilos.alternador, className ?? ''].join(' ').trim()}>
      <input {...resto} type="checkbox" role="switch" />
      <span>{rotulo}</span>
    </label>
  );
}
