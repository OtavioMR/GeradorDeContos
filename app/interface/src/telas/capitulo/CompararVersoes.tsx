import { modeloPorId, type VersaoInfo } from '@gc/compartilhado';
import { useEffect, useMemo, useRef } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { blocosDoTexto } from '../../componentes/Leitor.tsx';
import { useVersao } from '../../dados/capitulos.ts';
import { textos } from '../../textos/pt-BR.ts';
import {
  compararParagrafos,
  type LinhaDaComparacao,
  type Pedaco,
} from '../../utilidades/compararTextos.ts';
import { formatarDia } from '../../utilidades/formatar.ts';
import estilos from './CompararVersoes.module.css';

const t = textos.versoes.comparacao;
const tv = textos.versoes;

type Lado = 'antes' | 'depois';

/** O resumo em uma linha, sem contar as mudanças de cena. */
function resumir(linhas: LinhaDaComparacao[]): string {
  const paragrafos = linhas.filter((l) => (l.antes ?? l.depois)?.[0]?.texto !== '* * *');
  const quantos = (tipo: LinhaDaComparacao['tipo']) =>
    paragrafos.filter((l) => l.tipo === tipo).length;
  const partes = [
    [quantos('mudou'), t.mudaram],
    [quantos('entrou'), t.entraram],
    [quantos('saiu'), t.sairam],
  ] as const;
  const frases = partes.filter(([n]) => n > 0).map(([n, frase]) => frase(n));
  return frases.length > 0 ? frases.join(' · ') : t.iguais;
}

function Paragrafo({ pedacos, lado }: { pedacos: Pedaco[]; lado: Lado }) {
  if (pedacos[0]?.texto === '* * *') {
    const marca = pedacos[0].mudou ? lado : undefined;
    return (
      <p className={estilos.mudancaDeCena} data-marca={marca}>
        {marca ? (
          <span className="soParaLeitorDeTela">
            {lado === 'antes' ? t.removido : t.acrescentado}
          </span>
        ) : null}
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M7 1l6 6-6 6-6-6z" fill="none" stroke="currentColor" />
        </svg>
        <span className="soParaLeitorDeTela">{textos.leitor.mudancaDeCena}</span>
      </p>
    );
  }
  const Marca = lado === 'antes' ? 'del' : 'ins';
  return (
    <p className={estilos.paragrafo}>
      {pedacos.map((pedaco, indice) => {
        const conteudo = pedaco.italico ? <em>{pedaco.texto}</em> : pedaco.texto;
        return (
          <span key={indice}>
            {indice > 0 ? ' ' : null}
            {pedaco.mudou ? (
              <Marca className={estilos.marca}>
                <span className="soParaLeitorDeTela">
                  {lado === 'antes' ? t.removido : t.acrescentado}
                </span>
                {conteudo}
              </Marca>
            ) : (
              conteudo
            )}
          </span>
        );
      })}
    </p>
  );
}

function Cabecalho({
  lado,
  versoes,
  numero,
  versaoAtual,
  titulo,
  ocupado,
  aoEscolher,
  aoUsar,
}: {
  lado: Lado;
  versoes: VersaoInfo[];
  numero: number;
  versaoAtual: number | undefined;
  titulo: string | undefined;
  ocupado: boolean;
  aoEscolher: (numero: number) => void;
  aoUsar: (numero: number) => void;
}) {
  const info = versoes.find((v) => v.numero === numero);
  const modelo = info?.ia ? (modeloPorId(info.ia.modelo)?.nome ?? info.ia.modelo) : undefined;
  return (
    <div className={estilos.cabecalho}>
      <label className={estilos.seletor}>
        <span>{lado === 'antes' ? t.aEsquerda : t.aDireita}</span>
        <select value={numero} onChange={(evento) => aoEscolher(Number(evento.target.value))}>
          {versoes.map((versao) => (
            <option key={versao.numero} value={versao.numero}>
              {tv.versao(versao.numero)}
              {versao.numero === versaoAtual ? ` (${tv.atual})` : ''}
            </option>
          ))}
        </select>
      </label>
      {info ? (
        <p className={estilos.legenda}>
          {[formatarDia(info.criadaEm), tv.motivos[info.motivo], modelo, tv.palavras(info.palavras)]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : null}
      {info?.instrucao ? <p className={estilos.legenda}>{`“${info.instrucao}”`}</p> : null}
      {titulo ? <p className={estilos.titulo}>{titulo}</p> : null}
      {numero === versaoAtual ? (
        <p className={estilos.atual}>{t.estaEAAtual}</p>
      ) : (
        <Botao ocupado={ocupado} onClick={() => aoUsar(numero)}>
          {t.usar(numero)}
        </Botao>
      )}
    </div>
  );
}

/** Duas versões lado a lado, parágrafo por parágrafo (05_interface.md, seção 6.6). */
export default function CompararVersoes({
  historiaId,
  numero,
  versoes,
  versaoAtual,
  de,
  para,
  ocupado,
  aoEscolher,
  aoUsar,
  aoFechar,
}: {
  historiaId: string;
  numero: number;
  versoes: VersaoInfo[];
  versaoAtual: number | undefined;
  de: number;
  para: number;
  ocupado: boolean;
  aoEscolher: (de: number, para: number) => void;
  aoUsar: (versao: number) => void;
  aoFechar: () => void;
}) {
  const antes = useVersao(historiaId, numero, de);
  const depois = useVersao(historiaId, numero, para);
  const linhas = useMemo(
    () =>
      antes.data && depois.data
        ? compararParagrafos(blocosDoTexto(antes.data.texto), blocosDoTexto(depois.data.texto))
        : undefined,
    [antes.data, depois.data],
  );
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  const titulosDiferentes = antes.data?.titulo !== depois.data?.titulo;

  return (
    <section aria-labelledby="titulo-da-comparacao">
      <div className={estilos.topo}>
        <h2 id="titulo-da-comparacao" className={estilos.subtitulo} tabIndex={-1} ref={titulo}>
          {t.titulo}
        </h2>
        <Botao variante="discreto" onClick={aoFechar}>
          {t.fechar}
        </Botao>
      </div>
      {antes.isError || depois.isError ? <Faixa tom="erro" titulo={tv.erro} /> : null}
      <div className={estilos.colunas}>
        <Cabecalho
          lado="antes"
          versoes={versoes}
          numero={de}
          versaoAtual={versaoAtual}
          titulo={titulosDiferentes ? antes.data?.titulo : undefined}
          ocupado={ocupado}
          aoEscolher={(escolhida) => aoEscolher(escolhida, para)}
          aoUsar={aoUsar}
        />
        <Cabecalho
          lado="depois"
          versoes={versoes}
          numero={para}
          versaoAtual={versaoAtual}
          titulo={titulosDiferentes ? depois.data?.titulo : undefined}
          ocupado={ocupado}
          aoEscolher={(escolhida) => aoEscolher(de, escolhida)}
          aoUsar={aoUsar}
        />
      </div>
      <p className={estilos.resumo} role="status">
        {linhas ? resumir(linhas) : t.comparando}
      </p>
      <ol className={estilos.linhas}>
        {linhas?.map((linha, indice) => (
          <li key={indice} className={estilos.linha} data-tipo={linha.tipo}>
            {(['antes', 'depois'] as const).map((lado) => {
              const pedacos = linha[lado];
              const versao = lado === 'antes' ? de : para;
              return (
                <div
                  key={lado}
                  className={estilos.celula}
                  data-lado={lado}
                  data-vazia={pedacos ? undefined : 'true'}
                >
                  {pedacos ? (
                    <>
                      <span className={estilos.rotulo}>{tv.versao(versao)}</span>
                      <Paragrafo pedacos={pedacos} lado={lado} />
                    </>
                  ) : null}
                </div>
              );
            })}
          </li>
        ))}
      </ol>
    </section>
  );
}
