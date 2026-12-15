import * as Tooltip from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';
import estilos from './Dica.module.css';

/** Dica que aparece com o mouse ou com o foco do teclado. Feita com Radix (teclado e leitor de tela). */
export function Dica({ texto, children }: { texto: string; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className={estilos.dica} side="right" sideOffset={8}>
          {texto}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export const ProvedorDeDicas = Tooltip.Provider;
