import {
  TipoDeFatoFixo,
  type EscalaDeRelacao,
  type FatoFixoManual,
  type PedidoParaSalvarRegistro,
  type RegistroDeContinuidade,
} from '@gc/compartilhado';
import { useState, type KeyboardEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { useCapitulos } from '../../dados/capitulos.ts';
import { useAcoesDaContinuidade, useContinuidade } from '../../dados/continuidade.ts';
import { useHistoria } from '../../dados/historias.ts';
import { textos } from '../../textos/pt-BR.ts';
import { tituloDe } from '../historia/situacao.ts';
import { PainelPontasSoltas } from './PainelPontasSoltas.tsx';
import { PainelQuemSabe } from './PainelQuemSabe.tsx';
import { PainelRelacoes } from './PainelRelacoes.tsx';
import estilos from './Continuidade.module.css';

const t = textos.continuidade;
type Aba = 'relacoes' | 'quem_sabe' | 'pontas' | 'fatos' | 'registros';
const ABAS_ORDEM: readonly Aba[] = ['relacoes', 'quem_sabe', 'pontas', 'fatos', 'registros'];

function lerAbaInicial(valor: string | null): Aba {
  if (valor && ABAS_ORDEM.includes(valor as Aba)) return valor as Aba;
  return 'relacoes';
}

function paraRascunho(reg: RegistroDeContinuidade): PedidoParaSalvarRegistro {
  return {
    periodo: reg.periodo,
    resumoFactual: reg.resumoFactual,
    resumoCurto: reg.resumoCurto,
    personagens: reg.personagens.map((p) => ({
      ...p,
      sabeAgora: [...p.sabeAgora],
      esconde: [...p.esconde],
    })),
    relacoes: reg.relacoes.map((r) => ({ ...r, entre: [r.entre[0], r.entre[1]] })),
    revelado: reg.revelado.map((r) => ({ ...r, para: [...r.para] })),
    escondido: reg.escondido.map((e) => ({
      ...e,
      quemSabe: [...e.quemSabe],
      quemSuspeita: [...e.quemSuspeita],
      quemAcreditaErrado: e.quemAcreditaErrado.map((c) => ({ ...c })),
    })),
    pendencias: reg.pendencias.map((p) => ({ ...p })),
    fatosFixos: reg.fatosFixos.map((f) => ({ ...f })),
    proximoPasso: reg.proximoPasso,
  };
}

function paraEscala(valor: string): EscalaDeRelacao {
  const n = Math.max(1, Math.min(5, Number(valor) || 3));
  return n as EscalaDeRelacao;
}

function linhasParaLista(texto: string): string[] {
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

function EditorDeRegistro({
  historiaId,
  capitulo,
  registro,
  registrando,
  aoRegistrar,
}: {
  historiaId: string;
  capitulo: number;
  registro: RegistroDeContinuidade | undefined;
  registrando: boolean;
  aoRegistrar: () => void;
}) {
  const acoes = useAcoesDaContinuidade(historiaId);
  const avisar = useAvisos();
  const [rascunho, setRascunho] = useState<PedidoParaSalvarRegistro>(() =>
    registro
      ? paraRascunho(registro)
      : {
          periodo: '',
          resumoFactual: '',
          resumoCurto: '',
          personagens: [],
          relacoes: [],
          revelado: [],
          escondido: [],
          pendencias: [],
          fatosFixos: [],
          proximoPasso: '',
        },
  );
  const [estadoSalvo, setEstadoSalvo] = useState<'limpo' | 'salvando' | 'salvo'>('limpo');

  const salvar = async () => {
    setEstadoSalvo('salvando');
    try {
      await acoes.salvarRegistro.mutateAsync({ capitulo, dados: rascunho });
      setEstadoSalvo('salvo');
    } catch {
      setEstadoSalvo('limpo');
      avisar({ texto: t.erroAoSalvar });
    }
  };

  if (!registro) {
    return (
      <div className={estilos.vazio}>
        <p className={estilos.legenda}>{t.semRegistro}</p>
        <div>
          <Botao variante="principal" ocupado={registrando} onClick={aoRegistrar}>
            {registrando ? t.registrando : t.registrar}
          </Botao>
        </div>
      </div>
    );
  }

  return (
    <div className={estilos.editor}>
      <div className={estilos.cabecalhoEditor}>
        <div>
          <h2>{t.capitulo(capitulo)}</h2>
          <div className={estilos.selosLinha}>
            {registro.corrigidoPorMim ? (
              <span className={`${estilos.selo} ${estilos.seloDourado}`}>{t.corrigidoPorVoce}</span>
            ) : null}
            {registro.desatualizadoDesde ? (
              <span className={`${estilos.selo} ${estilos.seloAlerta}`}>{t.desatualizadoSelo}</span>
            ) : null}
          </div>
        </div>
        <div className={estilos.acoesCabecalho}>
          {estadoSalvo === 'salvando' ? (
            <span className={estilos.statusSalvamento}>{t.salvando}</span>
          ) : estadoSalvo === 'salvo' ? (
            <span className={estilos.statusSalvamento}>{t.salvo}</span>
          ) : null}
          <Botao ocupado={registrando} onClick={aoRegistrar}>
            {registrando ? t.registrando : t.refazer}
          </Botao>
          <Botao
            variante="principal"
            ocupado={acoes.salvarRegistro.isPending}
            onClick={() => void salvar()}
          >
            {t.salvar}
          </Botao>
        </div>
      </div>

      <label className={estilos.campo}>
        <span className={estilos.rotulo}>{t.campos.periodo}</span>
        <input
          className={estilos.input}
          value={rascunho.periodo}
          onChange={(e) => setRascunho((r) => ({ ...r, periodo: e.target.value }))}
        />
      </label>

      <label className={estilos.campo}>
        <span className={estilos.rotulo}>{t.campos.resumoCurto}</span>
        <input
          className={estilos.input}
          value={rascunho.resumoCurto}
          onChange={(e) => setRascunho((r) => ({ ...r, resumoCurto: e.target.value }))}
        />
      </label>

      <label className={estilos.campo}>
        <span className={estilos.rotulo}>{t.campos.resumoFactual}</span>
        <textarea
          className={estilos.textarea}
          value={rascunho.resumoFactual}
          onChange={(e) => setRascunho((r) => ({ ...r, resumoFactual: e.target.value }))}
        />
      </label>

      <label className={estilos.campo}>
        <span className={estilos.rotulo}>{t.campos.proximoPasso}</span>
        <input
          className={estilos.input}
          value={rascunho.proximoPasso}
          onChange={(e) => setRascunho((r) => ({ ...r, proximoPasso: e.target.value }))}
        />
      </label>

      <section className={estilos.blocoSecao}>
        <div className={estilos.subtitulo}>
          <h3>{t.campos.personagens}</h3>
          <Botao
            variante="discreto"
            onClick={() =>
              setRascunho((r) => ({
                ...r,
                personagens: [
                  ...r.personagens,
                  { nome: 'Novo personagem', estadoEmocional: 'calmo', sabeAgora: [], esconde: [] },
                ],
              }))
            }
          >
            {t.campos.adicionarPersonagem}
          </Botao>
        </div>
        {rascunho.personagens.map((p, i) => (
          <div key={i} className={estilos.cartaoItem}>
            <div className={estilos.linhaCampos}>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.nome}</span>
                <input
                  className={estilos.input}
                  value={p.nome}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.personagens];
                      lista[i] = { ...p, nome: e.target.value };
                      return { ...r, personagens: lista };
                    })
                  }
                />
              </label>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.estadoEmocional}</span>
                <input
                  className={estilos.input}
                  value={p.estadoEmocional}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.personagens];
                      lista[i] = { ...p, estadoEmocional: e.target.value };
                      return { ...r, personagens: lista };
                    })
                  }
                />
              </label>
            </div>
            <div className={estilos.linhaCampos}>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.sabeAgora}</span>
                <textarea
                  className={estilos.textarea}
                  value={p.sabeAgora.join('\n')}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.personagens];
                      lista[i] = { ...p, sabeAgora: linhasParaLista(e.target.value) };
                      return { ...r, personagens: lista };
                    })
                  }
                />
              </label>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.esconde}</span>
                <textarea
                  className={estilos.textarea}
                  value={p.esconde.join('\n')}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.personagens];
                      lista[i] = { ...p, esconde: linhasParaLista(e.target.value) };
                      return { ...r, personagens: lista };
                    })
                  }
                />
              </label>
            </div>
            <div>
              <Botao
                variante="discreto"
                onClick={() =>
                  setRascunho((r) => ({
                    ...r,
                    personagens: r.personagens.filter((_, idx) => idx !== i),
                  }))
                }
              >
                {t.campos.remover}
              </Botao>
            </div>
          </div>
        ))}
      </section>

      <section className={estilos.blocoSecao}>
        <div className={estilos.subtitulo}>
          <h3>{t.campos.relacoes}</h3>
          <Botao
            variante="discreto"
            onClick={() =>
              setRascunho((r) => ({
                ...r,
                relacoes: [
                  ...r.relacoes,
                  {
                    entre: ['Personagem A', 'Personagem B'],
                    proximidade: 3,
                    confianca: 3,
                    tensao: 3,
                    nota: '',
                  },
                ],
              }))
            }
          >
            {t.campos.adicionarRelacao}
          </Botao>
        </div>
        {rascunho.relacoes.map((rel, i) => (
          <div key={i} className={estilos.cartaoItem}>
            <div className={estilos.linhaCampos}>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.personagemA}</span>
                <input
                  className={estilos.input}
                  value={rel.entre[0]}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.relacoes];
                      lista[i] = { ...rel, entre: [e.target.value, rel.entre[1]] };
                      return { ...r, relacoes: lista };
                    })
                  }
                />
              </label>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.personagemB}</span>
                <input
                  className={estilos.input}
                  value={rel.entre[1]}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.relacoes];
                      lista[i] = { ...rel, entre: [rel.entre[0], e.target.value] };
                      return { ...r, relacoes: lista };
                    })
                  }
                />
              </label>
            </div>
            <div className={estilos.linhaCampos}>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.proximidade}</span>
                <input
                  className={estilos.input}
                  type="number"
                  min={1}
                  max={5}
                  value={rel.proximidade}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.relacoes];
                      lista[i] = { ...rel, proximidade: paraEscala(e.target.value) };
                      return { ...r, relacoes: lista };
                    })
                  }
                />
              </label>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.confianca}</span>
                <input
                  className={estilos.input}
                  type="number"
                  min={1}
                  max={5}
                  value={rel.confianca}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.relacoes];
                      lista[i] = { ...rel, confianca: paraEscala(e.target.value) };
                      return { ...r, relacoes: lista };
                    })
                  }
                />
              </label>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.tensao}</span>
                <input
                  className={estilos.input}
                  type="number"
                  min={1}
                  max={5}
                  value={rel.tensao}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.relacoes];
                      lista[i] = { ...rel, tensao: paraEscala(e.target.value) };
                      return { ...r, relacoes: lista };
                    })
                  }
                />
              </label>
            </div>
            <label className={estilos.campo}>
              <span className={estilos.rotulo}>{t.campos.nota}</span>
              <input
                className={estilos.input}
                value={rel.nota}
                onChange={(e) =>
                  setRascunho((r) => {
                    const lista = [...r.relacoes];
                    lista[i] = { ...rel, nota: e.target.value };
                    return { ...r, relacoes: lista };
                  })
                }
              />
            </label>
            <div>
              <Botao
                variante="discreto"
                onClick={() =>
                  setRascunho((r) => ({
                    ...r,
                    relacoes: r.relacoes.filter((_, idx) => idx !== i),
                  }))
                }
              >
                {t.campos.remover}
              </Botao>
            </div>
          </div>
        ))}
      </section>

      <section className={estilos.blocoSecao}>
        <div className={estilos.subtitulo}>
          <h3>{t.campos.pendencias}</h3>
          <Botao
            variante="discreto"
            onClick={() =>
              setRascunho((r) => ({
                ...r,
                pendencias: [
                  ...r.pendencias,
                  { descricao: 'Nova pendência', estado: 'aberta', desde: capitulo },
                ],
              }))
            }
          >
            {t.campos.adicionarPendencia}
          </Botao>
        </div>
        {rascunho.pendencias.map((pend, i) => (
          <div key={pend.id ?? i} className={estilos.cartaoItem}>
            <div className={estilos.linhaCampos}>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.descricao}</span>
                <input
                  className={estilos.input}
                  value={pend.descricao}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.pendencias];
                      lista[i] = { ...pend, descricao: e.target.value };
                      return { ...r, pendencias: lista };
                    })
                  }
                />
              </label>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.estado}</span>
                <select
                  className={estilos.select}
                  value={pend.estado}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.pendencias];
                      lista[i] = {
                        ...pend,
                        estado: e.target.value === 'resolvida' ? 'resolvida' : 'aberta',
                      };
                      return { ...r, pendencias: lista };
                    })
                  }
                >
                  <option value="aberta">{t.campos.aberta}</option>
                  <option value="resolvida">{t.campos.resolvida}</option>
                </select>
              </label>
            </div>
            <div>
              <Botao
                variante="discreto"
                onClick={() =>
                  setRascunho((r) => ({
                    ...r,
                    pendencias: r.pendencias.filter((_, idx) => idx !== i),
                  }))
                }
              >
                {t.campos.remover}
              </Botao>
            </div>
          </div>
        ))}
      </section>

      <section className={estilos.blocoSecao}>
        <div className={estilos.subtitulo}>
          <h3>{t.campos.fatosFixos}</h3>
          <Botao
            variante="discreto"
            onClick={() =>
              setRascunho((r) => ({
                ...r,
                fatosFixos: [...r.fatosFixos, { fato: 'Novo fato fixo', tipo: 'outro' }],
              }))
            }
          >
            {t.campos.adicionarFato}
          </Botao>
        </div>
        {rascunho.fatosFixos.map((f, i) => (
          <div key={f.id ?? i} className={estilos.cartaoItem}>
            <div className={estilos.linhaCampos}>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.fato}</span>
                <input
                  className={estilos.input}
                  value={f.fato}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.fatosFixos];
                      lista[i] = { ...f, fato: e.target.value };
                      return { ...r, fatosFixos: lista };
                    })
                  }
                />
              </label>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.campos.tipo}</span>
                <select
                  className={estilos.select}
                  value={f.tipo}
                  onChange={(e) =>
                    setRascunho((r) => {
                      const lista = [...r.fatosFixos];
                      lista[i] = { ...f, tipo: e.target.value as TipoDeFatoFixo };
                      return { ...r, fatosFixos: lista };
                    })
                  }
                >
                  {TipoDeFatoFixo.options.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {t.tiposDeFato[tipo]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <Botao
                variante="discreto"
                onClick={() =>
                  setRascunho((r) => ({
                    ...r,
                    fatosFixos: r.fatosFixos.filter((_, idx) => idx !== i),
                  }))
                }
              >
                {t.campos.remover}
              </Botao>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

/** Painel da história: continuidade (`/historia/:id/continuidade`, 05_interface.md, 7.5). */
export function Continuidade() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const avisar = useAvisos();
  const historia = useHistoria(id);
  const capitulos = useCapitulos(id);
  const continuidade = useContinuidade(id);
  const acoes = useAcoesDaContinuidade(id ?? '');
  const [aba, setAba] = useState<Aba>(() => lerAbaInicial(params.get('aba')));
  const [selecionado, setSelecionado] = useState<number | undefined>(() => {
    const cap = Number(params.get('capitulo'));
    return Number.isInteger(cap) && cap > 0 ? cap : undefined;
  });
  const [novoFato, setNovoFato] = useState('');
  const [novoTipo, setNovoTipo] = useState<TipoDeFatoFixo>('outro');
  const [novoCapitulo, setNovoCapitulo] = useState('');
  const [filtroTipoFato, setFiltroTipoFato] = useState<TipoDeFatoFixo | ''>('');

  if (historia.isError || continuidade.isError) {
    return <Faixa tom="erro" titulo={t.naoAchei} />;
  }
  if (!historia.data || !continuidade.data) {
    return <p aria-busy="true">{t.carregando}</p>;
  }

  const dados = continuidade.data;
  const regPorCapitulo = new Map(dados.registros.map((r) => [r.capitulo, r]));
  const capitulosEscritos = (capitulos.data ?? [])
    .filter((c) => c.situacao === 'pronto' || c.situacao === 'incompleto')
    .map((c) => c.numero);
  const numeros = [
    ...new Set([...capitulosEscritos, ...dados.registros.map((r) => r.capitulo)]),
  ].sort((a, b) => a - b);
  const capituloAtivo =
    selecionado !== undefined && numeros.includes(selecionado) ? selecionado : numeros.at(-1);
  const desatualizados = dados.registros.filter((r) => Boolean(r.desatualizadoDesde));
  const ocupado = Boolean(dados.trabalhoId) || acoes.gerarRegistro.isPending;

  const registrar = (capitulo: number) => {
    void acoes.gerarRegistro
      .mutateAsync({ capitulo })
      .catch(() => avisar({ texto: t.erroAoRegistrar }));
  };

  const criarFatoManual = (e: React.FormEvent) => {
    e.preventDefault();
    const limpo = novoFato.trim();
    if (!limpo) return;
    const capNumero = novoCapitulo.trim() ? Number(novoCapitulo) : undefined;
    void acoes.adicionarFatoManual
      .mutateAsync({
        fato: limpo,
        tipo: novoTipo,
        ...(capNumero && Number.isInteger(capNumero) && capNumero > 0
          ? { capitulo: capNumero }
          : {}),
      })
      .then(() => {
        setNovoFato('');
        setNovoCapitulo('');
        avisar({ texto: t.fatosManuais.adicionado });
      });
  };

  const removerManual = (fato: FatoFixoManual) => {
    void acoes.removerFatoManual
      .mutateAsync(fato.id)
      .then(() => avisar({ texto: t.fatosManuais.removido }));
  };

  const abrirRegistro = (capitulo: number) => {
    setSelecionado(capitulo);
    setAba('registros');
  };

  const navegarAbas = (evento: KeyboardEvent<HTMLButtonElement>) => {
    const atualIdx = ABAS_ORDEM.indexOf(aba);
    if (evento.key === 'ArrowRight') {
      const proximo = ABAS_ORDEM[(atualIdx + 1) % ABAS_ORDEM.length]!;
      setAba(proximo);
      document.getElementById(`aba-${proximo}`)?.focus();
      evento.preventDefault();
    } else if (evento.key === 'ArrowLeft') {
      const anterior = ABAS_ORDEM[(atualIdx - 1 + ABAS_ORDEM.length) % ABAS_ORDEM.length]!;
      setAba(anterior);
      document.getElementById(`aba-${anterior}`)?.focus();
      evento.preventDefault();
    }
  };

  const fatosManuaisFiltrados = filtroTipoFato
    ? dados.fatosManuais.filter((f) => f.tipo === filtroTipoFato)
    : dados.fatosManuais;
  const fatosDeCapitulos = dados.estado.fatosFixos.filter(
    (f) => !f.manual && (!filtroTipoFato || f.tipo === filtroTipoFato),
  );

  const rotulosAbas: Record<Aba, string> = {
    relacoes: t.abas.relacoes,
    quem_sabe: t.abas.quemSabe,
    pontas: t.abas.pontasSoltas,
    fatos: t.abas.fatosFixos,
    registros: t.abas.registros,
  };

  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <Link className={estilos.voltar} to={`/historia/${historia.data.id}`}>
          {`‹ ${t.voltar}`}
        </Link>
        <TituloDeTela>{t.titulo(tituloDe(historia.data))}</TituloDeTela>
      </header>

      {dados.estado.ateCapitulo > 0 ? (
        <div className={estilos.resumoBarra}>
          <span className={`${estilos.resumoItem} ${estilos.valorTabular}`}>
            <strong>{t.resumoBarra.ateCapitulo(dados.estado.ateCapitulo)}</strong>
          </span>
          {dados.estado.periodoAtual ? (
            <span className={estilos.resumoItem}>
              <span>{`${t.resumoBarra.periodoAtual}:`}</span>
              <strong>{dados.estado.periodoAtual}</strong>
            </span>
          ) : null}
          {dados.estado.proximoPasso ? (
            <span className={estilos.resumoItem}>
              <span>{`${t.resumoBarra.proximoPasso}:`}</span>
              <strong>{dados.estado.proximoPasso}</strong>
            </span>
          ) : null}
        </div>
      ) : null}

      {desatualizados.length > 0 ? (
        <Faixa
          tom="alerta"
          titulo={t.desatualizadoTitulo(desatualizados.map((d) => d.capitulo).join(', '))}
        >
          <Botao
            variante="discreto"
            ocupado={acoes.confirmarDesatualizados.isPending}
            onClick={() => void acoes.confirmarDesatualizados.mutateAsync({})}
          >
            {t.deixarAssim}
          </Botao>
        </Faixa>
      ) : null}

      <div className={estilos.abas} role="tablist" aria-label={t.abasRotulo}>
        {ABAS_ORDEM.map((chave) => (
          <button
            key={chave}
            id={`aba-${chave}`}
            type="button"
            role="tab"
            aria-selected={aba === chave}
            aria-controls={`painel-${chave}`}
            className={`${estilos.aba} ${aba === chave ? estilos.abaAtiva : ''}`}
            onClick={() => setAba(chave)}
            onKeyDown={navegarAbas}
          >
            {rotulosAbas[chave]}
          </button>
        ))}
      </div>

      {aba === 'relacoes' ? (
        <section id="painel-relacoes" role="tabpanel" aria-labelledby="aba-relacoes">
          <PainelRelacoes relacoes={dados.estado.relacoes} />
        </section>
      ) : null}

      {aba === 'quem_sabe' ? (
        <section id="painel-quem_sabe" role="tabpanel" aria-labelledby="aba-quem_sabe">
          <PainelQuemSabe estado={dados.estado} />
        </section>
      ) : null}

      {aba === 'pontas' ? (
        <section id="painel-pontas" role="tabpanel" aria-labelledby="aba-pontas">
          <PainelPontasSoltas
            abertas={dados.estado.pendenciasAbertas}
            resolvidas={dados.estado.pendenciasResolvidas}
            aoVerCapitulo={abrirRegistro}
          />
        </section>
      ) : null}

      {aba === 'fatos' ? (
        <section
          id="painel-fatos"
          role="tabpanel"
          aria-labelledby="aba-fatos"
          className={estilos.secaoPainel}
        >
          <form className={estilos.formularioFato} onSubmit={criarFatoManual}>
            <h2>{t.fatosManuais.titulo}</h2>
            <p className={estilos.legenda}>{t.fatosManuais.explica}</p>
            <label className={estilos.campo}>
              <span className={estilos.rotulo}>{t.fatosManuais.texto}</span>
              <input
                className={estilos.input}
                placeholder={t.fatosManuais.placeholder}
                value={novoFato}
                onChange={(e) => setNovoFato(e.target.value)}
              />
            </label>
            <div className={estilos.linhaCampos}>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.fatosManuais.tipo}</span>
                <select
                  className={estilos.select}
                  value={novoTipo}
                  onChange={(e) => setNovoTipo(e.target.value as TipoDeFatoFixo)}
                >
                  {TipoDeFatoFixo.options.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {t.tiposDeFato[tipo]}
                    </option>
                  ))}
                </select>
              </label>
              <label className={estilos.campo}>
                <span className={estilos.rotulo}>{t.fatosManuais.capituloOpcional}</span>
                <input
                  className={estilos.input}
                  type="number"
                  min={1}
                  value={novoCapitulo}
                  onChange={(e) => setNovoCapitulo(e.target.value)}
                />
              </label>
            </div>
            <div>
              <Botao
                type="submit"
                variante="principal"
                ocupado={acoes.adicionarFatoManual.isPending}
                disabled={!novoFato.trim()}
              >
                {t.fatosManuais.adicionar}
              </Botao>
            </div>
          </form>

          {dados.estado.fatosFixos.length > 0 ? (
            <div className={estilos.barraFiltro}>
              <label className={estilos.campoInline}>
                <span className={estilos.rotulo}>{t.fatosManuais.filtrarTipo}</span>
                <select
                  className={estilos.select}
                  value={filtroTipoFato}
                  onChange={(e) => setFiltroTipoFato(e.target.value as TipoDeFatoFixo | '')}
                >
                  <option value="">{t.fatosManuais.todosTipos}</option>
                  {TipoDeFatoFixo.options.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {t.tiposDeFato[tipo]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}

          {fatosManuaisFiltrados.length === 0 ? (
            <p className={estilos.legenda}>{t.fatosManuais.vazio}</p>
          ) : (
            <ul className={estilos.lista}>
              {fatosManuaisFiltrados.map((fato) => (
                <li key={fato.id} className={estilos.itemLista}>
                  <div className={estilos.itemCorpo}>
                    <strong>{fato.fato}</strong>
                    <div className={estilos.selosLinha}>
                      <span className={`${estilos.selo} ${estilos.seloDourado}`}>
                        {t.fatosManuais.manualSelo}
                      </span>
                      <span className={estilos.selo}>{t.tiposDeFato[fato.tipo]}</span>
                      {fato.capitulo ? (
                        <span className={estilos.selo}>
                          {t.fatosManuais.capituloOrigem(fato.capitulo)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <Botao variante="discreto" onClick={() => removerManual(fato)}>
                    {t.fatosManuais.remover}
                  </Botao>
                </li>
              ))}
            </ul>
          )}

          <section className={estilos.blocoSecao}>
            <h3>{t.fatosManuais.dosCapitulos}</h3>
            {fatosDeCapitulos.length === 0 ? (
              <p className={estilos.legenda}>{t.fatosManuais.dosCapitulosVazio}</p>
            ) : (
              <ul className={estilos.lista}>
                {fatosDeCapitulos.map((fato) => (
                  <li key={`${fato.capitulo ?? 0}-${fato.id}`} className={estilos.itemLista}>
                    <div className={estilos.itemCorpo}>
                      <span>{fato.fato}</span>
                      <div className={estilos.selosLinha}>
                        <span className={estilos.selo}>{t.tiposDeFato[fato.tipo]}</span>
                        {fato.capitulo ? (
                          <span className={estilos.selo}>
                            {t.fatosManuais.capituloOrigem(fato.capitulo)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      ) : null}

      {aba === 'registros' ? (
        <section id="painel-registros" role="tabpanel" aria-labelledby="aba-registros">
          {numeros.length === 0 ? (
            <div className={estilos.vazio}>
              <h2>{t.vazioTitulo}</h2>
              <p className={estilos.legenda}>{t.vazioTexto}</p>
            </div>
          ) : (
            <div className={estilos.gradeRegistros}>
              <ul className={estilos.listaCapitulos}>
                {numeros.map((n) => {
                  const reg = regPorCapitulo.get(n);
                  return (
                    <li key={n}>
                      <button
                        type="button"
                        className={`${estilos.itemCapitulo} ${capituloAtivo === n ? estilos.itemCapituloAtivo : ''}`}
                        onClick={() => setSelecionado(n)}
                      >
                        <strong>{t.capitulo(n)}</strong>
                        <div className={estilos.selosLinha}>
                          {!reg ? <span className={estilos.selo}>{t.semRegistro}</span> : null}
                          {reg?.corrigidoPorMim ? (
                            <span className={`${estilos.selo} ${estilos.seloDourado}`}>
                              {t.corrigidoPorVoce}
                            </span>
                          ) : null}
                          {reg?.desatualizadoDesde ? (
                            <span className={`${estilos.selo} ${estilos.seloAlerta}`}>
                              {t.desatualizadoSelo}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {capituloAtivo !== undefined ? (
                <EditorDeRegistro
                  key={`${capituloAtivo}-${regPorCapitulo.get(capituloAtivo)?.geradoEm ?? 'vazio'}-${regPorCapitulo.get(capituloAtivo)?.corrigidoPorMim ? '1' : '0'}`}
                  historiaId={historia.data.id}
                  capitulo={capituloAtivo}
                  registro={regPorCapitulo.get(capituloAtivo)}
                  registrando={ocupado}
                  aoRegistrar={() => registrar(capituloAtivo)}
                />
              ) : null}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
