import {
  modeloPorId,
  type AvisoDeRevisaoComStatus,
  type CapituloInfo,
  type ResultadoDoRaioX,
} from '@gc/compartilhado';
import { AlertTriangle, Check, CheckCircle2, EyeOff, Info, Sparkles, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { useAcoesDoCapitulo, useRaioX } from '../../dados/capitulos.ts';
import { useConfig, useEstadoDasIAs } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import { formatarDia } from '../../utilidades/formatar.ts';
import estilos from './PainelDeRevisao.module.css';

const t = textos.revisao;
type Aba = 'raio_x' | 'revisao';
type Filtro = 'aberto' | 'ignorado' | 'aplicado';

function formatarDecimal(valor: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function IconeDeGravidade({ gravidade }: { gravidade: AvisoDeRevisaoComStatus['gravidade'] }) {
  if (gravidade === 'alta') return <AlertTriangle size={14} aria-hidden="true" />;
  if (gravidade === 'media') return <Info size={14} aria-hidden="true" />;
  return <CheckCircle2 size={14} aria-hidden="true" />;
}

/**
 * Painel lateral de Raio-x local e Revisão automática por IA (05_interface.md, seção 6.5).
 */
export function PainelDeRevisao({
  historiaId,
  numero,
  info,
  avisos,
  revisando,
  aoIrParaMarcacao,
  palavraDestacada,
  aoDestacarPalavra,
  aoFechar,
  abaInicial = 'raio_x',
}: {
  historiaId: string;
  numero: number;
  info: CapituloInfo;
  avisos: readonly AvisoDeRevisaoComStatus[];
  revisando: boolean;
  aoIrParaMarcacao: (marcacaoId: string) => void;
  palavraDestacada: string | undefined;
  aoDestacarPalavra: (palavra: string | undefined) => void;
  aoFechar: () => void;
  abaInicial?: Aba;
}) {
  const [aba, setAba] = useState<Aba>(abaInicial);
  const [filtro, setFiltro] = useState<Filtro>('aberto');
  const [modeloEscolhido, setModeloEscolhido] = useState<string>('');
  const raioXConsulta = useRaioX(historiaId, numero, true, info.versaoAtual);
  const acoes = useAcoesDoCapitulo(historiaId, numero);
  const avisar = useAvisos();
  const config = useConfig().data;
  const ias = useEstadoDasIAs().data;

  const modeloPadrao = config?.ia.porGrupo.revisao ?? 'claude-sonnet';
  const modeloAtivo = modeloEscolhido || modeloPadrao;

  const abertos = avisos.filter((a) => a.estado === 'aberto');
  const ignorados = avisos.filter((a) => a.estado === 'ignorado');
  const aplicados = avisos.filter((a) => a.estado === 'aplicado');
  const aplicaveisAbertos = abertos.filter((a) => a.aplicavel);
  const visiveis = filtro === 'aberto' ? abertos : filtro === 'ignorado' ? ignorados : aplicados;

  const aoTeclarAba = (evento: KeyboardEvent<HTMLButtonElement>) => {
    if (evento.key === 'ArrowRight' || evento.key === 'ArrowLeft') {
      evento.preventDefault();
      setAba(aba === 'raio_x' ? 'revisao' : 'raio_x');
    }
  };

  const dispararRevisao = () => {
    acoes.revisar.mutate(
      { modelo: modeloAtivo },
      {
        onError: () => avisar({ texto: t.ia.erroAoRevisar }),
      },
    );
  };

  const aplicarIds = (ids: string[]) => {
    acoes.aplicarRevisao.mutate(
      { avisoIds: ids },
      {
        onSuccess: (res) => {
          if (res.versaoCriada) {
            avisar({ texto: t.ia.aplicados(res.aplicados, res.versaoCriada) });
          }
        },
        onError: () => avisar({ texto: t.ia.erroAoAplicar }),
      },
    );
  };

  const ignorar = (avisoId: string) => {
    acoes.ignorarAviso.mutate(avisoId, {
      onSuccess: () => avisar({ texto: t.ia.ignorado }),
      onError: () => avisar({ texto: t.ia.erroAoIgnorar }),
    });
  };

  return (
    <aside className={estilos.painel} aria-label={t.titulo}>
      <header className={estilos.topo}>
        <h2 className={estilos.titulo}>{t.titulo}</h2>
        <button type="button" className={estilos.fechar} aria-label={t.fechar} onClick={aoFechar}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      <div className={estilos.abas} role="tablist" aria-label={t.abasRotulo}>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'raio_x'}
          className={estilos.aba}
          onClick={() => setAba('raio_x')}
          onKeyDown={aoTeclarAba}
        >
          {t.abas.raioX}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'revisao'}
          className={estilos.aba}
          onClick={() => setAba('revisao')}
          onKeyDown={aoTeclarAba}
        >
          {abertos.length > 0 ? `${t.abas.revisao} (${abertos.length})` : t.abas.revisao}
        </button>
      </div>

      <div className={estilos.corpo}>
        {aba === 'raio_x' ? (
          <AbaRaioX
            carregando={raioXConsulta.isLoading}
            erro={raioXConsulta.isError}
            raioX={raioXConsulta.data?.raioX}
            palavraDestacada={palavraDestacada}
            aoDestacarPalavra={aoDestacarPalavra}
            aoIrParaMarcacao={aoIrParaMarcacao}
          />
        ) : (
          <div className={estilos.secao}>
            <p className={estilos.dica}>{t.ia.explicacao}</p>

            <div className={estilos.controlesRevisao}>
              {ias && ias.modelosDisponiveis.length > 0 ? (
                <label className={estilos.seletorModelo}>
                  <span className={estilos.legenda}>{t.ia.iaParaRevisar}</span>
                  <select
                    className={estilos.select}
                    value={modeloAtivo}
                    onChange={(evento) => setModeloEscolhido(evento.target.value)}
                  >
                    {ias.modelosDisponiveis.map((id) => (
                      <option key={id} value={id}>
                        {modeloPorId(id)?.nome ?? id}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <div className={estilos.linhaDeAcoes}>
                <Botao
                  variante="principal"
                  ocupado={revisando || acoes.revisar.isPending}
                  onClick={dispararRevisao}
                >
                  <Sparkles size={14} aria-hidden="true" />
                  {revisando || acoes.revisar.isPending
                    ? t.ia.revisando
                    : info.revisao
                      ? t.ia.revisarDeNovo
                      : t.ia.revisar}
                </Botao>
                {aplicaveisAbertos.length >= 2 ? (
                  <Botao
                    ocupado={acoes.aplicarRevisao.isPending}
                    onClick={() => aplicarIds(aplicaveisAbertos.map((a) => a.id))}
                  >
                    {t.ia.aplicarTodos(aplicaveisAbertos.length)}
                  </Botao>
                ) : null}
              </div>
              {info.revisao ? (
                <p className={estilos.legenda}>
                  {t.ia.ultimaRevisao(formatarDia(info.revisao.em))}
                </p>
              ) : null}
            </div>

            {!info.revisao ? (
              <p className={estilos.vazio}>{t.ia.semRevisao}</p>
            ) : (
              <>
                <div className={estilos.filtros} role="group" aria-label={t.abas.revisao}>
                  {(
                    [
                      ['aberto', t.ia.filtros.abertos(abertos.length)],
                      ['ignorado', t.ia.filtros.ignorados(ignorados.length)],
                      ['aplicado', t.ia.filtros.aplicados(aplicados.length)],
                    ] as const
                  ).map(([id, rotulo]) => (
                    <button
                      key={id}
                      type="button"
                      className={estilos.filtro}
                      aria-pressed={filtro === id}
                      onClick={() => setFiltro(id)}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>

                {visiveis.length === 0 ? (
                  <p className={estilos.vazio}>
                    {filtro === 'aberto' ? t.ia.nenhumAviso : t.ia.semNoFiltro}
                  </p>
                ) : (
                  <ul className={estilos.listaAvisos}>
                    {visiveis.map((aviso) => (
                      <li
                        key={aviso.id}
                        className={estilos.avisoItem}
                        data-gravidade={aviso.gravidade}
                      >
                        <div className={estilos.avisoCabecalho}>
                          <span className={estilos.avisoTipo}>
                            <IconeDeGravidade gravidade={aviso.gravidade} />
                            {t.ia.tipos[aviso.tipo]}
                          </span>
                          <span className={estilos.avisoGravidade} data-gravidade={aviso.gravidade}>
                            {t.ia.gravidades[aviso.gravidade]}
                          </span>
                        </div>

                        {aviso.estado === 'aberto' && aviso.ocorrencias > 0 ? (
                          <button
                            type="button"
                            className={estilos.trechoBotao}
                            onClick={() => aoIrParaMarcacao(`aviso-${aviso.id}`)}
                            title={t.ia.irParaTrecho}
                          >
                            {`"${aviso.trecho}"`}
                          </button>
                        ) : (
                          <blockquote className={estilos.trecho}>{`"${aviso.trecho}"`}</blockquote>
                        )}

                        <p className={estilos.avisoProblema}>{aviso.problema}</p>

                        <p className={estilos.avisoDetalhe}>
                          <strong>{`${t.ia.sugestao}: `}</strong>
                          {aviso.sugestao}
                        </p>

                        <p
                          className={estilos.legenda}
                        >{`${t.ia.referencia}: ${aviso.referencia}`}</p>

                        {aviso.estado === 'aberto' ? (
                          <div className={estilos.avisoAcoes}>
                            {aviso.aplicavel ? (
                              <Botao
                                variante="principal"
                                ocupado={acoes.aplicarRevisao.isPending}
                                onClick={() => aplicarIds([aviso.id])}
                              >
                                <Check size={14} aria-hidden="true" />
                                {t.ia.aplicar}
                              </Botao>
                            ) : (
                              <span className={estilos.notaNaoAplicavel}>{t.ia.naoAplicavel}</span>
                            )}
                            <Botao
                              variante="discreto"
                              disabled={acoes.ignorarAviso.isPending}
                              onClick={() => ignorar(aviso.id)}
                            >
                              <EyeOff size={14} aria-hidden="true" />
                              {t.ia.ignorar}
                            </Botao>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function AbaRaioX({
  carregando,
  erro,
  raioX,
  palavraDestacada,
  aoDestacarPalavra,
  aoIrParaMarcacao,
}: {
  carregando: boolean;
  erro: boolean;
  raioX: ResultadoDoRaioX | undefined;
  palavraDestacada: string | undefined;
  aoDestacarPalavra: (palavra: string | undefined) => void;
  aoIrParaMarcacao: (marcacaoId: string) => void;
}) {
  if (carregando) return <p className={estilos.vazio}>{t.raioX.carregando}</p>;
  if (erro || !raioX) return <p className={estilos.vazio}>{t.raioX.erro}</p>;

  const maiorCena = Math.max(1, ...raioX.ritmo.palavrasPorCena.map((c) => c.palavras));
  const nadaEncontrado =
    raioX.frasesRepetidas.length === 0 &&
    raioX.gestosRepetidos.length === 0 &&
    raioX.vicios.length === 0 &&
    raioX.nomesSuspeitos.length === 0 &&
    raioX.palavrasDemais.length === 0;

  return (
    <div className={estilos.secao}>
      <p className={estilos.dica}>{t.raioX.explicacao}</p>

      {/* Ritmo */}
      <section className={estilos.bloco} aria-label={t.raioX.ritmo}>
        <h3 className={estilos.subtitulo}>{t.raioX.ritmo}</h3>
        <div className={estilos.metricas}>
          <span>{t.raioX.palavras(raioX.ritmo.palavrasTotal)}</span>
          <span>{t.raioX.dialogo(Math.round(raioX.ritmo.proporcaoDeDialogo * 100))}</span>
          <span>{t.raioX.mediaFrase(formatarDecimal(raioX.ritmo.mediaPalavrasPorFrase))}</span>
          <span>
            {t.raioX.mediaParagrafo(formatarDecimal(raioX.ritmo.mediaPalavrasPorParagrafo))}
          </span>
        </div>
        {raioX.ritmo.palavrasPorCena.length > 0 ? (
          <div className={estilos.cenas}>
            <p className={estilos.legenda}>{t.raioX.palavrasPorCena}</p>
            <ul className={estilos.listaCenas}>
              {raioX.ritmo.palavrasPorCena.map((item) => (
                <li key={item.cena} className={estilos.cenaLinha}>
                  <span>{t.raioX.cenaNumero(item.cena)}</span>
                  <div className={estilos.barraFundo} aria-hidden="true">
                    <div
                      className={estilos.barraPreenchida}
                      style={{ width: `${Math.round((item.palavras / maiorCena) * 100)}%` }}
                    />
                  </div>
                  <span className={estilos.valorTabular}>
                    {item.palavras.toLocaleString('pt-BR')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {nadaEncontrado ? <p className={estilos.vazio}>{t.raioX.tudoLimpo}</p> : null}

      {/* Frases repetidas */}
      <section className={estilos.bloco} aria-label={t.raioX.frasesRepetidas}>
        <h3 className={estilos.subtitulo}>{t.raioX.frasesRepetidas}</h3>
        {raioX.frasesRepetidas.length === 0 ? (
          <p className={estilos.legenda}>{t.raioX.semFrases}</p>
        ) : (
          <ul className={estilos.listaSimples}>
            {raioX.frasesRepetidas.map((item) => (
              <li key={item.frase}>
                <button
                  type="button"
                  className={estilos.itemBotao}
                  onClick={() => aoIrParaMarcacao(`frase-${item.frase}`)}
                >
                  <span className={estilos.itemTexto}>
                    {`"${item.frase}"`}
                    {item.noCapituloAnterior ? (
                      <span className={estilos.legenda}>{` · ${t.raioX.noAnterior}`}</span>
                    ) : null}
                  </span>
                  <span className={estilos.contagem}>{t.raioX.vezes(item.ocorrencias)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Gestos repetidos */}
      <section className={estilos.bloco} aria-label={t.raioX.gestosRepetidos}>
        <h3 className={estilos.subtitulo}>{t.raioX.gestosRepetidos}</h3>
        {raioX.gestosRepetidos.length === 0 ? (
          <p className={estilos.legenda}>{t.raioX.semGestos}</p>
        ) : (
          <ul className={estilos.listaSimples}>
            {raioX.gestosRepetidos.map((item) => (
              <li key={item.gesto}>
                <button
                  type="button"
                  className={estilos.itemBotao}
                  onClick={() => aoIrParaMarcacao(`gesto-${item.gesto}`)}
                >
                  <span className={estilos.itemTexto}>{item.gesto}</span>
                  <span className={estilos.contagem}>{t.raioX.vezes(item.ocorrencias)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Vícios da lista */}
      <section className={estilos.bloco} aria-label={t.raioX.vicios}>
        <h3 className={estilos.subtitulo}>{t.raioX.vicios}</h3>
        {raioX.vicios.length === 0 ? (
          <p className={estilos.legenda}>{t.raioX.semVicios}</p>
        ) : (
          <ul className={estilos.listaSimples}>
            {raioX.vicios.map((item, idx) => (
              <li key={`${item.trecho}-${idx}`}>
                <button
                  type="button"
                  className={estilos.itemBotao}
                  onClick={() => aoIrParaMarcacao(`vicio-${item.trecho}`)}
                >
                  <span className={estilos.itemTexto}>
                    {`"${item.trecho}"`}
                    <span className={estilos.legenda}>{` — ${item.regra}`}</span>
                  </span>
                  <span className={estilos.contagem}>{t.raioX.vezes(item.ocorrencias)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Nomes suspeitos */}
      <section className={estilos.bloco} aria-label={t.raioX.nomesSuspeitos}>
        <h3 className={estilos.subtitulo}>{t.raioX.nomesSuspeitos}</h3>
        {raioX.nomesSuspeitos.length === 0 ? (
          <p className={estilos.legenda}>{t.raioX.semNomes}</p>
        ) : (
          <ul className={estilos.listaSimples}>
            {raioX.nomesSuspeitos.map((item) => (
              <li key={item.encontrado}>
                <button
                  type="button"
                  className={estilos.itemBotao}
                  onClick={() => aoIrParaMarcacao(`nome-${item.encontrado}`)}
                >
                  <span className={estilos.itemTexto}>
                    {item.encontrado}
                    <span className={estilos.legenda}>
                      {` · ${t.raioX.parecidoCom(item.parecidoCom)}`}
                    </span>
                  </span>
                  <span className={estilos.contagem}>{t.raioX.vezes(item.ocorrencias)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Palavras demais */}
      <section className={estilos.bloco} aria-label={t.raioX.palavrasDemais}>
        <div className={estilos.cabecalhoBloco}>
          <h3 className={estilos.subtitulo}>{t.raioX.palavrasDemais}</h3>
          {palavraDestacada ? (
            <button
              type="button"
              className={estilos.linkDiscreto}
              onClick={() => aoDestacarPalavra(undefined)}
            >
              {t.raioX.limparDestaque}
            </button>
          ) : null}
        </div>
        {raioX.palavrasDemais.length === 0 ? (
          <p className={estilos.legenda}>{t.raioX.semPalavras}</p>
        ) : (
          <>
            <p className={estilos.legenda}>{t.raioX.dicaPalavra}</p>
            <ul className={estilos.listaSimples}>
              {raioX.palavrasDemais.map((item) => {
                const ativa = palavraDestacada === item.palavra;
                return (
                  <li key={item.palavra}>
                    <button
                      type="button"
                      className={estilos.itemBotao}
                      aria-pressed={ativa}
                      onClick={() => {
                        const nova = ativa ? undefined : item.palavra;
                        aoDestacarPalavra(nova);
                        if (nova) aoIrParaMarcacao(`palavra-${item.palavra}`);
                      }}
                    >
                      <span className={estilos.itemTexto}>{item.palavra}</span>
                      <span className={estilos.contagem}>
                        {`${t.raioX.vezes(item.ocorrencias)} · ${t.raioX.porMil(formatarDecimal(item.porMil))}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
