import { TAMANHOS, descreverPalavras, type Historia } from '@gc/compartilhado';
import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { BotaoIcone } from '../../componentes/BotaoIcone.tsx';
import { useCapitulos } from '../../dados/capitulos.ts';
import { useMapa } from '../../dados/mapa.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Capitulo.module.css';

const t = textos.capitulo.indice;

/** Gaveta lateral com todos os capítulos da série (05_interface.md, seção 6.5). */
export function IndiceDeCapitulos({
  historia,
  atual,
  aoFechar,
}: {
  historia: Historia;
  atual: number;
  aoFechar: () => void;
}) {
  const navegar = useNavigate();
  const capitulos = useCapitulos(historia.id);
  const mapa = useMapa(historia.tipo === 'serie' ? historia.id : undefined);
  const painelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    painelRef.current?.focus();
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        aoFechar();
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [aoFechar]);

  const total =
    historia.tipo === 'serie' && historia.serie
      ? Math.max(
          historia.serie.capitulosPlanejados,
          mapa.data?.mapa?.capitulos.length ?? 0,
          capitulos.data?.reduce((max, item) => Math.max(max, item.numero), 0) ?? 0,
        )
      : 1;
  const infoPorNumero = new Map((capitulos.data ?? []).map((item) => [item.numero, item]));
  const mapaPorNumero = new Map(
    (mapa.data?.mapa?.capitulos ?? []).map((item) => [item.numero, item]),
  );
  const excecoes = historia.serie?.tamanhoPorCapitulo ?? {};

  return (
    <div
      className={estilos.gavetaFundo}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) aoFechar();
      }}
      role="presentation"
    >
      <div
        ref={painelRef}
        className={estilos.gavetaPainel}
        role="dialog"
        aria-modal="true"
        aria-label={t.titulo}
        tabIndex={-1}
      >
        <div className={estilos.gavetaTopo}>
          <h2 className={estilos.gavetaTitulo}>{t.titulo}</h2>
          <BotaoIcone
            rotulo={t.fechar}
            icone={<X size={18} strokeWidth={1.5} aria-hidden="true" />}
            onClick={aoFechar}
          />
        </div>

        <ol className={estilos.indiceLista}>
          {Array.from({ length: total }, (_, idx) => {
            const numero = idx + 1;
            const info = infoPorNumero.get(numero);
            const planejado = mapaPorNumero.get(numero);
            const titulo =
              info?.titulo || planejado?.tituloProvisorio || textos.leitor.capitulo(numero);
            const situacao =
              info?.situacao === 'pronto' || info?.situacao === 'revisado'
                ? t.pronto
                : info?.situacao === 'incompleto'
                  ? t.incompleto
                  : planejado
                    ? t.planejado
                    : t.naoEscrito;
            const excecao = excecoes[String(numero)];
            const rotuloExcecao = excecao
              ? excecao.tipo === 'personalizado'
                ? descreverPalavras(excecao)
                : TAMANHOS[excecao.tipo].rotulo
              : undefined;
            const ativo = numero === atual;

            return (
              <li key={numero}>
                <button
                  type="button"
                  className={estilos.indiceItem}
                  aria-current={ativo ? 'page' : undefined}
                  onClick={() => {
                    aoFechar();
                    void navegar(`/historia/${historia.id}/capitulo/${numero}`);
                  }}
                >
                  <span className={estilos.indiceNumero}>{numero}</span>
                  <span className={estilos.indiceCorpo}>
                    <span className={estilos.indiceNome}>{titulo}</span>
                    <span className={estilos.indiceMeta}>
                      {info && info.palavras > 0
                        ? `${situacao} · ${textos.biblioteca.palavras(info.palavras)}`
                        : situacao}
                      {rotuloExcecao ? ` · ${rotuloExcecao}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className={estilos.gavetaRodape}>
          {historia.tipo === 'serie' ? (
            <>
              <Link to={`/historia/${historia.id}/mapa`} onClick={aoFechar}>
                {t.abrirMapa}
              </Link>
              <Link to={`/historia/${historia.id}/continuidade`} onClick={aoFechar}>
                {t.abrirPainel}
              </Link>
            </>
          ) : null}
          <Link to={`/historia/${historia.id}`} onClick={aoFechar}>
            {t.visaoGeral}
          </Link>
        </div>
      </div>
    </div>
  );
}
