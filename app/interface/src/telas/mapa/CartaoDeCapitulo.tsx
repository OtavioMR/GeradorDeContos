import {
  TAMANHOS,
  descreverPalavras,
  type Acontecimento,
  type CapituloPlanejado,
  type MudancaDeCapituloDoMapa,
  type Tamanho,
} from '@gc/compartilhado';
import { GripVertical, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { BotaoIcone } from '../../componentes/BotaoIcone.tsx';
import { AreaDeTexto, CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Menu } from '../../componentes/Menu.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Mapa.module.css';

const t = textos.mapa;
const ESPERA_SALVAMENTO_MS = 800;

const OPCOES_DE_TAMANHO = ['curto', 'normal', 'longo', 'gigante'] as const;

const rotuloDoTamanho = (tamanho: Tamanho): string =>
  tamanho.tipo === 'personalizado' ? descreverPalavras(tamanho) : TAMANHOS[tamanho.tipo].rotulo;

type RascunhoCapitulo = {
  tituloProvisorio: string;
  objetivo: string;
  cenasPrincipais: string[];
  avancoEmocional: string;
  conflito: string;
  final: CapituloPlanejado['final'];
};

const doCapitulo = (cap: CapituloPlanejado): RascunhoCapitulo => ({
  tituloProvisorio: cap.tituloProvisorio,
  objetivo: cap.objetivo,
  cenasPrincipais: [...cap.cenasPrincipais],
  avancoEmocional: cap.avancoEmocional,
  conflito: cap.conflito,
  final: { ...cap.final },
});

export function CartaoDeCapitulo({
  historiaId,
  capitulo,
  indice,
  total,
  tamanhoPadrao,
  acontecimentos,
  versaoAtual,
  podeJuntar,
  podeDividir,
  trabalhoAtivo,
  proximoTravadoOuEscrito,
  anteriorTravadoOuEscrito,
  arrastando,
  alvoDoArraste,
  aoIniciarArraste,
  aoSobreArraste,
  aoSoltarArraste,
  aoEncerrarArraste,
  aoMover,
  aoEditar,
  aoJuntar,
  aoDividir,
  aoRefazer,
  onConflito,
}: {
  historiaId: string;
  capitulo: CapituloPlanejado;
  indice: number;
  total: number;
  tamanhoPadrao: Tamanho;
  acontecimentos: readonly Acontecimento[];
  versaoAtual: number;
  podeJuntar: boolean;
  podeDividir: boolean;
  trabalhoAtivo: boolean;
  anteriorTravadoOuEscrito: boolean;
  proximoTravadoOuEscrito: boolean;
  arrastando: boolean;
  alvoDoArraste: boolean;
  aoIniciarArraste: () => void;
  aoSobreArraste: () => void;
  aoSoltarArraste: () => void;
  aoEncerrarArraste: () => void;
  aoMover: (de: number, para: number) => void;
  aoEditar: (mudanca: MudancaDeCapituloDoMapa) => Promise<void>;
  aoJuntar: () => void;
  aoDividir: () => void;
  aoRefazer: () => void;
  onConflito: () => void;
}) {
  const avisar = useAvisos();
  const [editando, setEditando] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [rascunho, setRascunho] = useState<RascunhoCapitulo>(() => doCapitulo(capitulo));
  const [estado, setEstado] = useState<'parado' | 'salvando' | 'salvo'>('parado');
  const ultimoSalvoRef = useRef<string>(JSON.stringify(doCapitulo(capitulo)));
  const versaoRef = useRef(versaoAtual);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    versaoRef.current = versaoAtual;
  }, [versaoAtual]);

  useEffect(() => {
    const proximo = doCapitulo(capitulo);
    const serializado = JSON.stringify(proximo);
    if (!editando && serializado !== ultimoSalvoRef.current) {
      setRascunho(proximo);
      ultimoSalvoRef.current = serializado;
    }
  }, [capitulo, editando]);

  useEffect(
    () => () => {
      if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const imutavel = capitulo.travado || capitulo.situacao !== 'planejado';
  const podeMoverCima = indice > 0 && !imutavel && !anteriorTravadoOuEscrito;
  const podeMoverBaixo = indice < total - 1 && !imutavel && !proximoTravadoOuEscrito;
  const podeJuntarEste = podeJuntar && indice < total - 1 && !imutavel && !proximoTravadoOuEscrito;
  const podeDividirEste = podeDividir && !imutavel;
  const podeRefazerEste = !imutavel && !trabalhoAtivo;

  const porId = new Map(acontecimentos.map((ac) => [ac.id, ac]));
  const vinculados = capitulo.acontecimentos
    .map((id) => porId.get(id))
    .filter((ac): ac is Acontecimento => ac !== undefined);

  const salvar = async (dados: RascunhoCapitulo) => {
    const serializado = JSON.stringify(dados);
    if (serializado === ultimoSalvoRef.current) return;
    setEstado('salvando');
    try {
      await aoEditar({
        ...dados,
        cenasPrincipais: dados.cenasPrincipais.map((c) => c.trim()).filter(Boolean),
        versaoEsperada: versaoRef.current,
      });
      ultimoSalvoRef.current = serializado;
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

  const agendar = (proximo: RascunhoCapitulo) => {
    setRascunho(proximo);
    setEstado('parado');
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void salvar(proximo);
    }, ESPERA_SALVAMENTO_MS);
  };

  const salvarAgora = () => {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
    void salvar(rascunho);
  };

  const aoTeclarNaAlca = (evento: KeyboardEvent<HTMLButtonElement>) => {
    if (evento.key === 'ArrowUp' && podeMoverCima) {
      evento.preventDefault();
      aoMover(capitulo.numero, capitulo.numero - 1);
    } else if (evento.key === 'ArrowDown' && podeMoverBaixo) {
      evento.preventDefault();
      aoMover(capitulo.numero, capitulo.numero + 1);
    }
  };

  const valorTamanho = capitulo.tamanho?.tipo ?? 'padrao';

  const itensMenu = [
    {
      rotulo: t.moverCima,
      desabilitado: !podeMoverCima,
      aoEscolher: () => aoMover(capitulo.numero, capitulo.numero - 1),
    },
    {
      rotulo: t.moverBaixo,
      desabilitado: !podeMoverBaixo,
      aoEscolher: () => aoMover(capitulo.numero, capitulo.numero + 1),
    },
    {
      rotulo: t.juntarProximo,
      desabilitado: !podeJuntarEste,
      aoEscolher: aoJuntar,
    },
    {
      rotulo: t.dividir,
      desabilitado: !podeDividirEste,
      aoEscolher: aoDividir,
    },
    {
      rotulo: t.refazerCapitulo,
      desabilitado: !podeRefazerEste,
      aoEscolher: aoRefazer,
    },
  ];

  return (
    <li
      id={`mapa-cap-${capitulo.numero}`}
      className={estilos.cartao}
      data-travado={capitulo.travado}
      data-arrastando={arrastando || undefined}
      data-alvo={alvoDoArraste || undefined}
      draggable={!imutavel && !editando}
      onDragStart={(evento) => {
        if (imutavel || editando) {
          evento.preventDefault();
          return;
        }
        evento.dataTransfer.effectAllowed = 'move';
        evento.dataTransfer.setData('text/plain', String(capitulo.numero));
        aoIniciarArraste();
      }}
      onDragOver={(evento) => {
        if (imutavel) return;
        evento.preventDefault();
        evento.dataTransfer.dropEffect = 'move';
        aoSobreArraste();
      }}
      onDrop={(evento) => {
        if (imutavel) return;
        evento.preventDefault();
        aoSoltarArraste();
      }}
      onDragEnd={aoEncerrarArraste}
    >
      <div className={estilos.cartaoTopo}>
        <div className={estilos.cartaoTituloGrupo}>
          <button
            type="button"
            className={estilos.alca}
            disabled={imutavel || total < 2}
            aria-label={t.alcaRotulo(capitulo.numero)}
            onKeyDown={aoTeclarNaAlca}
          >
            <GripVertical size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <span className={estilos.numero}>{capitulo.numero}</span>
          <h3 className={estilos.tituloCapitulo} tabIndex={-1}>
            {capitulo.tituloProvisorio || t.opcaoCapitulo(capitulo.numero)}
          </h3>
        </div>

        <div className={estilos.cartaoControles}>
          <span className={estilos.metaTexto}>{t.situacoes[capitulo.situacao]}</span>
          {capitulo.travado ? (
            <span className={estilos.travadoTexto}>
              <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
              {t.travado}
            </span>
          ) : null}

          <select
            className={estilos.selectSimples}
            aria-label={`${t.tamanho}: ${t.opcaoCapitulo(capitulo.numero)}`}
            value={valorTamanho}
            disabled={capitulo.situacao !== 'planejado'}
            onChange={(evento) => {
              const escolha = evento.target.value;
              const novoTamanho: Tamanho | null =
                escolha === 'padrao'
                  ? null
                  : { tipo: escolha as 'curto' | 'normal' | 'longo' | 'gigante' };
              void aoEditar({ tamanho: novoTamanho, versaoEsperada: versaoRef.current }).catch(
                (erro: unknown) => {
                  avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar });
                },
              );
            }}
          >
            <option value="padrao">{t.tamanhoPadrao(rotuloDoTamanho(tamanhoPadrao))}</option>
            {OPCOES_DE_TAMANHO.map((tipo) => (
              <option key={tipo} value={tipo}>
                {TAMANHOS[tipo].rotulo}
              </option>
            ))}
            {capitulo.tamanho?.tipo === 'personalizado' ? (
              <option value="personalizado">{rotuloDoTamanho(capitulo.tamanho)}</option>
            ) : null}
          </select>

          <Botao
            variante="discreto"
            aria-pressed={capitulo.travado}
            onClick={() =>
              void aoEditar({ travado: !capitulo.travado })
                .then(() =>
                  avisar({
                    texto: capitulo.travado ? t.capituloDestravado : t.capituloTravado,
                  }),
                )
                .catch((erro: unknown) =>
                  avisar({ texto: erro instanceof Error ? erro.message : t.erroAoSalvar }),
                )
            }
          >
            {capitulo.travado ? (
              <>
                <Unlock size={14} strokeWidth={1.5} aria-hidden="true" />
                {t.destravar}
              </>
            ) : (
              <>
                <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
                {t.travar}
              </>
            )}
          </Botao>

          <Botao
            variante="discreto"
            disabled={capitulo.situacao !== 'planejado'}
            onClick={() => {
              if (editando) {
                salvarAgora();
                setEditando(false);
              } else {
                const atual = doCapitulo(capitulo);
                setRascunho(atual);
                ultimoSalvoRef.current = JSON.stringify(atual);
                setEditando(true);
              }
            }}
          >
            {editando ? t.concluirEdicao : t.editar}
          </Botao>

          <Menu
            rotulo={t.menuDoCapitulo(capitulo.numero)}
            aberto={menuAberto}
            aoMudar={setMenuAberto}
            itens={itensMenu}
          />
          <Link
            className={estilos.voltar}
            to={`/historia/${historiaId}/capitulo/${capitulo.numero}`}
          >
            {capitulo.situacao === 'planejado' ? t.escrever : t.ler}
          </Link>
        </div>
      </div>

      {!editando ? (
        <>
          <dl className={estilos.resumoGrid}>
            <div className={estilos.campoResumo}>
              <dt>{t.campos.objetivo}</dt>
              <dd>{capitulo.objetivo}</dd>
            </div>
            <div className={estilos.campoResumo}>
              <dt>{t.campos.avancoEmocional}</dt>
              <dd>{capitulo.avancoEmocional}</dd>
            </div>
            <div className={estilos.campoResumo}>
              <dt>{t.campos.conflito}</dt>
              <dd>{capitulo.conflito}</dd>
            </div>
            <div className={estilos.campoResumo}>
              <dt>{t.campos.tipoDeFinal}</dt>
              <dd>{`${t.finais[capitulo.final.tipo]}: ${capitulo.final.descricao}`}</dd>
            </div>
          </dl>

          <div className={estilos.campoResumo}>
            <span className={estilos.rotuloPequeno}>{t.campos.cenas}</span>
            {capitulo.cenasPrincipais.length === 0 ? (
              <p className={estilos.legenda}>{t.semCenas}</p>
            ) : (
              <ol className={estilos.cenasLeitura}>
                {capitulo.cenasPrincipais.map((cena, idx) => (
                  <li key={`${idx}-${cena}`}>{cena}</li>
                ))}
              </ol>
            )}
          </div>
        </>
      ) : (
        <div className={estilos.formEdicao}>
          <CampoDeTexto
            rotulo={t.campos.titulo}
            value={rascunho.tituloProvisorio}
            maxLength={160}
            onChange={(evento) => agendar({ ...rascunho, tituloProvisorio: evento.target.value })}
            onBlur={salvarAgora}
          />
          <AreaDeTexto
            rotulo={t.campos.objetivo}
            value={rascunho.objetivo}
            rows={2}
            onChange={(evento) => agendar({ ...rascunho, objetivo: evento.target.value })}
            onBlur={salvarAgora}
          />

          <div className={estilos.cenasEdicao}>
            <span className={estilos.rotuloPequeno}>{t.campos.cenas}</span>
            {rascunho.cenasPrincipais.map((cena, idx) => (
              <div key={idx} className={estilos.cenaLinha}>
                <CampoDeTexto
                  rotulo={t.campos.cenaNumero(idx + 1)}
                  value={cena}
                  maxLength={400}
                  onChange={(evento) => {
                    const proximas = [...rascunho.cenasPrincipais];
                    proximas[idx] = evento.target.value;
                    agendar({ ...rascunho, cenasPrincipais: proximas });
                  }}
                  onBlur={salvarAgora}
                />
                <BotaoIcone
                  rotulo={t.campos.removerCena(idx + 1)}
                  icone={<Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />}
                  onClick={() => {
                    const proximas = rascunho.cenasPrincipais.filter((_, i) => i !== idx);
                    const novo = { ...rascunho, cenasPrincipais: proximas };
                    setRascunho(novo);
                    void salvar(novo);
                  }}
                />
              </div>
            ))}
            <div>
              <Botao
                variante="discreto"
                icone={<Plus size={15} strokeWidth={1.5} aria-hidden="true" />}
                onClick={() =>
                  setRascunho((antes) => ({
                    ...antes,
                    cenasPrincipais: [...antes.cenasPrincipais, ''],
                  }))
                }
              >
                {t.campos.adicionarCena}
              </Botao>
            </div>
          </div>

          <div className={estilos.linhaDupla}>
            <AreaDeTexto
              rotulo={t.campos.avancoEmocional}
              value={rascunho.avancoEmocional}
              rows={2}
              onChange={(evento) => agendar({ ...rascunho, avancoEmocional: evento.target.value })}
              onBlur={salvarAgora}
            />
            <AreaDeTexto
              rotulo={t.campos.conflito}
              value={rascunho.conflito}
              rows={2}
              onChange={(evento) => agendar({ ...rascunho, conflito: evento.target.value })}
              onBlur={salvarAgora}
            />
          </div>

          <div className={estilos.linhaDupla}>
            <label className={estilos.campoLabel}>
              <span>{t.campos.tipoDeFinal}</span>
              <select
                className={estilos.selectSimples}
                value={rascunho.final.tipo}
                onChange={(evento) => {
                  const novo = {
                    ...rascunho,
                    final: {
                      ...rascunho.final,
                      tipo: evento.target.value as CapituloPlanejado['final']['tipo'],
                    },
                  };
                  setRascunho(novo);
                  void salvar(novo);
                }}
              >
                {(['gancho', 'decisao', 'calmo', 'revelacao'] as const).map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {t.finais[tipo]}
                  </option>
                ))}
              </select>
            </label>
            <CampoDeTexto
              rotulo={t.campos.descricaoDoFinal}
              value={rascunho.final.descricao}
              maxLength={400}
              onChange={(evento) =>
                agendar({
                  ...rascunho,
                  final: { ...rascunho.final, descricao: evento.target.value },
                })
              }
              onBlur={salvarAgora}
            />
          </div>

          <div className={estilos.rodapeEdicao}>
            <span className={estilos.legenda} role="status">
              {estado === 'salvando' ? t.salvando : estado === 'salvo' ? t.salvo : ''}
            </span>
          </div>
        </div>
      )}

      {vinculados.length > 0 ? (
        <div className={estilos.acontecimentosDoCapitulo}>
          <span className={estilos.rotuloPequeno}>{t.campos.acontecimentos}</span>
          <ul className={estilos.listaAconCartao}>
            {vinculados.map((ac) => (
              <li key={ac.id} className={estilos.itemAconCartao}>
                <span className={estilos.losango} aria-hidden="true" />
                <span>{ac.descricao}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
}
