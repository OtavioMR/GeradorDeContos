import { MODELOS, type IdDoModelo } from '@gc/compartilhado';
import { useId } from 'react';
import estilos from './SeletorDeIA.module.css';

const GRUPOS = [
  { provedor: 'claude', nome: 'Claude (plano Pro)' },
  { provedor: 'agy', nome: 'Antigravity' },
  { provedor: 'falso', nome: 'IA de teste' },
] as const;

/**
 * A escolha da IA para uma ação: as IAs que estão disponíveis, agrupadas por programa, com uma
 * linha sobre a escolhida (05_interface.md, seção 5). É um seletor do navegador: teclado e leitor
 * de tela já funcionam.
 */
export function SeletorDeIA({
  rotulo,
  valor,
  disponiveis,
  aoMudar,
}: {
  rotulo: string;
  valor: IdDoModelo;
  disponiveis: readonly IdDoModelo[];
  aoMudar: (id: IdDoModelo) => void;
}) {
  const id = useId();
  const escolhido = MODELOS.find((modelo) => modelo.id === valor);
  return (
    <div className={estilos.seletor}>
      <label htmlFor={id} className={estilos.rotulo}>
        {rotulo}
      </label>
      <select
        id={id}
        className={estilos.caixa}
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
      >
        {GRUPOS.map((grupo) => {
          const modelos = MODELOS.filter(
            (modelo) => modelo.provedor === grupo.provedor && disponiveis.includes(modelo.id),
          );
          if (modelos.length === 0) return null;
          return (
            <optgroup key={grupo.provedor} label={grupo.nome}>
              {modelos.map((modelo) => (
                <option key={modelo.id} value={modelo.id}>
                  {modelo.nome}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
      {escolhido ? <p className={estilos.indicacao}>{escolhido.indicacao}</p> : null}
    </div>
  );
}
