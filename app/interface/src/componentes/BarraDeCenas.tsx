import { textos } from '../textos/pt-BR.ts';
import estilos from './BarraDeCenas.module.css';

/**
 * O progresso da escrita, um segmento por cena: feita, a de agora (pulsando devagar) e as que
 * faltam. O texto "Cena 3 de 8" diz o mesmo para quem não enxerga a cor.
 */
export function BarraDeCenas({
  total,
  feitas,
  rodando,
}: {
  total: number;
  feitas: number;
  rodando: boolean;
}) {
  return (
    <div
      className={estilos.barra}
      role="img"
      aria-label={textos.leitor.cenasFeitas(Math.min(feitas, total), total)}
    >
      {Array.from({ length: total }, (_, indice) => {
        const estado = indice < feitas ? 'feita' : indice === feitas && rodando ? 'agora' : 'falta';
        return <i key={indice} className={estilos[estado]} />;
      })}
    </div>
  );
}
