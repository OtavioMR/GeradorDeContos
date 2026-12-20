import {
  MAX_CAPITULOS_DA_SERIE,
  MIN_CAPITULOS_DA_SERIE,
  descreverNumeros,
  type CapituloPlanejado,
} from '@gc/compartilhado';
import { ArrowLeft, History, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { SeletorDeIA } from '../../componentes/SeletorDeIA.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import {
  useAcaoDeTrabalho,
  useConfig,
  useEstadoDasIAs,
  useTrabalhos,
} from '../../dados/consultas.ts';
import { useHistoria } from '../../dados/historias.ts';
import { useAcoesDoMapa, useMapa } from '../../dados/mapa.ts';
import { textos } from '../../textos/pt-BR.ts';
import { tituloDe } from '../historia/situacao.ts';
import { CartaoDeCapitulo } from './CartaoDeCapitulo.tsx';
import { DialogoDividir } from './DialogoDividir.tsx';
import { DialogoMudarTotal } from './DialogoMudarTotal.tsx';
import { LinhaDoTempo } from './LinhaDoTempo.tsx';
import estilos from './Mapa.module.css';

const t = textos.mapa;

/** Tela do Mapa de capítulos da série (`/historia/:id/mapa`, 05_interface.md, seção 7.4). */
export function Mapa() {
  const { id } = useParams();
  const navegar = useNavigate();
  const avisar = useAvisos();
  const historia = useHistoria(id);
  const dados = useMapa(id);
  const { data: config } = useConfig();
  const { data: estadoIA } = useEstadoDasIAs();
  const { data: trabalhos } = useTrabalhos();
  const acaoTrabalho = useAcaoDeTrabalho();
  const acoes = useAcoesDoMapa(id ?? '');

  const [modeloEscolhido, setModeloEscolhido] = useState<string | undefined>(undefined);
  const [conflito, setConflito] = useState(false);
  const [anuncio, setAnuncio] = useState('');
  const [versoesAberto, setVersoesAberto] = useState(false);
  const [dividindo, setDividindo] = useState<CapituloPlanejado | null>(null);
  const [refazendo, setRefazendo] = useState<CapituloPlanejado | null>(null);
  const [instrucao, setInstrucao] = useState('');
  const [mudandoTotal, setMudandoTotal] = useState(false);
  const [arrastandoNum, setArrastandoNum] = useState<number | null>(null);
  const [alvoNum, setAlvoNum] = useState<number | null>(null);

  if (historia.isError || dados.isError) return <Faixa tom="erro" titulo={t.naoAchei} />;
  if (!historia.data || !dados.data) return <p aria-busy="true">{t.carregando}</p>;

  const h = historia.data;
  if (h.tipo !== 'serie') {
    return (
      <div className={estilos.tela}>
        <Link className={estilos.voltar} to={`/historia/${h.id}`}>
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          {t.voltar}
        </Link>
        <Faixa tom="alerta" titulo={t.soParaSeries}>
          {t.soParaSeriesTexto}
        </Faixa>
      </div>
    );
  }

  const mapa = dados.data.mapa;
  const acontecimentos = dados.data.acontecimentos;
  const versoes = dados.data.versoes;
  const capitulos = mapa?.capitulos ?? [];
  const travados = capitulos.filter((cap) => cap.travado).length;

  const disponiveis = estadoIA?.modelosDisponiveis ?? ['claude-sonnet'];
  const modeloPadrao =
    modeloEscolhido ??
    (disponiveis.includes('falso') ? 'falso' : undefined) ??
    h.ia?.planejamento ??
    config?.ia.porGrupo.planejamento ??
    disponiveis[0] ??
    'claude-sonnet';

  const trabalhoAtivo = (trabalhos ?? []).find(
    (trabalho) =>
      trabalho.historiaId === h.id &&
      (trabalho.receita === 'gerar_mapa' ||
        trabalho.receita === 'replanejar_capitulo' ||
        trabalho.receita === 'replanejar_restante') &&
      (trabalho.estado === 'rodando' ||
        trabalho.estado === 'na_fila' ||
        trabalho.estado === 'aguardando_decisao'),
  );

  const ultimoTrabalho = dados.data.trabalhoId
    ? (trabalhos ?? []).find((trabalho) => trabalho.id === dados.data?.trabalhoId)
    : undefined;
  const erroDoTrabalho =
    !trabalhoAtivo && ultimoTrabalho?.estado === 'falhou'
      ? ultimoTrabalho.erro?.mensagem
      : undefined;

  const gerar = () => {
    void acoes.gerar
      .mutateAsync({ modelo: modeloPadrao })
      .catch((erro: unknown) =>
        avisar({ texto: erro instanceof Error ? erro.message : t.erroAoGerar }),
      );
  };

  const tratarErroDeEdicao = (erro: unknown) => {
    if (erro instanceof Error && erro.message.includes('outra janela')) {
      setConflito(true);
    } else {
      avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar });
    }
  };

  const mover = (de: number, para: number) => {
    if (!mapa || de === para || para < 1 || para > capitulos.length) return;
    const ordem = capitulos.map((c) => c.numero);
    const [item] = ordem.splice(de - 1, 1);
    if (item === undefined) return;
    ordem.splice(para - 1, 0, item);
    const versaoAntes = mapa.versao;
    void acoes.reordenar
      .mutateAsync({ ordem, versaoEsperada: versaoAntes })
      .then(() => {
        const msg = t.reordenado(de, para);
        setAnuncio(msg);
        avisar({
          texto: msg,
          acao: {
            rotulo: t.desfazer,
            aoClicar: () => void acoes.restaurarVersao.mutateAsync(versaoAntes),
          },
        });
      })
      .catch(tratarErroDeEdicao);
  };

  const juntar = (numero: number) => {
    if (!mapa) return;
    const versaoAntes = mapa.versao;
    void acoes.juntar
      .mutateAsync({ numero, versaoEsperada: versaoAntes })
      .then(() => {
        const msg = t.juntado(numero);
        setAnuncio(msg);
        avisar({
          texto: msg,
          acao: {
            rotulo: t.desfazer,
            aoClicar: () => void acoes.restaurarVersao.mutateAsync(versaoAntes),
          },
        });
      })
      .catch(tratarErroDeEdicao);
  };

  const confirmarDividir = (dadosDividir: {
    corteCenas: number;
    tituloParte2: string;
    objetivoParte2: string;
    acontecimentosParte2: string[];
  }) => {
    if (!mapa || !dividindo) return;
    const versaoAntes = mapa.versao;
    const numero = dividindo.numero;
    void acoes.dividir
      .mutateAsync({
        numero,
        corteCenas: dadosDividir.corteCenas,
        tituloParte2: dadosDividir.tituloParte2,
        objetivoParte2: dadosDividir.objetivoParte2,
        acontecimentosParte2: dadosDividir.acontecimentosParte2,
        versaoEsperada: versaoAntes,
      })
      .then(() => {
        setDividindo(null);
        const msg = t.dividido(numero);
        setAnuncio(msg);
        avisar({
          texto: msg,
          acao: {
            rotulo: t.desfazer,
            aoClicar: () => void acoes.restaurarVersao.mutateAsync(versaoAntes),
          },
        });
      })
      .catch(tratarErroDeEdicao);
  };

  const confirmarRefazer = () => {
    if (!refazendo) return;
    const texto = instrucao.trim();
    void acoes.refazerCapitulo
      .mutateAsync({
        numero: refazendo.numero,
        ...(texto ? { instrucao: texto } : {}),
        modelo: modeloPadrao,
      })
      .then(() => {
        setRefazendo(null);
        setInstrucao('');
      })
      .catch((erro: unknown) =>
        avisar({ texto: erro instanceof Error ? erro.message : t.erroAoGerar }),
      );
  };

  const confirmarTotal = ({ total, instrucao: texto }: { total: number; instrucao: string }) => {
    if (!mapa) return;
    void acoes.mudarTotal
      .mutateAsync({
        total,
        versaoEsperada: mapa.versao,
        modelo: modeloPadrao,
        ...(texto ? { instrucao: texto } : {}),
      })
      .then(() => setMudandoTotal(false))
      .catch(tratarErroDeEdicao);
  };

  const mudanca = mapa?.motivo === 'total_mudado' ? mapa.mudancaDeTotal : undefined;

  const alocarAcontecimento = (acontecimentoId: string, numeroDoCapitulo: number) => {
    if (!mapa) return;
    const alvo = capitulos.find((c) => c.numero === numeroDoCapitulo);
    if (!alvo) return;
    void acoes.editarCapitulo
      .mutateAsync({
        numero: numeroDoCapitulo,
        mudanca: {
          acontecimentos: [...new Set([...alvo.acontecimentos, acontecimentoId])],
          versaoEsperada: mapa.versao,
        },
      })
      .catch(tratarErroDeEdicao);
  };

  const irParaCapitulo = (numero: number) => {
    const el = document.getElementById(`mapa-cap-${numero}`);
    if (!el) return;
    const reduzir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    el.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'center' });
    el.querySelector<HTMLElement>('h3')?.focus();
  };

  const restaurar = (versao: number) => {
    void acoes.restaurarVersao
      .mutateAsync(versao)
      .then(() => {
        setVersoesAberto(false);
        avisar({ texto: t.versaoRestaurada(versao) });
      })
      .catch((erro: unknown) =>
        avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar }),
      );
  };

  return (
    <div className={estilos.tela}>
      <Link className={estilos.voltar} to={`/historia/${h.id}`}>
        <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
        {t.voltar}
      </Link>

      <header className={estilos.topo}>
        <div className={estilos.cabecalhoTexto}>
          <TituloDeTela>{t.titulo(tituloDe(h))}</TituloDeTela>
          {mapa ? (
            <p className={estilos.legenda}>{t.resumo(mapa.versao, capitulos.length, travados)}</p>
          ) : null}
        </div>
        {mapa ? (
          <div className={estilos.acoesDoTopo}>
            {capitulos.find((cap) => cap.situacao === 'planejado') ? (
              <Botao
                variante="principal"
                onClick={() => {
                  const proximo = capitulos.find((cap) => cap.situacao === 'planejado');
                  if (proximo) void navegar(`/historia/${h.id}/capitulo/${proximo.numero}`);
                }}
              >
                {t.escreverCapitulo(
                  capitulos.find((cap) => cap.situacao === 'planejado')?.numero ?? 1,
                )}
              </Botao>
            ) : null}
            <Botao
              variante="normal"
              disabled={trabalhoAtivo !== undefined}
              onClick={() => setMudandoTotal(true)}
            >
              {t.mudarTotal}
            </Botao>
            <Botao variante="normal" onClick={() => setVersoesAberto(true)}>
              <History size={16} strokeWidth={1.5} aria-hidden="true" />
              {t.versoes}
            </Botao>
            <Botao
              variante="normal"
              disabled={trabalhoAtivo !== undefined || acoes.gerar.isPending}
              onClick={gerar}
            >
              <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />
              {t.gerarDeNovo}
            </Botao>
          </div>
        ) : null}
      </header>

      <p className="soParaLeitorDeTela" role="status" aria-live="polite">
        {anuncio}
      </p>

      {!h.biblia.aprovada ? (
        <Faixa tom="alerta" titulo={t.avisoBibliaNaoAprovada}>
          <Link className={estilos.voltar} to={`/historia/${h.id}/biblia`}>
            {t.abrirBiblia}
          </Link>
        </Faixa>
      ) : null}

      {conflito ? (
        <Faixa tom="alerta" titulo={t.conflito}>
          <Botao
            variante="normal"
            onClick={() => {
              setConflito(false);
              void dados.refetch();
            }}
          >
            {t.recarregar}
          </Botao>
        </Faixa>
      ) : null}

      {erroDoTrabalho ? <Faixa tom="erro" titulo={erroDoTrabalho} /> : null}

      {trabalhoAtivo ? (
        <Faixa
          tom="alerta"
          titulo={
            trabalhoAtivo.receita === 'replanejar_capitulo'
              ? t.refazendoCapitulo
              : trabalhoAtivo.receita === 'replanejar_restante'
                ? t.replanejandoRestante
                : t.gerando
          }
        >
          <Botao
            variante="normal"
            onClick={() =>
              void acaoTrabalho
                .mutateAsync({ acao: 'cancelar', id: trabalhoAtivo.id, guardarTexto: false })
                .then(() => avisar({ texto: t.cancelado }))
            }
          >
            {t.cancelar}
          </Botao>
        </Faixa>
      ) : null}

      {mudanca && !trabalhoAtivo ? (
        <Faixa tom="alerta" titulo={t.totalMudado(mudanca.de, mudanca.para)}>
          <span>
            {[
              mudanca.replanejados.length > 0
                ? t.totalReplanejados(descreverNumeros(mudanca.replanejados))
                : '',
              mudanca.novos.length > 0 ? t.totalNovos(descreverNumeros(mudanca.novos)) : '',
              mudanca.removidos.length > 0
                ? t.totalRemovidos(descreverNumeros(mudanca.removidos))
                : '',
            ]
              .filter(Boolean)
              .join(' ')}
          </span>
          <Botao variante="normal" onClick={() => restaurar(mudanca.versaoAnterior)}>
            {t.desfazer}
          </Botao>
        </Faixa>
      ) : null}

      {!mapa ? (
        <Vazio
          acao={
            <div className={estilos.vazioBloco}>
              <div className={estilos.seletorVazio}>
                <SeletorDeIA
                  rotulo={t.iaParaGerar}
                  valor={modeloPadrao}
                  disponiveis={disponiveis}
                  aoMudar={setModeloEscolhido}
                />
              </div>
              <Botao
                variante="principal"
                disabled={trabalhoAtivo !== undefined || acoes.gerar.isPending}
                onClick={gerar}
              >
                {trabalhoAtivo || acoes.gerar.isPending ? t.gerando : t.gerar}
              </Botao>
            </div>
          }
        >
          <strong>{`${t.vazioTitulo}.`}</strong> {t.vazioTexto}
        </Vazio>
      ) : (
        <>
          <LinhaDoTempo
            capitulos={capitulos}
            acontecimentos={acontecimentos}
            aoIrParaCapitulo={irParaCapitulo}
            aoAlocarAcontecimento={alocarAcontecimento}
          />

          <ol className={estilos.listaCapitulos} aria-label={t.capitulosLista}>
            {capitulos.map((cap, idx) => {
              const anterior = capitulos[idx - 1];
              const proximo = capitulos[idx + 1];
              return (
                <CartaoDeCapitulo
                  key={cap.numero}
                  historiaId={h.id}
                  capitulo={cap}
                  indice={idx}
                  total={capitulos.length}
                  tamanhoPadrao={h.tamanho}
                  acontecimentos={acontecimentos}
                  versaoAtual={mapa.versao}
                  podeJuntar={capitulos.length > MIN_CAPITULOS_DA_SERIE}
                  podeDividir={capitulos.length < MAX_CAPITULOS_DA_SERIE}
                  trabalhoAtivo={trabalhoAtivo !== undefined}
                  anteriorTravadoOuEscrito={
                    anterior !== undefined &&
                    (anterior.travado || anterior.situacao !== 'planejado')
                  }
                  proximoTravadoOuEscrito={
                    proximo !== undefined && (proximo.travado || proximo.situacao !== 'planejado')
                  }
                  arrastando={arrastandoNum === cap.numero}
                  alvoDoArraste={
                    arrastandoNum !== null && arrastandoNum !== cap.numero && alvoNum === cap.numero
                  }
                  aoIniciarArraste={() => setArrastandoNum(cap.numero)}
                  aoSobreArraste={() => setAlvoNum(cap.numero)}
                  aoSoltarArraste={() => {
                    if (arrastandoNum !== null && arrastandoNum !== cap.numero) {
                      mover(arrastandoNum, cap.numero);
                    }
                    setArrastandoNum(null);
                    setAlvoNum(null);
                  }}
                  aoEncerrarArraste={() => {
                    setArrastandoNum(null);
                    setAlvoNum(null);
                  }}
                  aoMover={mover}
                  aoEditar={async (mudanca) => {
                    await acoes.editarCapitulo.mutateAsync({ numero: cap.numero, mudanca });
                  }}
                  aoJuntar={() => juntar(cap.numero)}
                  aoDividir={() => setDividindo(cap)}
                  aoRefazer={() => {
                    setInstrucao('');
                    setRefazendo(cap);
                  }}
                  onConflito={() => setConflito(true)}
                />
              );
            })}
          </ol>
        </>
      )}

      {mudandoTotal && mapa ? (
        <DialogoMudarTotal
          capitulos={capitulos}
          capitulosComTexto={dados.data.capitulosComTexto}
          modelo={modeloPadrao}
          disponiveis={disponiveis}
          aoMudarModelo={setModeloEscolhido}
          ocupado={acoes.mudarTotal.isPending}
          aoConfirmar={confirmarTotal}
          aoFechar={() => setMudandoTotal(false)}
        />
      ) : null}

      {dividindo ? (
        <DialogoDividir
          capitulo={dividindo}
          acontecimentos={acontecimentos}
          ocupado={acoes.dividir.isPending}
          aoConfirmar={confirmarDividir}
          aoFechar={() => setDividindo(null)}
        />
      ) : null}

      {refazendo ? (
        <Dialogo
          titulo={t.refazerDialogo.titulo(refazendo.numero)}
          aoFechar={() => setRefazendo(null)}
        >
          <div className={estilos.dialogoCorpo}>
            <p className={estilos.legenda}>{t.refazerDialogo.explica}</p>
            <AreaDeTexto
              rotulo={t.refazerDialogo.instrucao}
              placeholder={t.refazerDialogo.exemplo}
              value={instrucao}
              rows={3}
              onChange={(evento) => setInstrucao(evento.target.value)}
            />
            <div className={estilos.botoesLinha}>
              <Botao
                variante="principal"
                disabled={acoes.refazerCapitulo.isPending}
                onClick={confirmarRefazer}
              >
                {t.refazerDialogo.confirmar}
              </Botao>
              <Botao variante="discreto" onClick={() => setRefazendo(null)}>
                {t.refazerDialogo.cancelar}
              </Botao>
            </div>
          </div>
        </Dialogo>
      ) : null}

      {versoesAberto ? (
        <Dialogo titulo={t.versoes} aoFechar={() => setVersoesAberto(false)}>
          {versoes.length === 0 ? (
            <p className={estilos.legenda}>{t.versoesVazio}</p>
          ) : (
            <ul className={estilos.versoesLista}>
              {versoes.map((versao) => {
                const ehAtual = mapa?.versao === versao.versao;
                const data = versao.alteradaEm ?? versao.geradaEm;
                const dataTexto = data
                  ? new Date(data).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '';
                return (
                  <li key={versao.versao} className={estilos.versaoLinha}>
                    <div className={estilos.versaoInfo}>
                      <div className={estilos.versaoTitulo}>
                        <span>{t.versaoItem(versao.versao)}</span>
                        {ehAtual ? (
                          <span className={estilos.selozinho}>{t.versaoAtualSelo}</span>
                        ) : null}
                      </div>
                      <span className={estilos.legenda}>
                        {[
                          versao.motivo ? t.motivos[versao.motivo] : '',
                          t.versaoCapitulos(versao.capitulos),
                          dataTexto,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                    {!ehAtual ? (
                      <Botao
                        variante="normal"
                        disabled={acoes.restaurarVersao.isPending}
                        onClick={() => restaurar(versao.versao)}
                      >
                        {t.usarVersao}
                      </Botao>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          <div className={estilos.botoesLinha}>
            <Botao variante="discreto" onClick={() => setVersoesAberto(false)}>
              {t.fechar}
            </Botao>
          </div>
        </Dialogo>
      ) : null}
    </div>
  );
}
