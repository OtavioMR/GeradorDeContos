import { useSyncExternalStore } from 'react';

/** Acompanha uma media query do CSS (`(max-width: 899px)`, `(prefers-color-scheme: dark)`...). */
export function useConsultaDeMidia(consulta: string): boolean {
  return useSyncExternalStore(
    (aoMudar) => {
      if (typeof window.matchMedia !== 'function') return () => undefined;
      const lista = window.matchMedia(consulta);
      lista.addEventListener('change', aoMudar);
      return () => lista.removeEventListener('change', aoMudar);
    },
    () => (typeof window.matchMedia === 'function' ? window.matchMedia(consulta).matches : false),
    () => false,
  );
}
