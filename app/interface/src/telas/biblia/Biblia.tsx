import {
  capituloDoAcontecimento,
  type Historia,
  type IdDaSecaoDaBiblia,
  type IdDoModelo,
  type ItemDaBiblia,
  type MarcaDeOrigem as Marca,
  type Origem,
  type SecaoDaBiblia,
} from '@gc/compartilhado';
import { ArrowLeft, History, Lock, Plus, RefreshCw, Trash2, Unlock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { MarcaDeOrigem } from '../../componentes/MarcaDeOrigem.tsx';
import { SeletorDeIA } from '../../componentes/SeletorDeIA.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import { useAcoesDaBiblia, useBiblia } from '../../dados/biblia.ts';
import {
  useAcaoDeTrabalho,
  useConfig,
  useEstadoDasIAs,
  useTrabalhos,
} from '../../dados/consultas.ts';
import { useHistoria } from '../../dados/historias.ts';
import { textos } from '../../textos/pt-BR.ts';
import { tituloDe } from '../historia/situacao.ts';
import estilos from './Biblia.module.css';

const t = textos.biblia;
const ESPERA_SALVAMENTO_MS = 800;

const PROXIMA_ORIGEM: Record<Origem, Origem> = {
  eu: 'ia',
  ia: 'aberto',
  aberto: 'eu',
};

const MARCA_DA_ORIGEM: Record<Origem, Marca> = {
  eu: 'eu',
  ia: 'ia_decidiu',
  aberto: 'aberto',
};

function CartaoDeItem({
  item,
  versaoAtual,
  aoEditar,
  aoTravar,
  aoRemover,
  onConflito,
}: {
  item: ItemDaBiblia;
  versaoAtual: number;
  aoEditar: (mudanca: {
    texto?: string;
    origem?: Origem;
    versaoEsperada?: number;
  }) => Promise<void>;
  aoTravar: (travado: boolean) => Promise<void>;
  aoRemover: () => Promise<void>;
  onConflito: () => void;
}) {
  const avisar = useAvisos();
  const [texto, setTexto] = useState(item.texto);
  const [estado, setEstado] = useState<'parado' | 'salvando' | 'salvo'>('parado');
  const ultimoSalvo = useRef(item.texto);
  const versaoRef = useRef(versaoAtual);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    versaoRef.current = versaoAtual;
  }, [versaoAtual]);

  useEffect(() => {
    if (item.texto !== ultimoSalvo.current) {
      setTexto(item.texto);
      ultimoSalvo.current = item.texto;
    }
  }, [item.texto]);

  const salvarTexto = async (valor: string) => {
    if (valor === ultimoSalvo.current) return;
    setEstado('salvando');
    try {
      await aoEditar({ texto: valor, versaoEsperada: versaoRef.current });
      ultimoSalvo.current = valor;
      setEstado('salvo');
    } catch (erro) {
      setEstado('parado');
      if (erro instanceof Error && erro.message.includes('outra janela')) {
        onConflito();
      } else {
        avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar });
      }
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    };
  }, []);

  const aoDigitar = (valor: string) => {
    setTexto(valor);
    setEstado('parado');
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void salvarTexto(valor);
    }, ESPERA_SALVAMENTO_MS);
  };

  const aoSair = () => {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
    void salvarTexto(texto);
  };

  const alternarOrigem = () => {
    const novaOrigem = PROXIMA_ORIGEM[item.origem];
    void aoEditar({ origem: novaOrigem, versaoEsperada: versaoRef.current }).catch(
      (erro: unknown) => {
        avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar });
      },
    );
  };

  return (
    <li className={estilos.item} data-travado={item.travado}>
      <AreaDeTexto
        rotulo={t.textoDoItem}
        rotuloInvisivel
        value={texto}
        placeholder={t.novaPaginaItem}
        rows={3}
        onChange={(evento) => aoDigitar(evento.target.value)}
        onBlur={aoSair}
      />
      <div className={estilos.rodapeItem}>
        <div className={estilos.acoesItem}>
          <MarcaDeOrigem
            marca={MARCA_DA_ORIGEM[item.origem]}
            aoClicar={alternarOrigem}
            rotuloDoBotao={t.trocarOrigem}
          />
          {item.travado ? (
            <span className={estilos.travadoSelo}>
              <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
              {t.travado}
            </span>
          ) : null}
          {estado === 'salvando' ? <span className={estilos.legenda}>{t.salvando}</span> : null}
          {estado === 'salvo' ? <span className={estilos.legenda}>{t.salvo}</span> : null}
        </div>
        <div className={estilos.acoesItem}>
          <Botao
            variante="discreto"
            onClick={() => void aoTravar(!item.travado)}
            aria-pressed={item.travado}
          >
            {item.travado ? (
              <>
                <Unlock size={15} strokeWidth={1.5} aria-hidden="true" />
                {t.destravar}
              </>
            ) : (
              <>
                <Lock size={15} strokeWidth={1.5} aria-hidden="true" />
                {t.travar}
              </>
            )}
          </Botao>
          <Botao
            variante="discreto"
            disabled={item.travado}
            onClick={() => void aoRemover()}
            aria-label={t.removerItem}
          >
            <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
            {t.removerItem}
          </Botao>
        </div>
      </div>
    </li>
  );
}

export interface PropsDoPainelDaBiblia {
  historiaId: string | undefined;
  modeloSugerido?: IdDoModelo;
  aoGarantirHistoria?: () => Promise<string>;
  embutida?: boolean;
  titulo: string;
  dica?: string;
  textoVazio?: string;
  rotuloGerar?: string;
}

/** Painel interativo da bíblia, usado na tela própria e no passo Mini bíblia do Novo conto. */
export function PainelDaBiblia({
  historiaId,
  modeloSugerido,
  aoGarantirHistoria,
  embutida = false,
  titulo,
  dica,
  textoVazio,
  rotuloGerar,
}: PropsDoPainelDaBiblia) {
  const avisar = useAvisos();
  const dados = useBiblia(historiaId);
  const { data: config } = useConfig();
  const { data: estadoIA } = useEstadoDasIAs();
  const { data: trabalhos } = useTrabalhos();
  const acaoTrabalho = useAcaoDeTrabalho();
  const acoes = useAcoesDaBiblia(historiaId ?? '');

  const [secaoAtivaId, setSecaoAtivaId] = useState<IdDaSecaoDaBiblia | undefined>(undefined);
  const [modeloEscolhido, setModeloEscolhido] = useState<string | undefined>(undefined);
  const [refazendoAberto, setRefazendoAberto] = useState(false);
  const [instrucao, setInstrucao] = useState('');
  const [versoesAberto, setVersoesAberto] = useState(false);
  const [conflito, setConflito] = useState(false);

  const biblia = dados.data?.biblia ?? null;
  const secoes = biblia?.secoes ?? [];

  if (historiaId !== undefined && dados.isError) return <Faixa tom="erro" titulo={t.naoAchei} />;
  if (historiaId !== undefined && !dados.data) return <p aria-busy="true">{t.carregando}</p>;

  const versaoAprovada = dados.data?.versaoAprovada ?? null;
  const mudouDesdeAprovacao = dados.data?.mudouDesdeAprovacao ?? false;
  const versoes = dados.data?.versoes ?? [];
  const secaoAtiva: SecaoDaBiblia | undefined =
    secoes.find((secao) => secao.id === secaoAtivaId) ?? secoes[0];

  const disponiveis = estadoIA?.modelosDisponiveis ?? ['claude-sonnet'];
  const modeloPadrao =
    modeloEscolhido ??
    (disponiveis.includes('falso') ? 'falso' : undefined) ??
    modeloSugerido ??
    config?.ia.porGrupo.planejamento ??
    disponiveis[0] ??
    'claude-sonnet';

  const trabalhoAtivo =
    historiaId === undefined
      ? undefined
      : (trabalhos ?? []).find(
          (trabalho) =>
            trabalho.historiaId === historiaId &&
            (trabalho.receita === 'gerar_biblia' || trabalho.receita === 'refazer_secao_biblia') &&
            (trabalho.estado === 'rodando' ||
              trabalho.estado === 'na_fila' ||
              trabalho.estado === 'aguardando_decisao'),
        );

  const ultimoTrabalho = dados.data?.trabalhoId
    ? (trabalhos ?? []).find((trabalho) => trabalho.id === dados.data?.trabalhoId)
    : undefined;
  const erroDoTrabalho =
    !trabalhoAtivo && ultimoTrabalho?.estado === 'falhou'
      ? ultimoTrabalho.erro?.mensagem
      : undefined;

  const legendaDaVersao = !biblia
    ? null
    : mudouDesdeAprovacao && versaoAprovada !== null
      ? t.versaoMudou(biblia.versao, versaoAprovada)
      : versaoAprovada !== null
        ? t.versaoAprovada(biblia.versao)
        : t.versaoNaoAprovada(biblia.versao);

  const precisaAprovar = biblia !== null && (versaoAprovada === null || mudouDesdeAprovacao);

  const gerar = () => {
    void (async () => {
      const alvoId = historiaId ?? (await aoGarantirHistoria?.());
      if (!alvoId) return;
      await acoes.gerar.mutateAsync({ modelo: modeloPadrao, historiaId: alvoId });
    })().catch((erro: unknown) =>
      avisar({ texto: erro instanceof Error ? erro.message : t.erroAoGerar }),
    );
  };

  const aprovar = () => {
    void acoes.aprovar
      .mutateAsync()
      .then(() => {
        setConflito(false);
        avisar({ texto: t.aprovada });
      })
      .catch((erro: unknown) =>
        avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar }),
      );
  };

  const confirmarRefazerSecao = () => {
    if (!secaoAtiva) return;
    const textoInstrucao = instrucao.trim();
    void acoes.refazerSecao
      .mutateAsync({
        secaoId: secaoAtiva.id,
        ...(textoInstrucao ? { instrucao: textoInstrucao } : {}),
        modelo: modeloPadrao,
      })
      .then(() => {
        setRefazendoAberto(false);
        setInstrucao('');
      })
      .catch((erro: unknown) =>
        avisar({ texto: erro instanceof Error ? erro.message : t.erroAoGerar }),
      );
  };

  const adicionarItem = () => {
    if (!secaoAtiva) return;
    void acoes.adicionarItem
      .mutateAsync({ secaoId: secaoAtiva.id, texto: '', origem: 'eu' })
      .catch((erro: unknown) =>
        avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar }),
      );
  };

  const removerItem = async (secaoId: IdDaSecaoDaBiblia, item: ItemDaBiblia) => {
    try {
      await acoes.removerItem.mutateAsync(item.id);
      avisar({
        texto: t.itemRemovido,
        acao: {
          rotulo: t.desfazer,
          aoClicar: () => {
            void acoes.adicionarItem.mutateAsync({
              secaoId,
              texto: item.texto,
              origem: item.origem,
            });
          },
        },
      });
    } catch (erro) {
      avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar });
    }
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

  const travadosNaSecao = secaoAtiva ? secaoAtiva.itens.filter((i) => i.travado).length : 0;

  return (
    <div className={embutida ? estilos.embutida : estilos.conteudo}>
      <header className={estilos.topo}>
        <div className={estilos.cabecalhoTexto}>
          {embutida ? (
            <h2 className={estilos.subtitulo}>{titulo}</h2>
          ) : (
            <TituloDeTela>{titulo}</TituloDeTela>
          )}
          {dica ? <p className={estilos.legenda}>{dica}</p> : null}
          {legendaDaVersao ? <p className={estilos.legenda}>{legendaDaVersao}</p> : null}
        </div>
        {biblia ? (
          <div className={estilos.acoesDoTopo}>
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
            {precisaAprovar ? (
              <Botao
                variante={embutida ? 'normal' : 'principal'}
                disabled={acoes.aprovar.isPending || trabalhoAtivo !== undefined}
                onClick={aprovar}
              >
                {versaoAprovada !== null ? t.aprovarDeNovo : t.aprovar}
              </Botao>
            ) : null}
          </div>
        ) : null}
      </header>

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

      {mudouDesdeAprovacao ? <Faixa tom="alerta" titulo={t.faixaMudou} /> : null}
      {erroDoTrabalho ? <Faixa tom="erro" titulo={erroDoTrabalho} /> : null}

      {trabalhoAtivo ? (
        <Faixa
          tom="alerta"
          titulo={trabalhoAtivo.receita === 'refazer_secao_biblia' ? t.refazendoSecao : t.gerando}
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

      {!biblia ? (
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
                {trabalhoAtivo || acoes.gerar.isPending ? t.gerando : (rotuloGerar ?? t.gerar)}
              </Botao>
            </div>
          }
        >
          <strong>{`${t.vazioTitulo}.`}</strong> {textoVazio ?? t.vazioTexto}
        </Vazio>
      ) : (
        <div className={estilos.layout}>
          <nav className={estilos.indice} aria-label={t.secoes}>
            {secoes.map((secao) => {
              const travados = secao.itens.filter((i) => i.travado).length;
              const ativa = secao.id === secaoAtiva?.id;
              return (
                <button
                  key={secao.id}
                  type="button"
                  className={estilos.indiceItem}
                  aria-current={ativa ? 'true' : undefined}
                  onClick={() => {
                    setSecaoAtivaId(secao.id);
                    setRefazendoAberto(false);
                  }}
                >
                  <span>{secao.titulo}</span>
                  <span className={estilos.indiceContagem}>
                    {travados > 0 ? <Lock size={12} strokeWidth={1.5} aria-hidden="true" /> : null}
                    {secao.itens.length}
                  </span>
                </button>
              );
            })}
          </nav>

          {secaoAtiva ? (
            <section className={estilos.painelSecao} aria-labelledby={`secao-${secaoAtiva.id}`}>
              <div className={estilos.topoSecao}>
                <div>
                  <h2 id={`secao-${secaoAtiva.id}`} className={estilos.tituloSecao}>
                    {secaoAtiva.titulo}
                  </h2>
                  {travadosNaSecao > 0 ? (
                    <p className={estilos.legenda}>{t.contagemTravados(travadosNaSecao)}</p>
                  ) : null}
                </div>
                <Botao
                  variante="normal"
                  disabled={trabalhoAtivo !== undefined}
                  onClick={() => setRefazendoAberto((aberto) => !aberto)}
                >
                  <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
                  {t.refazerSecao}
                </Botao>
              </div>

              {refazendoAberto ? (
                <div className={estilos.formRefazer}>
                  <AreaDeTexto
                    rotulo={t.instrucaoDaSecao}
                    placeholder={t.instrucaoExemplo}
                    value={instrucao}
                    rows={2}
                    onChange={(evento) => setInstrucao(evento.target.value)}
                    {...(travadosNaSecao > 0
                      ? { dica: t.itensTravadosPreservados(travadosNaSecao) }
                      : {})}
                  />
                  <div className={estilos.botoesLinha}>
                    <Botao
                      variante="normal"
                      disabled={acoes.refazerSecao.isPending}
                      onClick={confirmarRefazerSecao}
                    >
                      {t.confirmarRefazer}
                    </Botao>
                    <Botao variante="discreto" onClick={() => setRefazendoAberto(false)}>
                      {t.fechar}
                    </Botao>
                  </div>
                </div>
              ) : null}

              {secaoAtiva.itens.length === 0 ? (
                <p className={estilos.legenda}>{t.semItens}</p>
              ) : (
                <ul className={estilos.listaItens}>
                  {secaoAtiva.itens.map((item) => (
                    <CartaoDeItem
                      key={item.id}
                      item={item}
                      versaoAtual={biblia.versao}
                      onConflito={() => setConflito(true)}
                      aoEditar={async (mudanca) => {
                        await acoes.editarItem.mutateAsync({ itemId: item.id, mudanca });
                      }}
                      aoTravar={async (travado) => {
                        await acoes.editarItem.mutateAsync({
                          itemId: item.id,
                          mudanca: { travado },
                        });
                        avisar({
                          texto: travado ? t.itemTravadoAviso : t.itemDestravadoAviso,
                        });
                      }}
                      aoRemover={() => removerItem(secaoAtiva.id, item)}
                    />
                  ))}
                </ul>
              )}

              <div className={estilos.rodapeSecao}>
                <Botao variante="normal" onClick={adicionarItem}>
                  <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                  {t.adicionarItem}
                </Botao>
                <p className={estilos.dicaArquivo}>{t.arquivoMd}</p>
              </div>
            </section>
          ) : null}
        </div>
      )}

      {versoesAberto ? (
        <Dialogo aoFechar={() => setVersoesAberto(false)} titulo={t.versoes}>
          {versoes.length === 0 ? (
            <p className={estilos.legenda}>{t.versoesVazio}</p>
          ) : (
            <ul className={estilos.versoesLista}>
              {versoes.map((versao) => {
                const ehAtual = biblia?.versao === versao.versao;
                const ehAprovada = versaoAprovada === versao.versao;
                const data = new Date(versao.alteradaEm ?? versao.geradaEm).toLocaleString(
                  'pt-BR',
                  {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  },
                );
                return (
                  <li key={versao.versao} className={estilos.versaoLinha}>
                    <div className={estilos.versaoInfo}>
                      <div className={estilos.versaoTitulo}>
                        <span>{t.versaoItem(versao.versao)}</span>
                        {ehAtual ? <span className={estilos.selo}>{t.versaoAtualSelo}</span> : null}
                        {ehAprovada ? (
                          <span className={`${estilos.selo} ${estilos.seloAprovada}`}>
                            {t.versaoAprovadaSelo}
                          </span>
                        ) : null}
                      </div>
                      <span className={estilos.legenda}>
                        {versao.motivo ? `${t.motivos[versao.motivo]} · ` : ''}
                        {data}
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

/**
 * Modo surpresa: as surpresas planejadas aparecem sem o conteúdo ("Uma surpresa planejada para o
 * capítulo 9") até o capítulo delas ser escrito; depois disso a tela mostra o que era.
 */
function Surpresas({ historia }: { historia: Historia }) {
  const lista = historia.acontecimentos.filter((item) => item.oculto === true);
  if (lista.length === 0) return null;
  const serie = historia.tipo === 'serie';
  const total = serie ? (historia.serie?.capitulosPlanejados ?? 1) : 1;
  const s = t.surpresas;
  return (
    <section
      className={`${estilos.painelSecao} ${estilos.surpresas}`}
      aria-labelledby="biblia-surpresas"
    >
      <h2 id="biblia-surpresas" className={estilos.tituloSecao}>
        {s.titulo}
      </h2>
      <p className={estilos.dicaArquivo}>{s.dica}</p>
      <ul className={estilos.listaItens}>
        {lista.map((item) => {
          const capitulo = capituloDoAcontecimento(item.momento, total);
          const revelada = historia.progresso.capitulosEscritos >= capitulo;
          const onde = serie
            ? s.escondida(capitulo)
            : s.escondidaNoConto(
                { comeco: 'o começo', meio: 'o meio', fim: 'o fim' }[
                  typeof item.momento === 'string' ? item.momento : 'meio'
                ],
              );
          return (
            <li key={item.id} className={estilos.item}>
              {revelada ? (
                <>
                  <p>{item.descricao}</p>
                  <span className={estilos.dicaArquivo}>
                    {serie ? s.revelada(capitulo) : s.reveladaNoConto}
                  </span>
                </>
              ) : (
                <p>{onde}</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Tela da bíblia da história (05_interface.md, seção 7.3). */
export function Biblia() {
  const { id } = useParams();
  const historia = useHistoria(id);

  if (historia.isError) return <Faixa tom="erro" titulo={t.naoAchei} />;
  if (!historia.data) return <p aria-busy="true">{t.carregando}</p>;

  const h = historia.data;
  return (
    <div className={estilos.tela}>
      <Link className={estilos.voltar} to={`/historia/${h.id}`}>
        <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
        {t.voltar}
      </Link>
      <PainelDaBiblia
        historiaId={h.id}
        {...(h.ia?.planejamento ? { modeloSugerido: h.ia.planejamento } : {})}
        titulo={t.titulo(tituloDe(h))}
      />
      <Surpresas historia={h} />
    </div>
  );
}
