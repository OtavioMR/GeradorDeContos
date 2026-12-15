import type { ComponentProps, ReactNode } from 'react';
import { Dica } from './Dica.tsx';
import estilos from './BotaoIcone.module.css';

interface PropsDoBotaoIcone extends Omit<ComponentProps<'button'>, 'aria-label' | 'children'> {
  /** O nome do botão: vira a dica e o texto lido pelo leitor de tela. */
  rotulo: string;
  icone: ReactNode;
}

/** Botão só com ícone. Sempre tem dica e nome para leitor de tela. */
export function BotaoIcone({
  rotulo,
  icone,
  className,
  type = 'button',
  ...resto
}: PropsDoBotaoIcone) {
  return (
    <Dica texto={rotulo}>
      <button
        {...resto}
        type={type}
        aria-label={rotulo}
        className={[estilos.botao, className ?? ''].join(' ').trim()}
      >
        {icone}
      </button>
    </Dica>
  );
}
