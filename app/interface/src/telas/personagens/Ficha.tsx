import {
  PARTES_DA_FICHA,
  ROTULOS_DAS_PARTES,
  camposDaParte,
  camposParaRevisar,
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  MAX_EXEMPLOS_DE_FALA,
  ResumoDoPersonagem,
  iniciaisDoPersonagem,
  modeloPorId,
  nomeDoPersonagem,
  valorDaDecisao,
  type CampoDaFicha as CampoDoCatalogo,
  type Historia,
  type Personagem,
} from '@gc/compartilhado';
import { Link, useNavigate, useParams } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Alternador } from '../../componentes/Alternador.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { CampoDaFicha } from '../../componentes/CampoDaFicha.tsx';
import type { DecisaoDeCampo } from '../../componentes/CampoDaHistoria.tsx';
import { AreaDeTexto, CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { Menu } from '../../componentes/Menu.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { useConfig } from '../../dados/consultas.ts';
import { useHistoria, useHistorias } from '../../dados/historias.ts';
import {
  mudarCopia,
  mudarPersonagem,
  useAcoesDePersonagem,
  useCopia,
  usePersonagem,
  usePersonagens,
} from '../../dados/personagens.ts';
import { executarTarefa } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import { tituloDe } from '../historia/situacao.ts';
import estilos from './Personagens.module.css';
import { Relacoes } from './Relacoes.tsx';
import { Selo } from './Selo.tsx';
import { useFicha } from './useFicha.ts';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ExemplosDeFala, TestarAVoz } from './Voz.tsx';
import { novoId } from '../../utilidades/novoId.ts';

const t = textos.personagens.ficha;

const PARTE_DAS_RELACOES = 'relacoes';
const PARTE_NESTA_HISTORIA = 'nesta-historia';

/**
 * A ficha de um personagem. Serve à galeria (`/personagens/:personagemId`) e à cópia dele numa
 * história (`/historia/:id/elenco/:personagemId`), que muda sozinha. Abre sempre do servidor e
 * guarda a sua própria cópia enquanto eu edito.
 */
export function Ficha() {
  const { id: historiaId, personagemId } = useParams();
  const daGaleria = usePersonagem(historiaId ? undefined : personagemId);
  const daCopia = useCopia(historiaId, personagemId);
  const historia = useHistoria(historiaId);
  const consulta = historiaId ? daCopia : daGaleria;
  const dados = consulta.data;

  const voltar = (
    <Link className={estilos.ligacao} to={historiaId ? `/historia/${historiaId}` : '/personagens'}>
      {t.voltar}
    </Link>
  );
  if (consulta.isError)
    return (
      <Faixa tom="erro" titulo={t.naoAchei}>
        {voltar}
      </Faixa>
    );
  if (!dados || !personagemId || (historiaId && !historia.data)) {
    return <p aria-busy="true">{t.carregando}</p>;
  }

  return (
    <FichaAberta
      key={`${historiaId ?? ''}/${personagemId}`}
      inicial={dados}
      historia={historia.data}
      historiasDoPersonagem={daGaleria.data?.historias.map((h) => h.id) ?? []}
    />
  );
}

function FichaAberta({
  inicial,
  historia,
  historiasDoPersonagem,
}: {
  inicial: Personagem;
  /** Quando é a cópia: a história a que ela pertence. */
  historia: Historia | undefined;
  /** Quando é a da galeria: as histórias que já têm a cópia dele. */
  historiasDoPersonagem: string[];
}) {
  const navegar = useNavigate();
  const avisar = useAvisos();
  const config = useConfig();
  const galeria = usePersonagens();
  const historias = useHistorias();
  const acoes = useAcoesDePersonagem();
  const [menuAberto, setMenuAberto] = useState(false);
  const [usarAberto, setUsarAberto] = useState(false);
  const [resumindo, setResumindo] = useState(false);
  const resumoEmCurso = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => resumoEmCurso.current?.abort(), []);

  const { id } = inicial;
  const historiaId = historia?.id;
  const ficha = useFicha(inicial, (mudanca) =>
    historiaId ? mudarCopia(historiaId, id, mudanca) : mudarPersonagem(id, mudanca),
  );
  const { dados, estado, controlador } = ficha;

  const idDaIA = config.data?.ia.porGrupo.leves;
  const nomeDaIA = (idDaIA ? modeloPorId(idDaIA)?.nome : undefined) ?? '…';
  const nome = nomeDoPersonagem(dados);
  const paraRevisar = camposParaRevisar(dados);
  const primeiraCor =
    historia?.capa.cor ?? galeria.data?.find((p) => p.id === id)?.historias[0]?.cor;
  const falhou = () => avisar({ texto: textos.personagens.erro });

  const resumirComIa = async () => {
    const meu = new AbortController();
    resumoEmCurso.current = meu;
    setResumindo(true);
    try {
      await controlador.salvarAgora();
      const resposta = await executarTarefa(
        { tarefa: 'resumir_personagem', historiaId, parametros: { personagemId: id } },
        ResumoDoPersonagem,
        meu.signal,
      );
      if (!meu.signal.aborted) controlador.mudarResumo(resposta.resumo, true);
    } catch (falha) {
      if (!meu.signal.aborted) {
        avisar({ texto: falha instanceof Error ? falha.message : textos.personagens.erro });
      }
    } finally {
      if (!meu.signal.aborted) setResumindo(false);
    }
  };

  const sugerir = async (campo: CampoDoCatalogo, evitar: string[]) => {
    // O servidor lê a ficha do disco: o que ainda está pendente precisa ir antes.
    await controlador.salvarAgora();
    const resposta = await executarTarefa(
      {
        tarefa: 'sugerir_opcoes',
        historiaId,
        parametros: { personagemId: id, campo: campo.id, evitar },
      },
      esquemaDeSugestoes(campo),
    );
    return resposta.opcoes;
  };

  const decidir = async (campo: CampoDoCatalogo): Promise<DecisaoDeCampo | undefined> => {
    await controlador.salvarAgora();
    const resposta = (await executarTarefa(
      {
        tarefa: 'decidir_por_mim',
        historiaId,
        parametros: { personagemId: id, campos: [campo.id] },
      },
      esquemaDeDecisoes([campo]),
    )) as { decisoes: Record<string, { valor: unknown; justificativa: string }> };
    const decisao = resposta.decisoes[campo.id];
    if (!decisao) return undefined;
    return { valor: valorDaDecisao(decisao.valor), justificativa: decisao.justificativa };
  };

  const marcarTudoComoRevisado = () =>
    controlador.mudarCampos(
      Object.fromEntries(
        paraRevisar.map((campo) => [
          campo.id,
          { valor: dados.campos[campo.id]?.valor ?? '', origem: 'eu' as const },
        ]),
      ),
      true,
    );

  const irPara = (parte: string) => (evento: MouseEvent) => {
    evento.preventDefault();
    const alvo = document.getElementById(`parte-${parte}`);
    alvo?.scrollIntoView({ block: 'start' });
    alvo?.querySelector<HTMLElement>('h2')?.focus();
  };

  const paraALixeira = () => {
    controlador.abandonar();
    void acoes.paraALixeira.mutateAsync(id).then(({ id: naLixeira }) => {
      avisar({
        texto: t.movido,
        acao: {
          rotulo: t.desfazer,
          aoClicar: () => void acoes.restaurar.mutateAsync(naLixeira).catch(falhou),
        },
      });
      void navegar('/personagens');
    }, falhou);
  };

  const tirarDaHistoria = () => {
    if (!historiaId) return;
    controlador.abandonar();
    void acoes.tirarDaHistoria
      .mutateAsync({ historiaId, personagemId: id })
      .then(({ id: naLixeira }) => {
        avisar({
          texto: t.tiradoDaHistoria,
          acao: {
            rotulo: t.desfazer,
            aoClicar: () => void acoes.restaurar.mutateAsync(naLixeira).catch(falhou),
          },
        });
        void navegar(`/historia/${historiaId}`);
      }, falhou);
  };

  const copiarPara = async (destino: Historia) => {
    await controlador.salvarAgora();
    try {
      await acoes.copiarParaAHistoria.mutateAsync({ historiaId: destino.id, personagemId: id });
      avisar({
        texto: t.copiado(tituloDe(destino)),
        acao: {
          rotulo: t.abrirNaHistoria,
          aoClicar: () => void navegar(`/historia/${destino.id}`),
        },
      });
    } catch (falha) {
      avisar({ texto: falha instanceof Error ? falha.message : textos.personagens.erro });
    }
  };

  const destinos = (historias.data ?? []).filter((destino) => !destino.arquivada);
  const itensDoUsar =
    destinos.length === 0
      ? [{ rotulo: t.semHistorias, desabilitado: true, aoEscolher: () => undefined }]
      : destinos.map((destino) => {
          const jaTem = historiasDoPersonagem.includes(destino.id);
          return {
            rotulo: tituloDe(destino),
            desabilitado: jaTem,
            ...(jaTem ? { nota: t.jaTemACopia } : {}),
            aoEscolher: () => void copiarPara(destino),
          };
        });

  const partes = [
    ...PARTES_DA_FICHA.map((parte) => ({ id: parte, rotulo: ROTULOS_DAS_PARTES[parte] })),
    { id: PARTE_DAS_RELACOES, rotulo: t.relacoes },
    ...(historia ? [{ id: PARTE_NESTA_HISTORIA, rotulo: t.nestaHistoria }] : []),
  ];

  const estadoDoSalvamento =
    estado === 'erro'
      ? textos.salvamento.naoSalvou
      : textos.salvamento[estado === 'pendente' ? 'pendente' : estado];

  return (
    <div className={estilos.telaDaFicha}>
      <header className={estilos.topoDaFicha}>
        <div className={estilos.identidade}>
          <Selo iniciais={iniciaisDoPersonagem(dados)} cor={primeiraCor} />
          <TituloDeTela>{nome || textos.personagens.semNome}</TituloDeTela>
          <span className={estilos.estado} role="status" data-estado={estado}>
            {estadoDoSalvamento}
          </span>
        </div>
        <div className={estilos.acoesDaFicha}>
          {historia ? null : (
            <Menu
              rotulo={t.historiaMenu}
              aberto={usarAberto}
              aoMudar={setUsarAberto}
              gatilho={t.usarNumaHistoria}
              itens={itensDoUsar}
            />
          )}
          <Menu
            rotulo={t.menu(nome || textos.personagens.semNome)}
            aberto={menuAberto}
            aoMudar={setMenuAberto}
            itens={[
              historia
                ? { rotulo: t.tirarDaHistoria, aoEscolher: tirarDaHistoria }
                : { rotulo: t.paraALixeira, aoEscolher: paraALixeira },
            ]}
          />
        </div>
      </header>

      {historia ? (
        <div className={estilos.faixaDaCopia} role="note">
          <p>
            <strong>{t.copiaDe(tituloDe(historia))}</strong> {t.copiaExplicacao}
          </p>
          <Link className={estilos.ligacao} to={`/historia/${historia.id}`}>
            {t.abrirHistoria(tituloDe(historia))}
          </Link>
        </div>
      ) : null}

      {paraRevisar.length > 0 ? (
        <div className={estilos.faixaDeRevisao} role="status">
          <p>{t.iaPreencheu(paraRevisar.length)}</p>
          <Botao onClick={marcarTudoComoRevisado}>{t.marcarTudo}</Botao>
        </div>
      ) : null}

      <div className={estilos.resumoDaFicha}>
        <CampoDeTexto
          rotulo={t.resumo}
          dica={t.resumoDica}
          maxLength={300}
          value={dados.resumo}
          onChange={(evento) => controlador.mudarResumo(evento.target.value, false)}
          onBlur={() => void controlador.salvarAgora()}
        />
        {dados.inspiradoEmMim ? null : (
          <Botao ocupado={resumindo} onClick={() => void resumirComIa()}>
            {resumindo ? t.resumindo : t.resumirComIa}
          </Botao>
        )}
      </div>

      <div className={estilos.corpoDaFicha}>
        <nav className={estilos.indice} aria-label={t.indice}>
          <ul>
            {partes.map((parte) => (
              <li key={parte.id}>
                <a href={`#parte-${parte.id}`} onClick={irPara(parte.id)}>
                  {parte.rotulo}
                  <span className="soParaLeitorDeTela">{`. ${t.irPara(parte.rotulo)}`}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className={estilos.formulario}>
          {PARTES_DA_FICHA.map((parte) => (
            <section key={parte} id={`parte-${parte}`} className={estilos.parte}>
              <h2 tabIndex={-1} className={estilos.tituloDaParte}>
                {ROTULOS_DAS_PARTES[parte]}
              </h2>
              {parte === 'basico' ? (
                <div className={estilos.inspirado}>
                  <Alternador
                    rotulo={t.inspirado}
                    checked={dados.inspiradoEmMim}
                    onChange={(evento) => controlador.mudarInspiradoEmMim(evento.target.checked)}
                  />
                  <p className={estilos.dicaDaParte}>{t.inspiradoDica}</p>
                </div>
              ) : null}
              {camposDaParte(parte).map((campo) => (
                <CampoDaFicha
                  key={campo.id}
                  campo={campo}
                  escolha={dados.campos[campo.id]}
                  nomeDaIA={nomeDaIA}
                  aoMudar={(nova, naHora) => controlador.mudarCampo(campo.id, nova, naHora)}
                  aoSair={() => void controlador.salvarAgora()}
                  {...(dados.inspiradoEmMim
                    ? {}
                    : {
                        sugerir: (evitar: string[]) => sugerir(campo, evitar),
                        decidir: () => decidir(campo),
                      })}
                />
              ))}
              {parte === 'voz' ? (
                <>
                  <ExemplosDeFala
                    exemplos={dados.exemplosDeFala}
                    aoMudar={controlador.mudarExemplosDeFala}
                    aoSair={() => void controlador.salvarAgora()}
                  />
                  <TestarAVoz
                    personagemId={id}
                    historiaId={historiaId}
                    inspiradoEmMim={dados.inspiradoEmMim}
                    cheia={dados.exemplosDeFala.length >= MAX_EXEMPLOS_DE_FALA}
                    salvarAntes={controlador.salvarAgora}
                    aoGuardar={(situacao, texto) =>
                      controlador.mudarExemplosDeFala(
                        [...dados.exemplosDeFala, { id: novoId(), situacao, texto }],
                        true,
                      )
                    }
                  />
                </>
              ) : null}
            </section>
          ))}

          <section id={`parte-${PARTE_DAS_RELACOES}`} className={estilos.parte}>
            <h2 tabIndex={-1} className={estilos.tituloDaParte}>
              {t.relacoes}
            </h2>
            <p className={estilos.dicaDaParte}>{t.relacoesDica}</p>
            <Relacoes
              relacoes={dados.relacoes}
              outros={(galeria.data ?? []).filter((outro) => outro.id !== id)}
              aoMudar={controlador.mudarRelacoes}
              aoSair={() => void controlador.salvarAgora()}
            />
          </section>

          {historia ? (
            <section id={`parte-${PARTE_NESTA_HISTORIA}`} className={estilos.parte}>
              <h2 tabIndex={-1} className={estilos.tituloDaParte}>
                {t.nestaHistoria}
              </h2>
              <p className={estilos.dicaDaParte}>{t.nestaHistoriaDica}</p>
              {(['estadoEmocional', 'oQueSabe', 'oQueEsconde', 'oQueMudou'] as const).map(
                (chave) => (
                  <div key={chave} className={estilos.nesta}>
                    <AreaDeTexto
                      rotulo={t.nesta[chave]}
                      value={dados.nestaHistoria?.[chave] ?? ''}
                      onChange={(evento) =>
                        controlador.mudarNestaHistoria({ [chave]: evento.target.value }, false)
                      }
                      onBlur={() => void controlador.salvarAgora()}
                    />
                  </div>
                ),
              )}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
