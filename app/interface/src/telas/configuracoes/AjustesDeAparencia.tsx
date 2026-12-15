import type { Config, Tema } from '@gc/compartilhado';
import { useId, useState, type CSSProperties } from 'react';
import { useConfig, useMudarConfig } from '../../dados/consultas.ts';
import { useTema } from '../../tema/ProvedorDeTema.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './AjustesDeAparencia.module.css';

const t = textos.aparencia;
const TEMAS: Tema[] = ['escuro', 'claro', 'sistema'];
const LARGURAS = ['estreita', 'normal', 'larga'] as const;
const FONTES = ['serifada', 'sem-serifa'] as const;
/** Largura da coluna de leitura, em caracteres (05_interface.md, seção 2.2). */
const CARACTERES_POR_LARGURA = { estreita: 58, normal: 66, larga: 78 } as const;

function Previa({ aparencia }: { aparencia: Config['aparencia'] }) {
  const estilo: CSSProperties = {
    fontSize: `${aparencia.tamanhoDaLetra}px`,
    maxWidth: `${CARACTERES_POR_LARGURA[aparencia.larguraDaLeitura]}ch`,
    fontFamily: aparencia.fonteDeLeitura === 'serifada' ? 'var(--f-leitura)' : 'var(--f-ui)',
  };
  return (
    <section className={estilos.previa} aria-label={t.previa} lang="pt-BR">
      <div className={estilos.texto} style={estilo}>
        {t.textoDaPrevia.map((paragrafo) => (
          <p key={paragrafo}>{paragrafo}</p>
        ))}
      </div>
    </section>
  );
}

/**
 * Tema, tamanho da letra e (se `completo`) largura e fonte, com uma prévia de leitura. Tudo salva na
 * hora (05_interface.md, seção 6.9). Usado nas boas-vindas e em Configurações › Aparência.
 */
export function AjustesDeAparencia({ completo = true }: { completo?: boolean }) {
  const { data: config } = useConfig();
  const mudar = useMudarConfig();
  const { escolha, definir } = useTema();
  const idDoTamanho = useId();
  const idDaLargura = useId();
  const idDaFonte = useId();
  // O controle acompanha o dedo; o servidor recebe cada valor assim que ele muda.
  const [tamanhoEmEdicao, setTamanhoEmEdicao] = useState<number | undefined>(undefined);

  if (!config) return null;
  const aparencia = {
    ...config.aparencia,
    tamanhoDaLetra: tamanhoEmEdicao ?? config.aparencia.tamanhoDaLetra,
  };

  return (
    <div className={estilos.ajustes}>
      <fieldset className={estilos.grupo}>
        <legend className={estilos.legenda}>{t.tema}</legend>
        <div className={estilos.opcoes}>
          {TEMAS.map((tema) => (
            <label key={tema} className={estilos.opcao}>
              <input
                type="radio"
                name="tema"
                value={tema}
                checked={escolha === tema}
                onChange={() => definir(tema)}
              />
              <span>{t.temaOpcoes[tema]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={estilos.campo}>
        <label htmlFor={idDoTamanho}>{t.tamanhoComValor(aparencia.tamanhoDaLetra)}</label>
        <input
          id={idDoTamanho}
          type="range"
          min={16}
          max={24}
          step={1}
          value={aparencia.tamanhoDaLetra}
          aria-valuetext={t.tamanhoEmPx(aparencia.tamanhoDaLetra)}
          onChange={(evento) => {
            const tamanho = Number(evento.target.value);
            setTamanhoEmEdicao(tamanho);
            mudar.mutate(
              { aparencia: { tamanhoDaLetra: tamanho } },
              { onSettled: () => setTamanhoEmEdicao(undefined) },
            );
          }}
        />
      </div>

      {completo ? (
        <div className={estilos.linha}>
          <div className={estilos.campo}>
            <label htmlFor={idDaLargura}>{t.largura}</label>
            <select
              id={idDaLargura}
              value={aparencia.larguraDaLeitura}
              onChange={(evento) =>
                mudar.mutate({
                  aparencia: { larguraDaLeitura: evento.target.value as (typeof LARGURAS)[number] },
                })
              }
            >
              {LARGURAS.map((largura) => (
                <option key={largura} value={largura}>
                  {t.larguras[largura]}
                </option>
              ))}
            </select>
          </div>
          <div className={estilos.campo}>
            <label htmlFor={idDaFonte}>{t.fonte}</label>
            <select
              id={idDaFonte}
              value={aparencia.fonteDeLeitura}
              onChange={(evento) =>
                mudar.mutate({
                  aparencia: { fonteDeLeitura: evento.target.value as (typeof FONTES)[number] },
                })
              }
            >
              {FONTES.map((fonte) => (
                <option key={fonte} value={fonte}>
                  {t.fontes[fonte]}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}

      <Previa aparencia={aparencia} />
    </div>
  );
}
