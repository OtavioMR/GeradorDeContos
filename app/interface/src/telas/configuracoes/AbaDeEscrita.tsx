import { TAMANHOS, descreverPalavras, type Tamanho, type TamanhoPadrao } from '@gc/compartilhado';
import { useId } from 'react';
import { useConfig, useMudarConfig } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './AjustesDeAparencia.module.css';

const t = textos.escrita;
const TAMANHOS_PADRAO = Object.keys(TAMANHOS) as TamanhoPadrao[];
const PALAVRAS_INICIAIS = 4000;

/** Configurações › Escrita: o tamanho com que os contos novos começam. Salva na hora. */
export function AbaDeEscrita() {
  const { data: config } = useConfig();
  const mudar = useMudarConfig();
  const grupo = useId();
  if (!config) return null;

  const atual = config.escrita.tamanhoPadrao;
  const escolher = (tamanhoPadrao: Tamanho) => mudar.mutate({ escrita: { tamanhoPadrao } });
  const personalizado = atual.tipo === 'personalizado';

  return (
    <div className={estilos.ajustes}>
      <fieldset className={estilos.grupo}>
        <legend className={estilos.legenda}>{t.tamanhoPadrao}</legend>
        <p>{t.tamanhoExplicacao}</p>
        <div className={estilos.opcoes}>
          {TAMANHOS_PADRAO.map((tipo) => (
            <label key={tipo} className={estilos.opcao}>
              <input
                type="radio"
                name={grupo}
                checked={atual.tipo === tipo}
                onChange={() => escolher({ tipo })}
              />
              {`${TAMANHOS[tipo].rotulo} (${descreverPalavras({ tipo })})`}
            </label>
          ))}
          <label className={estilos.opcao}>
            <input
              type="radio"
              name={grupo}
              checked={personalizado}
              onChange={() => escolher({ tipo: 'personalizado', palavras: PALAVRAS_INICIAIS })}
            />
            {t.personalizado}
            <input
              type="number"
              min={500}
              step={100}
              aria-label={t.palavrasRotulo}
              disabled={!personalizado}
              value={personalizado ? (atual.palavras ?? '') : ''}
              onChange={(evento) => {
                const palavras = Number(evento.target.value);
                if (Number.isInteger(palavras) && palavras > 0) {
                  escolher({ tipo: 'personalizado', palavras });
                }
              }}
            />
            {t.palavras}
          </label>
        </div>
      </fieldset>

      <fieldset className={estilos.grupo}>
        <legend className={estilos.legenda}>{t.revisaoAutomatica}</legend>
        <p>{t.revisaoAutomaticaExplicacao}</p>
        <label className={estilos.opcao}>
          <input
            type="checkbox"
            checked={config.escrita.revisaoAutomatica}
            onChange={(evento) =>
              mudar.mutate({ escrita: { revisaoAutomatica: evento.target.checked } })
            }
          />
          {t.revisaoAutomaticaAtiva}
        </label>
      </fieldset>

      <fieldset className={estilos.grupo}>
        <legend className={estilos.legenda}>{t.avaliacoesNosPedidos}</legend>
        <p>{t.avaliacoesNosPedidosExplicacao}</p>
        <label className={estilos.opcao}>
          <input
            type="checkbox"
            checked={config.escrita.usarAvaliacoesNosPedidos}
            onChange={(evento) =>
              mudar.mutate({ escrita: { usarAvaliacoesNosPedidos: evento.target.checked } })
            }
          />
          {t.avaliacoesNosPedidosAtiva}
        </label>
      </fieldset>
    </div>
  );
}
