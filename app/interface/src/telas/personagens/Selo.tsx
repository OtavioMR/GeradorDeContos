import type { CorDeCapa } from '@gc/compartilhado';
import estilos from './Personagens.module.css';

/**
 * O selo com as iniciais, no lugar da foto. Leva a cor da primeira história em que o
 * personagem aparece; sem história, uma cor neutra. É só enfeite: o nome vem escrito ao lado.
 */
export function Selo({
  iniciais,
  cor,
  pequeno = false,
}: {
  iniciais: string;
  cor?: CorDeCapa | undefined;
  pequeno?: boolean;
}) {
  return (
    <span
      className={`${estilos.selo} ${pequeno ? estilos.seloPequeno : ''} ${cor ? '' : estilos.seloNeutro}`}
      style={cor ? { background: `var(--capa-${cor})` } : undefined}
      aria-hidden="true"
    >
      {iniciais}
    </span>
  );
}
