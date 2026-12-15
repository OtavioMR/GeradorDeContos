import { Loader2 } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { textos } from '../textos/pt-BR.ts';
import { Botao } from './Botao.tsx';
import estilos from './Sugestoes.module.css';

export interface ItemDeSugestao {
  id: string;
  titulo: string;
  /** A frase de motivo, ou as duas frases e o gancho de uma ideia. */
  detalhe?: ReactNode;
}

/**
 * Painel com as sugestões da IA (3 opções, 3 ideias ou 5 títulos). Cada uma tem **Usar esta**, e
 * **Outras** pede um novo lote (05_interface.md, seção 5).
 */
export function Sugestoes({
  rotulo = textos.campo.sugestoes,
  itens,
  rotuloDoUsar = textos.campo.usarEsta,
  rotuloDoutras,
  ocupado = false,
  aoUsar,
  aoPedirOutras,
  aoFechar,
}: {
  rotulo?: string;
  itens: readonly ItemDeSugestao[];
  rotuloDoUsar?: string;
  rotuloDoutras?: string;
  ocupado?: boolean;
  aoUsar: (item: ItemDeSugestao) => void;
  aoPedirOutras?: () => void;
  aoFechar: () => void;
}) {
  const idDoTitulo = useId();
  return (
    <section className={estilos.painel} aria-labelledby={idDoTitulo}>
      <h4 id={idDoTitulo} className={estilos.titulo}>
        {rotulo}
      </h4>
      {itens.length === 0 ? (
        <p className={estilos.vazio}>{textos.campo.semSugestoes}</p>
      ) : (
        <ul className={estilos.lista} aria-busy={ocupado || undefined}>
          {itens.map((item) => (
            <li key={item.id} className={estilos.item}>
              <div className={estilos.texto}>
                <strong>{item.titulo}</strong>
                {item.detalhe ? <div className={estilos.detalhe}>{item.detalhe}</div> : null}
              </div>
              <Botao disabled={ocupado} onClick={() => aoUsar(item)}>
                {rotuloDoUsar}
                <span className="soParaLeitorDeTela">{textos.geral.doisPontos(item.titulo)}</span>
              </Botao>
            </li>
          ))}
        </ul>
      )}
      <div className={estilos.rodape}>
        {aoPedirOutras ? (
          <Botao
            variante="discreto"
            ocupado={ocupado}
            icone={
              ocupado ? <Loader2 size={16} className={estilos.giro} aria-hidden="true" /> : null
            }
            onClick={aoPedirOutras}
          >
            {ocupado ? textos.campo.pensando : (rotuloDoutras ?? textos.campo.outras(3))}
          </Botao>
        ) : null}
        <Botao variante="discreto" onClick={aoFechar}>
          {textos.campo.fechar}
        </Botao>
      </div>
    </section>
  );
}
