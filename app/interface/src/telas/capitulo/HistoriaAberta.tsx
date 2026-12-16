import { Navigate, useParams } from 'react-router';
import { useHistoria } from '../../dados/historias.ts';

/** `/historia/:id` leva ao capítulo onde parei (a visão geral da história chega com o marco 1.7). */
export function HistoriaAberta() {
  const { id } = useParams();
  const historia = useHistoria(id);
  if (!historia.data) return null;
  return (
    <Navigate
      to={`/historia/${historia.data.id}/capitulo/${historia.data.ultimaLeitura?.capitulo ?? 1}`}
      replace
    />
  );
}
