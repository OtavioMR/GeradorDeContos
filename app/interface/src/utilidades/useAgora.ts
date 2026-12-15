import { useEffect, useState } from 'react';

/** A hora de agora, atualizada de tempos em tempos (para "há 2 min" não ficar parado). */
export function useAgora(cadaMs = 10_000): Date {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const temporizador = setInterval(() => setAgora(new Date()), cadaMs);
    return () => clearInterval(temporizador);
  }, [cadaMs]);
  return agora;
}
