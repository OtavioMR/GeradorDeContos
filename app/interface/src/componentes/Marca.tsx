import { textos } from '../textos/pt-BR.ts';
import estilos from './Marca.module.css';

/** A marca: uma chama de lamparina sobre um castiçal, e o nome do app. */
/** `compacta`: só a chama (menu recolhido). O nome continua disponível para o leitor de tela. */
export function Marca({ compacta = false }: { compacta?: boolean }) {
  const [primeira, segunda] = textos.app.linhasDoNome;
  return (
    <div className={estilos.marca}>
      <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true" focusable="false">
        <path d="M13 2c3 4 5 6.5 5 9.5a5 5 0 0 1-10 0C8 8.5 10 6 13 2z" fill="var(--dourado)" />
        <path d="M13 8c1.3 2 2 3.2 2 4.4a2 2 0 0 1-4 0c0-1.2.7-2.4 2-4.4z" fill="var(--bordo)" />
        <rect x="9" y="18" width="8" height="10" rx="1" fill="var(--tinta-suave)" />
      </svg>
      <span className={compacta ? 'soParaLeitorDeTela' : estilos.nome}>
        {primeira}
        {compacta ? ' ' : <br />}
        {segunda}
      </span>
    </div>
  );
}
