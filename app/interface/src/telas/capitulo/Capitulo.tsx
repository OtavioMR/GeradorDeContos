import {
  TAMANHOS,
  cenasDoTamanho,
  modeloPorId,
  palavrasAlvoDoTamanho,
  tamanhoDoCapitulo,
  type CapituloInfo,
  type Historia,
  type RespostaDeCapitulo,
  type Trabalho,
} from '@gc/compartilhado';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { Leitor, type MarcacaoDoTexto } from '../../componentes/Leitor.tsx';
import { TextoAoVivo } from '../../componentes/TextoAoVivo.tsx';
import {
  guardarPosicaoDeLeitura,
  montarTextoDoTrabalho,
  useAcoesDoCapitulo,
  useCapitulo,
  useRaioX,
  useTextosDoTrabalho,
} from '../../dados/capitulos.ts';
import { useAcaoDeTrabalho, useConfig, useTrabalhos } from '../../dados/consultas.ts';
import { useHistoria } from '../../dados/historias.ts';
import { useMapa } from '../../dados/mapa.ts';
import { textos } from '../../textos/pt-BR.ts';
import { formatarDia } from '../../utilidades/formatar.ts';
import { NaoEncontrada } from '../naoEncontrada/NaoEncontrada.tsx';
import { AjustesDeAparencia } from '../configuracoes/AjustesDeAparencia.tsx';
import { AcoesDaLeitura } from './AcoesDaLeitura.tsx';
import { AntesDeEscrever } from './AntesDeEscrever.tsx';
import { BarraDeEscrita, cenaDoTrabalho } from './BarraDeEscrita.tsx';
import { GuardarComoPreferencia } from './GuardarComoPreferencia.tsx';
import { IndiceDeCapitulos } from './IndiceDeCapitulos.tsx';
import { MenuDeSelecao } from './MenuDeSelecao.tsx';
import { PainelDeRevisao } from './PainelDeRevisao.tsx';
import { useAvisoDeCapituloPronto } from './avisos.ts';
import estilos from './Capitulo.module.css';

const t = textos.capitulo;
const ta = textos.ajustes;
const Editor = lazy(() => import('./Editor.tsx'));
const MUDANCAS = new Set(['mudar_algo', 'ajuste_rapido']);
const COM_VERSAO_NOVA = new Set([
  'mudar_algo',
  'ajuste_rapido',
  'refeito',
  'revisao_aplicada',
  'trecho_reescrito',
]);
/** Só pergunta sobre uma mudança que acabou de terminar (meia hora), não sobre as antigas. */
const recente = (terminadoEm: string | undefined): boolean =>
  terminadoEm !== undefined && Date.now() - new Date(terminadoEm).getTime() < 30 * 60_000;
const ATIVOS = new Set(['na_fila', 'rodando', 'aguardando_decisao']);
const PARADOS = new Set(['pausado', 'interrompido', 'falhou', 'cancelado']);

/** Por que o capítulo parou, em palavras (05_interface.md, seção 9.4). */
function motivoDaParada(trabalho: Trabalho | undefined): string {
  const m = t.incompleto.motivos;
  if (!trabalho) return m.generico;
  if (trabalho.estado === 'falhou') {
    const codigo = trabalho.erro?.codigo;
    const mensagens = textos.erros.ia as Record<string, string>;
    return (codigo && mensagens[codigo]) || m.falhou;
  }
  const porEstado: Record<string, string> = {
    cancelado: m.cancelado,
    pausado: m.pausado,
    interrompido: m.interrompido,
  };
  return porEstado[trabalho.estado] ?? m.generico;
}

function nomeDaIa(info: CapituloInfo): string | undefined {
  const modelo = info.versoes.find((versao) => versao.numero === info.versaoAtual)?.ia?.modelo;
  return modelo ? (modeloPorId(modelo)?.nome ?? modelo) : undefined;
}

const chaveDeDeixarAssim = (historia: string, numero: number, versao: number) =>
  `gc:deixou-assim:${historia}:${numero}:${versao}`;

/** O capítulo abaixo do mínimo do tamanho (85%, 04_ia.md seção 11.2): pergunta se acrescenta uma cena. */
function FaixaDeCapituloCurto({
  historia,
  info,
  numero,
}: {
  historia: Historia;
  info: CapituloInfo;
  numero: number;
}) {
  const acoes = useAcoesDoCapitulo(historia.id, numero);
  const chave = chaveDeDeixarAssim(historia.id, numero, info.versaoAtual);
  const [dispensada, setDispensada] = useState(() => localStorage.getItem(chave) === '1');
  const tamanho = info.tamanho ?? tamanhoDoCapitulo(historia, numero);
  if (dispensada || info.situacao !== 'pronto' || tamanho.tipo === 'curto') return null;
  const minimo =
    tamanho.tipo === 'personalizado'
      ? palavrasAlvoDoTamanho(tamanho)
      : TAMANHOS[tamanho.tipo].minimo;
  if (info.palavras >= minimo * 0.85) return null;
  const nome =
    tamanho.tipo === 'personalizado'
      ? textos.novoConto.tamanho.personalizado
      : TAMANHOS[tamanho.tipo].rotulo;
  return (
    <Faixa titulo={t.lendo.curtoTitulo(info.palavras, nome.toLocaleLowerCase('pt-BR'))}>
      <span className={estilos.acoesDaFaixa}>
        <Botao ocupado={acoes.continuar.isPending} onClick={() => acoes.continuar.mutate({})}>
          {acoes.continuar.isPending ? t.lendo.acrescentando : t.lendo.acrescentar}
        </Botao>
        <Botao
          variante="discreto"
          onClick={() => {
            localStorage.setItem(chave, '1');
            setDispensada(true);
          }}
        >
          {t.lendo.deixarAssim}
        </Botao>
      </span>
    </Faixa>
  );
}

/** Depois de um ajuste: "Versão 3 criada", com a anterior à mão. */
function FaixaDeVersaoNova({
  historiaId,
  numero,
  info,
}: {
  historiaId: string;
  numero: number;
  info: CapituloInfo;
}) {
  const acoes = useAcoesDoCapitulo(historiaId, numero);
  const navegar = useNavigate();
  const chave = `gc:versao-vista:${historiaId}:${numero}:${info.versaoAtual}`;
  const [fechada, setFechada] = useState<string | undefined>(undefined);
  const motivo = info.versoes.find((v) => v.numero === info.versaoAtual)?.motivo;
  if (!motivo || !COM_VERSAO_NOVA.has(motivo) || info.versaoAtual < 2) return null;
  if (fechada === chave || localStorage.getItem(chave) === '1') return null;
  const anterior = info.versaoAtual - 1;
  return (
    <Faixa titulo={ta.criada(info.versaoAtual)}>
      <span className={estilos.acoesDaFaixa}>
        <Botao
          onClick={() =>
            void navegar(`/historia/${historiaId}/capitulo/${numero}/versoes?v=${anterior}`)
          }
        >
          {ta.verAnterior}
        </Botao>
        <Botao
          ocupado={acoes.usarVersao.isPending}
          onClick={() => acoes.usarVersao.mutate(anterior)}
        >
          {ta.desfazer}
        </Botao>
        <Botao
          variante="discreto"
          onClick={() => {
            localStorage.setItem(chave, '1');
            setFechada(chave);
          }}
        >
          {ta.fechar}
        </Botao>
      </span>
    </Faixa>
  );
}

/** A barra de cima da leitura: índice (séries), raio-x e revisão, aparência, editar e versões. */
function FerramentasDaLeitura({
  versoes,
  aoEditar,
  aoAbrirIndice,
  aoAlternarRevisao,
  revisaoAberta,
  avisosAbertos,
}: {
  versoes: string;
  aoEditar: (() => void) | undefined;
  aoAbrirIndice?: (() => void) | undefined;
  aoAlternarRevisao?: (() => void) | undefined;
  revisaoAberta?: boolean;
  avisosAbertos?: number;
}) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <div className={estilos.ferramentas}>
        {aoAbrirIndice ? (
          <Botao variante="discreto" onClick={aoAbrirIndice}>
            {t.indice.botao}
          </Botao>
        ) : null}
        {aoAlternarRevisao ? (
          <Botao variante="discreto" aria-expanded={revisaoAberta} onClick={aoAlternarRevisao}>
            {avisosAbertos && avisosAbertos > 0
              ? textos.revisao.botaoComAvisos(avisosAbertos)
              : textos.revisao.botao}
          </Botao>
        ) : null}
        <Botao
          variante="discreto"
          aria-label={ta.aparenciaRotulo}
          aria-expanded={aberta}
          onClick={() => setAberta(!aberta)}
        >
          {ta.aparencia}
        </Botao>
        {aoEditar ? (
          <Botao variante="discreto" onClick={aoEditar}>
            {ta.editar}
          </Botao>
        ) : null}
        <Link to={versoes}>{ta.versoes}</Link>
      </div>
      {aberta ? <AjustesDeAparencia /> : null}
    </>
  );
}

/** Guarda a posição de leitura enquanto rolo, e volta a ela ao abrir (para "continuar de onde parei"). */
function usePosicaoDeLeitura(historia: Historia, numero: number, ligado: boolean): void {
  const restaurou = useRef(false);
  useEffect(() => {
    if (!ligado) return;
    const guardada = historia.ultimaLeitura;
    if (!restaurou.current && guardada?.capitulo === numero && guardada.posicao > 0) {
      const alvo = guardada.posicao * (document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: alvo });
    }
    restaurou.current = true;

    let espera: ReturnType<typeof setTimeout> | undefined;
    const guardar = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total <= 0) return;
      void guardarPosicaoDeLeitura(historia.id, numero, window.scrollY / total).catch(
        () => undefined,
      );
    };
    const aoRolar = () => {
      clearTimeout(espera);
      espera = setTimeout(guardar, 800);
    };
    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => {
      window.removeEventListener('scroll', aoRolar);
      clearTimeout(espera);
    };
    // Só a história e o capítulo decidem; a posição guardada é lida uma vez, ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historia.id, numero, ligado]);
}

function Corpo({
  historia,
  numero,
  dados,
}: {
  historia: Historia;
  numero: number;
  dados: RespostaDeCapitulo;
}) {
  const navegar = useNavigate();
  const trabalhos = useTrabalhos();
  const acaoDeTrabalho = useAcaoDeTrabalho();
  const acoes = useAcoesDoCapitulo(historia.id, numero);
  const mapaDados = useMapa(historia.tipo === 'serie' ? historia.id : undefined);
  const trabalho = trabalhos.data?.find((item) => item.id === dados.trabalhoId);
  const ativo = trabalho !== undefined && ATIVOS.has(trabalho.estado);
  const revisando = trabalho?.receita === 'revisar_capitulo' && ativo;
  const ajustandoTrecho = trabalho?.receita === 'reescrever_trecho';
  const reescrevendo = ajustandoTrecho && ativo;
  const config = useConfig();
  const soPlano = trabalho?.parametros.soPlano === true;
  const aoVivo = useTextosDoTrabalho(
    trabalho?.id,
    ativo && !soPlano && !revisando && !reescrevendo,
  );
  const info = dados.capitulo;
  const [editando, setEditando] = useState(false);
  const [indiceAberto, setIndiceAberto] = useState(false);
  const [revisaoAberta, setRevisaoAberta] = useState(false);
  const [marcacaoFocada, setMarcacaoFocada] = useState<string | undefined>(undefined);
  const [palavraDestacada, setPalavraDestacada] = useState<string | undefined>(undefined);
  const indiceDaMarcacao = useRef<{ id: string; pos: number }>({ id: '', pos: -1 });
  const [descartada, setDescartada] = useState<string | undefined>(undefined);
  const mudanca = trabalho !== undefined && MUDANCAS.has(trabalho.receita);
  const podeEditar = info?.situacao === 'pronto' && (!ativo || revisando) && !reescrevendo;
  const raioXConsulta = useRaioX(
    historia.id,
    numero,
    Boolean(info && info.situacao !== 'incompleto' && revisaoAberta && !editando),
    info?.versaoAtual,
  );
  const revisaoAvisos = useMemo(() => dados.revisaoAvisos ?? [], [dados.revisaoAvisos]);
  const avisosAbertos = revisaoAvisos.filter((a) => a.estado === 'aberto').length;

  const marcacoes = useMemo<MarcacaoDoTexto[]>(() => {
    if (!revisaoAberta || editando) return [];
    const lista: MarcacaoDoTexto[] = [];
    for (const aviso of revisaoAvisos) {
      if (aviso.estado !== 'aberto' || aviso.ocorrencias === 0) continue;
      lista.push({
        id: `aviso-${aviso.id}`,
        trecho: aviso.trecho,
        tipo: 'aviso',
        gravidade: aviso.gravidade,
      });
    }
    const rx = raioXConsulta.data?.raioX;
    if (rx) {
      for (const frase of rx.frasesRepetidas) {
        lista.push({
          id: `frase-${frase.frase}`,
          trecho: frase.frase,
          tipo: 'repeticao',
          caseInsensitive: true,
          palavraInteira: true,
        });
      }
      for (const gesto of rx.gestosRepetidos) {
        for (const exemplo of gesto.exemplos) {
          lista.push({
            id: `gesto-${gesto.gesto}`,
            trecho: exemplo,
            tipo: 'repeticao',
            caseInsensitive: true,
            palavraInteira: true,
          });
        }
      }
      for (const vicio of rx.vicios) {
        lista.push({
          id: `vicio-${vicio.trecho}`,
          trecho: vicio.trecho,
          tipo: 'vicio',
          caseInsensitive: true,
        });
      }
      for (const nome of rx.nomesSuspeitos) {
        lista.push({
          id: `nome-${nome.encontrado}`,
          trecho: nome.encontrado,
          tipo: 'nome',
          palavraInteira: true,
        });
      }
    }
    if (palavraDestacada) {
      lista.push({
        id: `palavra-${palavraDestacada}`,
        trecho: palavraDestacada,
        tipo: 'repeticao',
        caseInsensitive: true,
        palavraInteira: true,
      });
    }
    return lista;
  }, [revisaoAberta, editando, revisaoAvisos, raioXConsulta.data?.raioX, palavraDestacada]);

  const irParaMarcacao = (marcacaoId: string) => {
    setMarcacaoFocada(marcacaoId);
    // Aguarda eventual re-render (ex.: quando uma palavra acaba de ser destacada).
    requestAnimationFrame(() => {
      const seletor = `[data-marcacao-id="${marcacaoId.replaceAll('"', '\\"')}"]`;
      const elementos = document.querySelectorAll<HTMLElement>(seletor);
      if (elementos.length === 0) return;
      const proximo =
        indiceDaMarcacao.current.id === marcacaoId
          ? (indiceDaMarcacao.current.pos + 1) % elementos.length
          : 0;
      indiceDaMarcacao.current = { id: marcacaoId, pos: proximo };
      const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      elementos[proximo]?.scrollIntoView({
        behavior: reduzido ? 'auto' : 'smooth',
        block: 'center',
      });
    });
  };
  const idDaIaDeEscrita = historia.ia?.escrita ?? config.data?.ia.porGrupo.escrita;
  const nomeDaIaDeEscrita = idDaIaDeEscrita
    ? (modeloPorId(idDaIaDeEscrita)?.nome ?? idDaIaDeEscrita)
    : '';
  const ehSerie = historia.tipo === 'serie';
  const totalCapitulos =
    ehSerie && historia.serie
      ? Math.max(historia.serie.capitulosPlanejados, mapaDados.data?.mapa?.capitulos.length ?? 0)
      : 1;
  const proximoCapitulo = ehSerie && numero < totalCapitulos ? numero + 1 : undefined;
  const capMapa = ehSerie
    ? mapaDados.data?.mapa?.capitulos.find((item) => item.numero === numero)
    : undefined;

  // Tecla E: editar; setas ← / → (em séries): capítulo anterior / próximo.
  useEffect(() => {
    if (editando) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement;
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
      if (alvo.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (podeEditar && evento.key.toLowerCase() === 'e') {
        evento.preventDefault();
        setEditando(true);
      } else if (ehSerie && evento.key === 'ArrowLeft' && numero > 1) {
        evento.preventDefault();
        void navegar(`/historia/${historia.id}/capitulo/${numero - 1}`);
      } else if (ehSerie && evento.key === 'ArrowRight' && numero < totalCapitulos) {
        evento.preventDefault();
        void navegar(`/historia/${historia.id}/capitulo/${numero + 1}`);
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [podeEditar, editando, ehSerie, numero, totalCapitulos, historia.id, navegar]);

  // Quando o trabalho muda de estado, o capítulo salvo mudou junto.
  const estadoAnterior = useRef(trabalho?.estado);
  const { refetch } = useCapitulo(historia.id, numero);
  useEffect(() => {
    if (estadoAnterior.current !== trabalho?.estado) {
      estadoAnterior.current = trabalho?.estado;
      void refetch();
    }
  }, [trabalho?.estado, refetch]);

  const textoAoVivo =
    trabalho && ativo && !soPlano && !revisando && !reescrevendo
      ? montarTextoDoTrabalho(trabalho, aoVivo.textos)
      : '';
  useAvisoDeCapituloPronto(
    trabalho && !soPlano && !revisando && !ajustandoTrecho ? trabalho : undefined,
    historia.titulo.trim() || t.semTitulo,
    info?.palavras ?? 0,
  );

  const lendo = info?.situacao === 'pronto' && (!ativo || revisando || reescrevendo);
  usePosicaoDeLeitura(historia, numero, lendo);

  const titulo =
    dados.plano?.titulo || info?.titulo || capMapa?.tituloProvisorio || historia.titulo;
  const nomeDaHistoria = historia.titulo.trim() || t.semTitulo;
  const gaveta =
    ehSerie && indiceAberto ? (
      <IndiceDeCapitulos
        historia={historia}
        atual={numero}
        aoFechar={() => setIndiceAberto(false)}
      />
    ) : null;

  // O cabeçalho é o único h1 da tela.
  const cabecalho = (
    <div className={estilos.barraTopo}>
      <h1 className={estilos.caminho} tabIndex={-1}>
        <Link className={estilos.caminhoLink} to={`/historia/${historia.id}`}>
          {nomeDaHistoria}
        </Link>{' '}
        <span aria-hidden="true">›</span>{' '}
        <span className={estilos.capituloDoCaminho}>{textos.leitor.capitulo(numero)}</span>
      </h1>
      {ehSerie && (!info || info.situacao === 'incompleto' || ativo) ? (
        <Botao variante="discreto" onClick={() => setIndiceAberto(true)}>
          {t.indice.botao}
        </Botao>
      ) : null}
    </div>
  );

  // ---- mudando algo: as cenas afetadas são reescritas ao vivo, destacadas
  if (trabalho && ativo && mudanca) {
    const destaque = new Set(
      trabalho.passos.flatMap((passo) =>
        passo.tarefa === 'reescrever_cena' && passo.modelo ? [passo.numero - 2] : [],
      ),
    );
    return (
      <>
        {cabecalho}
        <div className={estilos.presa}>
          <BarraDeEscrita trabalho={trabalho} capitulo={numero} />
        </div>
        <Leitor numero={numero} titulo={titulo} texto={textoAoVivo} destaque={destaque} />
      </>
    );
  }

  // ---- escrevendo (b)
  if (trabalho && ativo && !soPlano && !revisando && !reescrevendo) {
    const esperandoDecisao = trabalho.estado === 'aguardando_decisao';
    const { atual, total } = cenaDoTrabalho(trabalho);
    const planejando =
      trabalho.passos.find((p) => p.estado === 'rodando')?.tarefa === 'plano_de_cenas';
    const anuncio = planejando
      ? textos.escrevendo.planejando
      : textos.escrevendo.anuncioDaCena(atual, total);
    return (
      <>
        {cabecalho}
        <div className={estilos.presa}>
          <BarraDeEscrita trabalho={trabalho} capitulo={numero} />
        </div>
        {esperandoDecisao ? null : (
          <>
            {textoAoVivo === '' ? (
              <p className={estilos.planejando} role="status">
                {planejando ? textos.escrevendo.planejando : textos.escrevendo.planejandoACena}
              </p>
            ) : null}
            <TextoAoVivo numero={numero} titulo={titulo} texto={textoAoVivo} anuncio={anuncio} />
          </>
        )}
        {esperandoDecisao && textoAoVivo !== '' ? (
          <Leitor numero={numero} titulo={titulo} texto={textoAoVivo} />
        ) : null}
      </>
    );
  }

  // ---- incompleto (e): parou no meio, com texto guardado
  if (info && info.situacao === 'incompleto') {
    const total =
      dados.plano?.cenas.length ??
      cenasDoTamanho(info.tamanho ?? tamanhoDoCapitulo(historia, numero));
    const resumo =
      info.cenas > 0
        ? t.incompleto.titulo(Math.min(info.cenas, total), total)
        : t.incompleto.tituloSemCena;
    const parado = trabalho && PARADOS.has(trabalho.estado) ? trabalho : undefined;
    return (
      <>
        {cabecalho}
        <Faixa titulo={`${resumo}: ${motivoDaParada(parado)}.`}>
          <span className={estilos.acoesDaFaixa}>
            <span>{t.incompleto.salvo}</span>
            <Botao
              variante="principal"
              ocupado={acoes.continuar.isPending}
              onClick={() => acoes.continuar.mutate({})}
            >
              {acoes.continuar.isPending ? t.incompleto.continuando : t.incompleto.continuar}
            </Botao>
          </span>
        </Faixa>
        <Leitor numero={numero} titulo={titulo} texto={dados.texto} />
        {gaveta}
      </>
    );
  }

  // ---- lendo (c)
  if (info && info.situacao !== 'incompleto') {
    const ia = nomeDaIa(info);
    const quando = formatarDia(info.versoes.find((v) => v.numero === info.versaoAtual)?.criadaEm);
    return (
      <>
        {cabecalho}
        {editando ? (
          <Suspense fallback={<p className={estilos.dica}>{t.carregando}</p>}>
            <Editor
              historiaId={historia.id}
              numero={numero}
              titulo={titulo}
              texto={dados.texto}
              aoConcluir={() => {
                void refetch().then(() => setEditando(false));
              }}
            />
          </Suspense>
        ) : (
          <>
            <FerramentasDaLeitura
              versoes={`/historia/${historia.id}/capitulo/${numero}/versoes`}
              aoEditar={() => {
                setRevisaoAberta(false);
                setEditando(true);
              }}
              aoAbrirIndice={ehSerie ? () => setIndiceAberto(true) : undefined}
              aoAlternarRevisao={() => setRevisaoAberta(!revisaoAberta)}
              revisaoAberta={revisaoAberta}
              avisosAbertos={avisosAbertos}
            />
            {trabalho &&
            mudanca &&
            PARADOS.has(trabalho.estado) &&
            trabalho.estado !== 'cancelado' &&
            descartada !== trabalho.id ? (
              <Faixa tom="alerta" titulo={ta.mudancaParou(motivoDaParada(trabalho))}>
                <span className={estilos.acoesDaFaixa}>
                  <Botao
                    variante="principal"
                    ocupado={acaoDeTrabalho.isPending}
                    onClick={() => acaoDeTrabalho.mutate({ acao: 'continuar', id: trabalho.id })}
                  >
                    {t.incompleto.continuar}
                  </Botao>
                  <Botao
                    variante="discreto"
                    onClick={() => {
                      setDescartada(trabalho.id);
                      if (trabalho.estado !== 'falhou') {
                        acaoDeTrabalho.mutate({
                          acao: 'cancelar',
                          id: trabalho.id,
                          guardarTexto: false,
                        });
                      }
                    }}
                  >
                    {ta.descartar}
                  </Botao>
                </span>
              </Faixa>
            ) : null}
            {reescrevendo ? (
              <Faixa titulo={ta.trecho.reescrevendo} />
            ) : trabalho &&
              ajustandoTrecho &&
              PARADOS.has(trabalho.estado) &&
              trabalho.estado !== 'cancelado' &&
              descartada !== trabalho.id ? (
              <Faixa tom="alerta" titulo={ta.trecho.falhou(motivoDaParada(trabalho))}>
                <Botao variante="discreto" onClick={() => setDescartada(trabalho.id)}>
                  {ta.descartar}
                </Botao>
              </Faixa>
            ) : null}
            {trabalho?.receita === 'mudar_algo' &&
            trabalho.estado === 'concluido' &&
            typeof trabalho.parametros.instrucao === 'string' &&
            recente(trabalho.terminadoEm) ? (
              <GuardarComoPreferencia
                key={trabalho.id}
                trabalhoId={trabalho.id}
                historiaId={historia.id}
                pedido={trabalho.parametros.instrucao}
              />
            ) : null}
            <FaixaDeVersaoNova historiaId={historia.id} numero={numero} info={info} />
            <FaixaDeCapituloCurto historia={historia} info={info} numero={numero} />
            <MenuDeSelecao
              nomeDaIA={nomeDaIaDeEscrita}
              ocupado={reescrevendo || acoes.ajustarTrecho.isPending}
              erro={
                acoes.ajustarTrecho.isError
                  ? acoes.ajustarTrecho.error.message || ta.trecho.erro
                  : undefined
              }
              aoPedir={(pedido) => acoes.ajustarTrecho.mutate(pedido)}
            />
            <div className={revisaoAberta ? estilos.gradeComPainel : undefined}>
              <Leitor
                numero={numero}
                titulo={titulo}
                texto={dados.texto}
                marcacoes={marcacoes}
                marcacaoFocada={marcacaoFocada}
              />
              {revisaoAberta ? (
                <PainelDeRevisao
                  historiaId={historia.id}
                  numero={numero}
                  info={info}
                  avisos={revisaoAvisos}
                  revisando={revisando}
                  aoIrParaMarcacao={irParaMarcacao}
                  palavraDestacada={palavraDestacada}
                  aoDestacarPalavra={setPalavraDestacada}
                  aoFechar={() => setRevisaoAberta(false)}
                />
              ) : null}
            </div>
          </>
        )}
        <footer className={estilos.rodapeDaLeitura}>
          <p>
            {t.lendo.resumo(info.palavras, info.cenas)}{' '}
            {ia
              ? quando
                ? t.lendo.escritoPor(ia, quando)
                : t.lendo.escritoPorSemQuando(ia)
              : null}
          </p>
          {editando ? null : (
            <AcoesDaLeitura
              key={info.versaoAtual}
              historiaId={historia.id}
              tipoDaHistoria={historia.tipo}
              numero={numero}
              titulo={titulo}
              texto={dados.texto}
              info={info}
              proximoCapitulo={proximoCapitulo}
            />
          )}
        </footer>
        {gaveta}
      </>
    );
  }

  // ---- antes de escrever (a): sem texto
  const parouSemTexto = trabalho && PARADOS.has(trabalho.estado) && !soPlano ? trabalho : undefined;
  const falhaDoPlano =
    trabalho && soPlano && trabalho.estado === 'falhou' ? motivoDaParada(trabalho) : undefined;
  return (
    <>
      {cabecalho}
      {parouSemTexto ? (
        <Faixa
          tom="alerta"
          titulo={`${t.incompleto.tituloSemCena}: ${motivoDaParada(parouSemTexto)}.`}
        >
          <span className={estilos.acoesDaFaixa}>
            <span>{t.incompleto.semTexto}</span>
            {parouSemTexto.estado !== 'cancelado' ? (
              <Botao
                variante="principal"
                ocupado={acaoDeTrabalho.isPending}
                onClick={() => acaoDeTrabalho.mutate({ acao: 'continuar', id: parouSemTexto.id })}
              >
                {t.incompleto.continuar}
              </Botao>
            ) : null}
          </span>
        </Faixa>
      ) : null}
      <AntesDeEscrever
        historia={historia}
        numero={numero}
        plano={dados.plano}
        planejando={trabalho !== undefined && ativo && soPlano}
        falhaDoPlano={falhaDoPlano}
        aoEscrever={() => undefined}
      />
      {gaveta}
    </>
  );
}

/** A tela de escrita e leitura de um capítulo (05_interface.md, seção 6.5). */
export function Capitulo() {
  const { id, n } = useParams();
  const numero = Number(n);
  const historia = useHistoria(id);
  const capitulo = useCapitulo(id, numero);

  if (!Number.isInteger(numero) || numero < 1) return <NaoEncontrada />;
  if (historia.isError || capitulo.isError) {
    const naoAchou = [historia.error, capitulo.error].some(
      (erro) => (erro as { status?: number } | null)?.status === 404,
    );
    return (
      <div className={estilos.tela}>
        <Faixa tom="erro" titulo={naoAchou ? t.naoEncontrado : t.erroAoCarregar} />
      </div>
    );
  }
  if (!historia.data || !capitulo.data) {
    return (
      <div className={estilos.tela} aria-busy="true">
        <p className={estilos.dica}>{t.carregando}</p>
      </div>
    );
  }
  return (
    <div className={estilos.telaLarga}>
      <Corpo key={numero} historia={historia.data} numero={numero} dados={capitulo.data} />
    </div>
  );
}
