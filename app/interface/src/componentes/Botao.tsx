import type { ComponentProps, ReactNode } from 'react';
import estilos from './Botao.module.css';

export type VarianteDoBotao = 'principal' | 'normal' | 'discreto' | 'perigo';

interface PropsDoBotao extends ComponentProps<'button'> {
  /** Um botão principal (bordô) por tela. */
  variante?: VarianteDoBotao;
  /** Mais alto (44 px), para o "Continuar de onde parei". */
  grande?: boolean;
  /** Ocupado: desabilitado. Escreva no botão o texto da ação em andamento ("Escrevendo…"). */
  ocupado?: boolean;
  icone?: ReactNode;
}

export function Botao({
  variante = 'normal',
  grande = false,
  ocupado = false,
  icone,
  disabled,
  className,
  children,
  type = 'button',
  ...resto
}: PropsDoBotao) {
  const classes = [estilos.botao, estilos[variante], grande ? estilos.grande : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <button
      {...resto}
      type={type}
      className={classes}
      disabled={disabled || ocupado}
      aria-busy={ocupado || undefined}
    >
      {icone}
      {children}
    </button>
  );
}
