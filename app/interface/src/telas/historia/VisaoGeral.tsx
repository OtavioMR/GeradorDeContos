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
import { useCapitulo } from '../../dados/capitulos.ts';
import { useBiblia } from '../../dados/biblia.ts';
import { useMapa } from '../../dados/mapa.ts';
import { useTrabalhos } from '../../dados/consultas.ts';
import { useHistoria } from '../../dados/historias.ts';
import { useAcoesDePersonagem, useElenco, usePersonagens } from '../../dados/personagens.ts';
import { textos } from '../../textos/pt-BR.ts';
import { Selo } from '../personagens/Selo.tsx';
import { MenuDaHistoria } from './MenuDaHistoria.tsx';
import { situacaoDe, tituloDe } from './situacao.ts';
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
  const capitulo = useCapitulo(id, 1);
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
  const paraOCapitulo = `/historia/${historia.id}/capitulo/1`;
  const paraABiblia = `/historia/${historia.id}/biblia`;
  const paraOMapa = `/historia/${historia.id}/mapa`;
  const paraOPlanejamento = serie ? `/nova/serie/${historia.id}` : `/nova/conto/${historia.id}`;
  const excecoesDeTamanho = Object.entries(historia.serie?.tamanhoPorCapitulo ?? {}).sort(
    ([a], [b]) => Number(a) - Number(b),
  );
  const [destino, rotulo] = temTexto
    ? [paraOCapitulo, t.continuarLendo]
    : planejando
      ? [paraOPlanejamento, t.continuarPlanejamento]
      : serie
        ? historia.biblia.aprovada
          ? [paraOMapa, t.mapaAbrir]
          : [paraABiblia, t.abrirBiblia]
        : [paraOCapitulo, t.escrever];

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
        {serie && !temTexto && historia.serie ? (
          <div>
            <p className={estilos.legenda}>
              {t.capitulosPlanejados(historia.serie.capitulosPlanejados)}
            </p>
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
              <Link className={estilos.ligacao} to={paraOCapitulo}>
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

      <Elenco historia={historia} />

      <Link className={estilos.principal} to={destino}>
        {rotulo}
      </Link>
    </div>
  );
}
