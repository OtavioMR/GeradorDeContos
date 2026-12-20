import type { Pendencia } from '@gc/compartilhado';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Continuidade.module.css';

const t = textos.continuidade.pontasSoltas;

type FiltroPontas = 'abertas' | 'resolvidas' | 'todas';

/** Aba Pontas soltas do Painel da história (05_interface.md, 7.5). */
export function PainelPontasSoltas({
  abertas,
  resolvidas,
  aoVerCapitulo,
}: {
  abertas: readonly Pendencia[];
  resolvidas: readonly Pendencia[];
  aoVerCapitulo: (capitulo: number) => void;
}) {
  const [filtro, setFiltro] = useState<FiltroPontas>('abertas');

  if (abertas.length === 0 && resolvidas.length === 0) {
    return (
      <div className={estilos.vazio}>
        <h2>{t.vazioTitulo}</h2>
        <p className={estilos.legenda}>{t.vazioTexto}</p>
      </div>
    );
  }

  const visiveis =
    filtro === 'abertas'
      ? abertas
      : filtro === 'resolvidas'
        ? resolvidas
        : [...abertas, ...resolvidas];

  return (
    <div className={estilos.secaoPainel}>
      <div className={estilos.segmentos} role="group" aria-label={t.filtrosRotulo}>
        <button
          type="button"
          aria-pressed={filtro === 'abertas'}
          className={`${estilos.segmento} ${filtro === 'abertas' ? estilos.segmentoAtivo : ''}`}
          onClick={() => setFiltro('abertas')}
        >
          {t.abertas(abertas.length)}
        </button>
        <button
          type="button"
          aria-pressed={filtro === 'resolvidas'}
          className={`${estilos.segmento} ${filtro === 'resolvidas' ? estilos.segmentoAtivo : ''}`}
          onClick={() => setFiltro('resolvidas')}
        >
          {t.resolvidas(resolvidas.length)}
        </button>
        <button
          type="button"
          aria-pressed={filtro === 'todas'}
          className={`${estilos.segmento} ${filtro === 'todas' ? estilos.segmentoAtivo : ''}`}
          onClick={() => setFiltro('todas')}
        >
          {t.todas(abertas.length + resolvidas.length)}
        </button>
      </div>

      {visiveis.length === 0 ? (
        <p className={estilos.legenda}>{filtro === 'abertas' ? t.semAbertas : t.semResolvidas}</p>
      ) : (
        <ul className={estilos.lista}>
          {visiveis.map((pend) => (
            <li key={pend.id} className={estilos.itemLista}>
              <div className={estilos.itemCorpo}>
                <strong>{pend.descricao}</strong>
                <div className={estilos.selosLinha}>
                  <span
                    className={`${estilos.selo} ${
                      pend.estado === 'aberta' ? estilos.seloAlerta : estilos.seloSucesso
                    }`}
                  >
                    {pend.estado === 'aberta' ? t.estadoAberta : t.estadoResolvida}
                  </span>
                  <span className={estilos.selo}>{t.desdeCapitulo(pend.desde)}</span>
                </div>
              </div>
              <Botao variante="discreto" onClick={() => aoVerCapitulo(pend.desde)}>
                {t.verCapitulo(pend.desde)}
              </Botao>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
