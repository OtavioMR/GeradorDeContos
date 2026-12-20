import type { PontoNoHistoricoDaRelacao, RelacaoCalculada } from '@gc/compartilhado';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Continuidade.module.css';

const t = textos.continuidade.relacoes;

export type ChaveEstadoRelacao = keyof typeof t.estados;

export function descreverEstadoRelacao(relacao: {
  proximidade: number;
  confianca: number;
  tensao: number;
}): ChaveEstadoRelacao {
  if (relacao.proximidade >= 4 && relacao.tensao >= 4) return 'proximosTensos';
  if (relacao.proximidade >= 4 && relacao.confianca >= 4 && relacao.tensao <= 2) {
    return 'proximosConfiantes';
  }
  if (relacao.tensao >= 4) return 'tensos';
  if (relacao.proximidade <= 2 && relacao.confianca <= 2) return 'afastados';
  if (relacao.proximidade >= 4) return 'proximos';
  return 'emEquilibrio';
}

const LARGURA = 420;
const ALTURA = 188;
const MARGEM = { esquerda: 28, direita: 18, topo: 16, fundo: 30 };
const MIOLO_L = LARGURA - MARGEM.esquerda - MARGEM.direita;
const MIOLO_A = ALTURA - MARGEM.topo - MARGEM.fundo;
const ESCALAS = [1, 2, 3, 4, 5] as const;

function calcularRotulosVisiveis(pontos: readonly PontoNoHistoricoDaRelacao[]): Set<number> {
  const visiveis = new Set<number>();
  if (pontos.length <= 7) {
    for (const p of pontos) visiveis.add(p.capitulo);
    return visiveis;
  }
  const passo = Math.ceil(pontos.length / 6);
  pontos.forEach((p, idx) => {
    if (idx === 0 || idx === pontos.length - 1 || idx % passo === 0) {
      visiveis.add(p.capitulo);
    }
  });
  return visiveis;
}

/** Cartão de evolução de um par de personagens ao longo dos capítulos (05_interface.md, 7.5). */
export function GraficoDeRelacao({ relacao }: { relacao: RelacaoCalculada }) {
  const pontos = [...relacao.historico].sort((a, b) => a.capitulo - b.capitulo);
  const ultimoPonto = pontos.at(-1);
  const [capituloAtivo, setCapituloAtivo] = useState<number | undefined>(ultimoPonto?.capitulo);
  const [mostrarTabela, setMostrarTabela] = useState(false);

  const pontoSelecionado =
    pontos.find((p) => p.capitulo === capituloAtivo) ?? ultimoPonto ?? undefined;

  const minCap = pontos[0]?.capitulo ?? 1;
  const maxCap = pontos.at(-1)?.capitulo ?? minCap;

  const xPara = (capitulo: number): number => {
    if (pontos.length <= 1 || maxCap === minCap) return MARGEM.esquerda + MIOLO_L / 2;
    return MARGEM.esquerda + ((capitulo - minCap) / (maxCap - minCap)) * MIOLO_L;
  };

  const yPara = (valor: number): number => MARGEM.topo + ((5 - valor) / 4) * MIOLO_A;

  const caminhoDe = (pegarValor: (p: PontoNoHistoricoDaRelacao) => number): string =>
    pontos
      .map((p) => `${xPara(p.capitulo).toFixed(1)},${yPara(pegarValor(p)).toFixed(1)}`)
      .join(' ');

  const estado = descreverEstadoRelacao(relacao);
  const rotulosVisiveis = calcularRotulosVisiveis(pontos);
  const tituloPar = textos.continuidade.relacoes.estados[estado];
  const nomePar = `${relacao.entre[0]} e ${relacao.entre[1]}`;

  return (
    <article className={estilos.cartaoRelacao}>
      <header className={estilos.cabecalhoRelacao}>
        <div className={estilos.tituloParBloco}>
          <h3 className={estilos.tituloPar}>{nomePar}</h3>
          <span className={estilos.legenda}>{t.atualizadoNoCapitulo(relacao.ultimoCapitulo)}</span>
        </div>
        <span
          className={`${estilos.estadoRelacao} ${
            estado === 'tensos' || estado === 'proximosTensos'
              ? estilos.estadoAlerta
              : estado === 'proximosConfiantes' || estado === 'proximos'
                ? estilos.estadoPositivo
                : estilos.estadoNeutro
          }`}
        >
          {tituloPar}
        </span>
      </header>

      {relacao.nota.trim() ? <p className={estilos.notaRelacao}>{relacao.nota}</p> : null}

      <div
        className={estilos.legendaSeries}
        aria-label={t.evolucaoAria(relacao.entre[0], relacao.entre[1], pontos.length)}
      >
        <span className={estilos.itemSerie}>
          <svg className={estilos.amostraSerie} viewBox="0 0 24 12" aria-hidden="true">
            <line x1="1" y1="6" x2="23" y2="6" className={estilos.linhaProximidade} />
            <circle cx="12" cy="6" r="3.5" className={estilos.pontoProximidade} />
          </svg>
          <span>{t.proximidade}</span>
          <strong className={estilos.valorTabular}>{`${relacao.proximidade}/5`}</strong>
        </span>

        <span className={estilos.itemSerie}>
          <svg className={estilos.amostraSerie} viewBox="0 0 24 12" aria-hidden="true">
            <line x1="1" y1="6" x2="23" y2="6" className={estilos.linhaConfianca} />
            <polygon points="12,2 16,6 12,10 8,6" className={estilos.pontoConfianca} />
          </svg>
          <span>{t.confianca}</span>
          <strong className={estilos.valorTabular}>{`${relacao.confianca}/5`}</strong>
        </span>

        <span className={estilos.itemSerie}>
          <svg className={estilos.amostraSerie} viewBox="0 0 24 12" aria-hidden="true">
            <line x1="1" y1="6" x2="23" y2="6" className={estilos.linhaTensao} />
            <polygon points="12,2 16,10 8,10" className={estilos.pontoTensao} />
          </svg>
          <span>{t.tensao}</span>
          <strong className={estilos.valorTabular}>{`${relacao.tensao}/5`}</strong>
        </span>
      </div>

      <div className={estilos.graficoCaixa}>
        <svg
          className={estilos.graficoSvg}
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          role="img"
          aria-label={t.evolucaoAria(relacao.entre[0], relacao.entre[1], pontos.length)}
        >
          {ESCALAS.map((valor) => {
            const y = yPara(valor);
            return (
              <g key={valor}>
                <line
                  x1={MARGEM.esquerda}
                  y1={y}
                  x2={LARGURA - MARGEM.direita}
                  y2={y}
                  className={estilos.gradeLinha}
                />
                <text x={MARGEM.esquerda - 8} y={y} className={estilos.eixoTextoY}>
                  {valor}
                </text>
              </g>
            );
          })}

          {pontoSelecionado ? (
            <line
              x1={xPara(pontoSelecionado.capitulo)}
              y1={MARGEM.topo}
              x2={xPara(pontoSelecionado.capitulo)}
              y2={ALTURA - MARGEM.fundo}
              className={estilos.guiaAtiva}
            />
          ) : null}

          {pontos.length > 1 ? (
            <>
              <polyline
                fill="none"
                points={caminhoDe((p) => p.proximidade)}
                className={estilos.linhaProximidade}
              />
              <polyline
                fill="none"
                points={caminhoDe((p) => p.confianca)}
                className={estilos.linhaConfianca}
              />
              <polyline
                fill="none"
                points={caminhoDe((p) => p.tensao)}
                className={estilos.linhaTensao}
              />
            </>
          ) : null}

          {pontos.map((p) => {
            const x = xPara(p.capitulo);
            const yProx = yPara(p.proximidade);
            const yConf = yPara(p.confianca);
            const yTens = yPara(p.tensao);
            const ativo = pontoSelecionado?.capitulo === p.capitulo;

            return (
              <g key={p.capitulo}>
                <circle
                  cx={x}
                  cy={yProx}
                  r={ativo ? 5.5 : 4.2}
                  className={estilos.pontoProximidade}
                />
                <polygon
                  points={`${x},${yConf - (ativo ? 5.5 : 4.3)} ${x + (ativo ? 5.5 : 4.3)},${yConf} ${x},${yConf + (ativo ? 5.5 : 4.3)} ${x - (ativo ? 5.5 : 4.3)},${yConf}`}
                  className={estilos.pontoConfianca}
                />
                <polygon
                  points={`${x},${yTens - (ativo ? 5.5 : 4.3)} ${x + (ativo ? 5 : 4)},${yTens + (ativo ? 4.5 : 3.7)} ${x - (ativo ? 5 : 4)},${yTens + (ativo ? 4.5 : 3.7)}`}
                  className={estilos.pontoTensao}
                />
                {rotulosVisiveis.has(p.capitulo) ? (
                  <text
                    x={x}
                    y={ALTURA - 10}
                    className={`${estilos.eixoTextoX} ${ativo ? estilos.eixoTextoXAtivo : ''}`}
                  >
                    {t.capituloCurto(p.capitulo)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>

      {pontos.length > 1 ? (
        <div className={estilos.seletorCapitulosGrafico} aria-label={t.capituloColuna}>
          {pontos.map((p) => {
            const ativo = pontoSelecionado?.capitulo === p.capitulo;
            return (
              <button
                key={p.capitulo}
                type="button"
                aria-pressed={ativo}
                aria-label={t.selecionarCapitulo(p.capitulo)}
                className={`${estilos.pontoBotao} ${ativo ? estilos.pontoBotaoAtivo : ''}`}
                onClick={() => setCapituloAtivo(p.capitulo)}
                onMouseEnter={() => setCapituloAtivo(p.capitulo)}
              >
                {t.capituloCurto(p.capitulo)}
              </button>
            );
          })}
        </div>
      ) : (
        <p className={estilos.legenda}>{t.umCapituloDica}</p>
      )}

      {pontoSelecionado ? (
        <div className={estilos.detalhePonto} aria-live="polite">
          <p className={estilos.detalhePontoTitulo}>
            {t.detalheCapitulo(
              pontoSelecionado.capitulo,
              pontoSelecionado.proximidade,
              pontoSelecionado.confianca,
              pontoSelecionado.tensao,
            )}
          </p>
          {pontoSelecionado.nota.trim() ? (
            <p className={estilos.legenda}>{pontoSelecionado.nota}</p>
          ) : null}
        </div>
      ) : null}

      <div className={estilos.rodapeRelacao}>
        <Botao
          variante="discreto"
          aria-expanded={mostrarTabela}
          onClick={() => setMostrarTabela((atual) => !atual)}
        >
          {mostrarTabela ? t.ocultarTabela : t.verTabela}
        </Botao>
      </div>

      {mostrarTabela ? (
        <div className={estilos.tabelaEnvoltorio}>
          <table className={estilos.tabelaCompacta}>
            <thead>
              <tr>
                <th scope="col">{t.capituloColuna}</th>
                <th scope="col">{t.proximidade}</th>
                <th scope="col">{t.confianca}</th>
                <th scope="col">{t.tensao}</th>
                <th scope="col">{t.notaColuna}</th>
              </tr>
            </thead>
            <tbody>
              {pontos.map((p) => (
                <tr key={p.capitulo}>
                  <td className={estilos.valorTabular}>{t.capituloCurto(p.capitulo)}</td>
                  <td className={estilos.valorTabular}>{`${p.proximidade}/5`}</td>
                  <td className={estilos.valorTabular}>{`${p.confianca}/5`}</td>
                  <td className={estilos.valorTabular}>{`${p.tensao}/5`}</td>
                  <td>{p.nota}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </article>
  );
}
