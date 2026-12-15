import { Check } from 'lucide-react';
import { textos } from '../textos/pt-BR.ts';
import estilos from './PassoAPasso.module.css';

export interface PassoDoFluxo<Id extends string> {
  id: Id;
  rotulo: string;
}

/**
 * As etapas numeradas de um fluxo: feita, atual e a fazer. As já feitas são clicáveis
 * (05_interface.md, seção 5). O estado nunca é só cor: tem número, marca de "feito" e texto.
 */
export function PassoAPasso<Id extends string>({
  rotulo,
  passos,
  atual,
  aoIr,
}: {
  rotulo: string;
  passos: readonly PassoDoFluxo<Id>[];
  atual: Id;
  aoIr: (id: Id) => void;
}) {
  const indiceAtual = passos.findIndex((passo) => passo.id === atual);
  return (
    <nav aria-label={rotulo}>
      <ol className={estilos.passos}>
        {passos.map((passo, indice) => {
          const feito = indice < indiceAtual;
          const ehAtual = indice === indiceAtual;
          const conteudo = (
            <>
              <span className={estilos.numero} aria-hidden="true">
                {feito ? <Check size={14} strokeWidth={2} /> : indice + 1}
              </span>
              <span>{passo.rotulo}</span>
              {ehAtual ? (
                <span className="soParaLeitorDeTela">
                  {textos.geral.entreParenteses(textos.novoConto.passoAtual)}
                </span>
              ) : null}
              {feito ? (
                <span className="soParaLeitorDeTela">
                  {textos.geral.entreParenteses(textos.novoConto.passoFeito)}
                </span>
              ) : null}
            </>
          );
          return (
            <li
              key={passo.id}
              className={estilos.passo}
              data-estado={feito ? 'feito' : ehAtual ? 'atual' : 'a-fazer'}
            >
              {feito ? (
                <button type="button" className={estilos.botao} onClick={() => aoIr(passo.id)}>
                  {conteudo}
                </button>
              ) : (
                <span className={estilos.botao} aria-current={ehAtual ? 'step' : undefined}>
                  {conteudo}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
