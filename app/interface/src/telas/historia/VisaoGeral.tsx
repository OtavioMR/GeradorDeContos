import {
  TAMANHOS,
  descreverPalavras,
  iniciaisDoPersonagem,
  nomeDoPersonagem,
  papelDoPersonagem,
  type Historia,
  type PersonagemDaGaleria,
} from '@gc/compartilhado';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { Menu } from '../../componentes/Menu.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { useCapitulo, useCapitulos } from '../../dados/capitulos.ts';
import { useBiblia } from '../../dados/biblia.ts';
import { useMapa } from '../../dados/mapa.ts';
import { useContinuidade } from '../../dados/continuidade.ts';
import { useTrabalhos } from '../../dados/consultas.ts';
import { useHistoria } from '../../dados/historias.ts';
import { useAcoesDePersonagem, useElenco, usePersonagens } from '../../dados/personagens.ts';
import { textos } from '../../textos/pt-BR.ts';
import { Selo } from '../personagens/Selo.tsx';
import { MenuDaHistoria } from './MenuDaHistoria.tsx';
import { situacaoDe, tituloDe } from './situacao.ts';
import { TransformarEmSerie } from './TransformarEmSerie.tsx';
import estilos from './Historia.module.css';

const t = textos.historia;

/** O elenco: as cópias dos personagens desta história e o jeito de trazer mais da galeria. */
function Elenco({ historia }: { historia: Historia }) {
  const avisar = useAvisos();
  const elenco = useElenco(historia.id);
  const galeria = usePersonagens();
  const acoes = useAcoesDePersonagem();
  const [menu, setMenu] = useState(false);

  const copias = elenco.data ?? [];
  const noElenco = new Set([...historia.elenco, ...copias.map((copia) => copia.id)]);
  const disponiveis = (galeria.data ?? []).filter((personagem) => !noElenco.has(personagem.id));

  const adicionar = (personagem: PersonagemDaGaleria) => {
    const nome = nomeDoPersonagem(personagem) || textos.personagens.semNome;
    void acoes.copiarParaAHistoria
      .mutateAsync({ historiaId: historia.id, personagemId: personagem.id })
      .then(
        () => avisar({ texto: t.entrouNoElenco(nome) }),
        (erro: Error) => avisar({ texto: erro.message }),
      );
  };

  return (
    <section className={estilos.secao} aria-labelledby="elenco-da-historia">
      <h2 id="elenco-da-historia">{t.elenco}</h2>
      {copias.length === 0 ? <p className={estilos.legenda}>{t.elencoVazio}</p> : null}
      {copias.length > 0 ? (
        <ul className={estilos.elenco}>
          {copias.map((copia) => {
            const nome = nomeDoPersonagem(copia) || textos.personagens.semNome;
            const papel = papelDoPersonagem(copia);
            return (
              <li key={copia.id} className={estilos.membro}>
                <Selo iniciais={iniciaisDoPersonagem(copia)} cor={historia.capa.cor} pequeno />
                <Link
                  className={estilos.ligacao}
                  to={`/historia/${historia.id}/elenco/${copia.id}`}
                  aria-label={t.abrirFicha(nome)}
                >
                  {nome}
                </Link>
                {papel ? <span className={estilos.legenda}>{papel}</span> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {disponiveis.length > 0 ? (
        <Menu
          rotulo={t.menuDoElenco}
          aberto={menu}
          aoMudar={setMenu}
          gatilho={t.adicionarDaGaleria}
          itens={disponiveis.map((personagem) => ({
            rotulo: nomeDoPersonagem(personagem) || textos.personagens.semNome,
            aoEscolher: () => adicionar(personagem),
          }))}
        />
      ) : (
        <Link className={estilos.ligacao} to="/personagens?novo=1">
          {t.criarNaGaleria}
        </Link>
      )}
    </section>
  );
}

/** A "casa" de cada história (05_interface.md, 6.4). */
export function VisaoGeral() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { data: historia, isError } = useHistoria(id);
  const bibliaDados = useBiblia(id);
  const mapaDados = useMapa(historia?.tipo === 'serie' ? id : undefined);
  const continuidadeDados = useContinuidade(historia?.tipo === 'serie' ? id : undefined);
  const capitulo = useCapitulo(id, 1);
  const capitulosDados = useCapitulos(historia?.tipo === 'serie' ? id : undefined);
  const { data: trabalhos } = useTrabalhos();
  const [menu, setMenu] = useState(false);

  if (isError) return <Faixa tom="erro" titulo={t.naoAchei} />;
  if (!historia) return <p aria-busy="true">{t.carregando}</p>;

  const situacao = situacaoDe(historia, trabalhos);
  const planejando = historia.rascunhoDoPassoAPasso !== undefined;
  const info = capitulo.data?.capitulo ?? null;
  const temTexto = (capitulo.data?.texto.trim() ?? '') !== '';
  const genero = historia.escolhas.genero?.valor;
  const data = new Date(historia.criadaEm).toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
  });
  const serie = historia.tipo === 'serie';
  const paraOCapitulo = (n: number) => `/historia/${historia.id}/capitulo/${n}`;
  const paraABiblia = `/historia/${historia.id}/biblia`;
  const paraOMapa = `/historia/${historia.id}/mapa`;
  const paraOPlanejamento = serie ? `/nova/serie/${historia.id}` : `/nova/conto/${historia.id}`;
  const excecoesDeTamanho = Object.entries(historia.serie?.tamanhoPorCapitulo ?? {}).sort(
    ([a], [b]) => Number(a) - Number(b),
  );
  const infoPorNumero = new Map((capitulosDados.data ?? []).map((item) => [item.numero, item]));
  const mapaPorNumero = new Map(
    (mapaDados.data?.mapa?.capitulos ?? []).map((item) => [item.numero, item]),
  );
  const totalCapitulos =
    serie && historia.serie
      ? Math.max(
          historia.serie.capitulosPlanejados,
          mapaDados.data?.mapa?.capitulos.length ?? 0,
          capitulosDados.data?.reduce((max, item) => Math.max(max, item.numero), 0) ?? 0,
        )
      : 1;
  const algumEscrito = (capitulosDados.data ?? []).some(
    (item) => item.situacao === 'pronto' || item.situacao === 'incompleto',
  );
  const proximoDaSerie = (() => {
    for (let n = 1; n <= totalCapitulos; n++) {
      const cap = infoPorNumero.get(n);
      if (!cap || cap.situacao !== 'pronto') return { numero: n, info: cap };
    }
    return undefined;
  })();
  const [destino, rotulo] = serie
    ? planejando
      ? [paraOPlanejamento, t.continuarPlanejamento]
      : !historia.biblia.aprovada && !algumEscrito
        ? [paraABiblia, t.abrirBiblia]
        : !mapaDados.data?.mapa && !algumEscrito
          ? [paraOMapa, t.mapaAbrir]
          : proximoDaSerie
            ? [
                paraOCapitulo(proximoDaSerie.numero),
                proximoDaSerie.info?.situacao === 'incompleto'
                  ? t.continuarCapitulo(proximoDaSerie.numero)
                  : t.escreverCapitulo(proximoDaSerie.numero),
              ]
            : [paraOCapitulo(historia.ultimaLeitura?.capitulo ?? 1), t.continuarLendo]
    : temTexto
      ? [paraOCapitulo(1), t.continuarLendo]
      : planejando
        ? [paraOPlanejamento, t.continuarPlanejamento]
        : [paraOCapitulo(1), t.escrever];

  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <div>
          <TituloDeTela>{tituloDe(historia)}</TituloDeTela>
          <p className={estilos.legenda}>
            {t.criadoEm(
              serie && historia.serie ? t.serie(historia.serie.capitulosPlanejados) : t.conto,
              typeof genero === 'string' ? genero : undefined,
              data,
            )}
          </p>
        </div>
        <MenuDaHistoria
          historia={historia}
          aberto={menu}
          aoMudar={setMenu}
          aoRemover={() => void navegar('/')}
        />
      </header>

      <section className={estilos.secao}>
        <h2>{t.premissa}</h2>
        <p className={estilos.premissa}>{historia.premissa.valor || t.semPremissa}</p>
        <Link className={estilos.ligacao} to={paraOPlanejamento}>
          {t.verEscolhas}
        </Link>
      </section>

      <section className={estilos.secao}>
        <h2>{t.capitulos}</h2>
        {serie && historia.serie ? (
          <div>
            {!algumEscrito ? (
              <p className={estilos.legenda}>
                {t.capitulosPlanejados(historia.serie.capitulosPlanejados)}
              </p>
            ) : null}
            {excecoesDeTamanho.length > 0 ? (
              <p className={estilos.legenda}>
                {t.tamanhosDiferentes}{' '}
                {excecoesDeTamanho
                  .map(([num, tam]) =>
                    t.tamanhoDoCapitulo(
                      Number(num),
                      tam.tipo === 'personalizado'
                        ? descreverPalavras(tam)
                        : TAMANHOS[tam.tipo].rotulo,
                    ),
                  )
                  .join(', ')}
              </p>
            ) : null}
            {algumEscrito || mapaDados.data?.mapa ? (
              <div>
                {Array.from({ length: totalCapitulos }, (_, idx) => {
                  const numero = idx + 1;
                  const cap = infoPorNumero.get(numero);
                  const planejado = mapaPorNumero.get(numero);
                  const nome =
                    cap?.titulo || planejado?.tituloProvisorio || textos.leitor.capitulo(numero);
                  const estado =
                    cap?.situacao === 'pronto'
                      ? t.pronto
                      : cap?.situacao === 'incompleto'
                        ? t.incompleto
                        : t.planejado;
                  return (
                    <div key={numero} className={estilos.capitulo}>
                      <span>{String(numero)}</span>
                      <strong>{nome}</strong>
                      {cap && cap.palavras > 0 ? (
                        <span>{textos.biblioteca.palavras(cap.palavras)}</span>
                      ) : null}
                      <span>{estado}</span>
                      <Link className={estilos.ligacao} to={paraOCapitulo(numero)}>
                        {cap ? t.ler : textos.mapa.escrever}
                      </Link>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : (
          <div className={estilos.capitulo}>
            <span>{'1'}</span>
            <strong>{info?.titulo || tituloDe(historia)}</strong>
            {historia.progresso.palavras > 0 ? (
              <span>{textos.biblioteca.palavras(historia.progresso.palavras)}</span>
            ) : null}
            <span>{situacao.texto}</span>
            {temTexto ? (
              <Link className={estilos.ligacao} to={paraOCapitulo(1)}>
                {t.ler}
              </Link>
            ) : null}
          </div>
        )}
      </section>

      <section className={estilos.secao}>
        <h2>{t.biblia}</h2>
        <p className={estilos.legenda}>
          {!bibliaDados.data?.biblia
            ? t.bibliaVazia
            : bibliaDados.data.mudouDesdeAprovacao && bibliaDados.data.versaoAprovada !== null
              ? t.bibliaMudou(bibliaDados.data.biblia.versao, bibliaDados.data.versaoAprovada)
              : bibliaDados.data.versaoAprovada !== null
                ? t.bibliaAprovada(bibliaDados.data.versaoAprovada)
                : t.bibliaNaoAprovada(bibliaDados.data.biblia.versao)}
        </p>
        <Link className={estilos.ligacao} to={`/historia/${historia.id}/biblia`}>
          {t.bibliaAbrir}
        </Link>
      </section>

      {serie ? (
        <section className={estilos.secao}>
          <h2>{t.mapa}</h2>
          <p className={estilos.legenda}>
            {mapaDados.data?.mapa
              ? t.mapaResumo(mapaDados.data.mapa.capitulos.length, mapaDados.data.mapa.versao)
              : t.mapaVazio}
          </p>
          <Link className={estilos.ligacao} to={paraOMapa}>
            {t.mapaAbrir}
          </Link>
        </section>
      ) : null}

      {serie ? (
        <section className={estilos.secao}>
          <h2>{t.continuidade}</h2>
          <p className={estilos.legenda}>
            {continuidadeDados.data &&
            (continuidadeDados.data.registros.length > 0 ||
              continuidadeDados.data.fatosManuais.length > 0)
              ? t.continuidadeResumo(
                  continuidadeDados.data.registros.length,
                  continuidadeDados.data.fatosManuais.length,
                )
              : t.continuidadeVazia}
          </p>
          <Link className={estilos.ligacao} to={`/historia/${historia.id}/continuidade`}>
            {t.continuidadeAbrir}
          </Link>
        </section>
      ) : null}

      <Elenco historia={historia} />

      {!serie && temTexto && info?.situacao === 'pronto' ? (
        <TransformarEmSerie historia={historia} />
      ) : null}

      <Link className={estilos.principal} to={destino}>
        {rotulo}
      </Link>
    </div>
  );
}
