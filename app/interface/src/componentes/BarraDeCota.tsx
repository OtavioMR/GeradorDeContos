import { textos } from '../textos/pt-BR.ts';
import { formatarHora, formatarPorcentagem } from '../utilidades/formatar.ts';
import estilos from './BarraDeCota.module.css';

/**
 * Quanto de uma cota já foi USADO (05_interface.md, seção 3). Ocre acima de 80% e vermelha em
 * 100%; a porcentagem sempre aparece escrita, porque cor nunca é a única informação.
 */
export function BarraDeCota({
  rotulo,
  usado,
  renovaEm,
}: {
  rotulo: string;
  /** De 0 a 1. */
  usado: number;
  renovaEm?: string | undefined;
}) {
  const nivel = usado >= 1 ? 'cheia' : usado > 0.8 ? 'alta' : 'normal';
  const porcentagem = formatarPorcentagem(usado);
  const hora = formatarHora(renovaEm);
  return (
    <div className={estilos.cota}>
      <div className={estilos.linha}>
        <span className={estilos.rotulo}>{rotulo}</span>
        <span className={estilos.valor}>
          {porcentagem} {textos.cota.usada}
        </span>
      </div>
      <div
        className={`${estilos.trilho} ${estilos[nivel]}`}
        role="meter"
        aria-label={rotulo}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Math.min(1, usado) * 100)}
        aria-valuetext={`${porcentagem} ${textos.cota.usada}`}
      >
        <div className={estilos.preenchido} style={{ width: porcentagem }} />
      </div>
      {hora ? <span className={estilos.renovacao}>{textos.cota.renovaAs(hora)}</span> : null}
      {nivel === 'cheia' ? <span className={estilos.aviso}>{textos.cota.acabou}</span> : null}
      {nivel === 'alta' ? <span className={estilos.aviso}>{textos.cota.quaseAcabando}</span> : null}
    </div>
  );
}
