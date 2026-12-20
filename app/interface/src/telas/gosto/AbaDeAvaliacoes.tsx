import type { AvaliacaoDeCapitulo } from '@gc/compartilhado';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { Faixa } from '../../componentes/Faixa.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import { useAvaliacoes, useConfig, useMudarConfig } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './AbaDeAvaliacoes.module.css';

const t = textos.gosto;
type Filtro = 'todas' | AvaliacaoDeCapitulo['nota'];

const dataCurta = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

function Linha({ avaliacao }: { avaliacao: AvaliacaoDeCapitulo }) {
  const gostei = avaliacao.nota === 'gostei';
  const Icone = gostei ? ThumbsUp : ThumbsDown;
  return (
    <li className={estilos.avaliacao} data-nota={avaliacao.nota}>
      {/* Ícone, cor e texto: a nota nunca depende só da cor. */}
      <span className={estilos.nota}>
        <Icone size={17} strokeWidth={1.5} aria-hidden="true" />
        {t.notas[avaliacao.nota]}
      </span>
      <div className={estilos.corpo}>
        <p className={estilos.onde}>
          <strong>{avaliacao.historiaTitulo}</strong>
          {' · '}
          {t.capituloDe(avaliacao.capitulo, avaliacao.tituloDoCapitulo)}
        </p>
        <p className={avaliacao.comentario ? estilos.comentario : estilos.semComentario}>
          {avaliacao.comentario ?? t.semComentario}
        </p>
      </div>
      <time className={estilos.data} dateTime={avaliacao.em}>
        {dataCurta(avaliacao.em)}
      </time>
      <Link
        className={estilos.abrir}
        to={`/historia/${avaliacao.historiaId}/capitulo/${avaliacao.capitulo}`}
        aria-label={t.abrirCapitulo(avaliacao.historiaTitulo, avaliacao.capitulo)}
      >
        {t.abrir}
      </Link>
    </li>
  );
}

/** Avaliações: os capítulos que avaliei, e se os comentários vão nos pedidos (05_interface.md, 6.7). */
export function AbaDeAvaliacoes() {
  const { data: avaliacoes, isError } = useAvaliacoes();
  const { data: config } = useConfig();
  const mudar = useMudarConfig();
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const idDoFiltro = useId();

  if (isError && !avaliacoes) return <Faixa tom="erro" titulo={t.avaliacoesErro} />;
  if (!avaliacoes) return <p aria-busy="true">{t.avaliacoesCarregando}</p>;

  const gostei = avaliacoes.filter((item) => item.nota === 'gostei').length;
  const visiveis = avaliacoes.filter((item) => filtro === 'todas' || item.nota === filtro);

  return (
    <div className={estilos.aba}>
      <p className={estilos.explicacao}>{t.avaliacoesExplicacao}</p>
      {config ? (
        <div className={estilos.opcao}>
          <label className={estilos.alternar}>
            <input
              type="checkbox"
              checked={config.escrita.usarAvaliacoesNosPedidos}
              onChange={(evento) =>
                mudar.mutate({ escrita: { usarAvaliacoesNosPedidos: evento.target.checked } })
              }
            />
            {t.usarNosPedidos}
          </label>
          <p className={estilos.explicacao}>{t.usarNosPedidosExplicacao}</p>
        </div>
      ) : null}
      {avaliacoes.length === 0 ? (
        <Vazio>{t.avaliacoesVazio}</Vazio>
      ) : (
        <>
          <div className={estilos.topo}>
            <p className={estilos.resumo}>
              {t.avaliacoesResumo(avaliacoes.length, gostei, avaliacoes.length - gostei)}
            </p>
            <div className={estilos.filtro}>
              <label htmlFor={idDoFiltro}>{t.filtro}</label>
              <select
                id={idDoFiltro}
                value={filtro}
                onChange={(evento) => setFiltro(evento.target.value as Filtro)}
              >
                <option value="todas">{t.filtrosDeNota.todas}</option>
                <option value="gostei">{t.filtrosDeNota.gostei}</option>
                <option value="nao_gostei">{t.filtrosDeNota.nao_gostei}</option>
              </select>
            </div>
          </div>
          {visiveis.length === 0 ? (
            <p className={estilos.explicacao}>{t.avaliacoesFiltroVazio}</p>
          ) : (
            <ul className={estilos.lista} aria-label={t.avaliacoes}>
              {visiveis.map((avaliacao) => (
                <Linha
                  key={`${avaliacao.historiaId}-${avaliacao.capitulo}`}
                  avaliacao={avaliacao}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
