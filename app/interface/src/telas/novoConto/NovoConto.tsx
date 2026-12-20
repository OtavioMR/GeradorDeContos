import { passosDoPlanejamento, modeloPorId, type GrupoDeTarefa } from '@gc/compartilhado';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { PassoAPasso } from '../../componentes/PassoAPasso.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { useConfig } from '../../dados/consultas.ts';
import { useHistoria } from '../../dados/historias.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import { PassoAcontecimentos } from './PassoAcontecimentos.tsx';
import { PassoBiblia } from './PassoBiblia.tsx';
import { PassoElenco } from './PassoElenco.tsx';
import { PassoFormato } from './PassoFormato.tsx';
import { PassoPremissa } from './PassoPremissa.tsx';
import { PassoRodada } from './PassoRodada.tsx';
import { PassoResumo } from './PassoResumo.tsx';
import { PassoTamanho } from './PassoTamanho.tsx';
import { useRascunho } from './useRascunho.ts';
import type { Historia } from '@gc/compartilhado';

const t = textos.novoConto;

function Assistente({
  inicial,
  aoCriar,
  tipoInicial,
}: {
  inicial: Historia | undefined;
  aoCriar: (id: string) => void;
  tipoInicial: 'conto' | 'serie';
}) {
  const controle = useRascunho(inicial, aoCriar, tipoInicial);
  const { rascunho, estado, mudar } = controle;
  const config = useConfig();
  const serie = rascunho.tipo === 'serie';
  const passos = passosDoPlanejamento(rascunho.tipo, rascunho.ritmo).map((id) => ({
    id,
    rotulo: serie && id === 'biblia' ? t.passoBibliaSerie : t.passos[id],
  }));

  const nomeDaIA = (grupo: GrupoDeTarefa): string => {
    const id = rascunho.ia[grupo] ?? config.data?.ia.porGrupo[grupo];
    return (id ? modeloPorId(id)?.nome : undefined) ?? '…';
  };

  const temPremissa = rascunho.premissa.trim() !== '';
  // Sem premissa não há como seguir: o passo da premissa é o único que faz sentido.
  const passo = controle.passoAtual;

  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <TituloDeTela>{serie ? t.tituloSerie : t.titulo}</TituloDeTela>
        <span className={estilos.estado} role="status" data-estado={estado}>
          {t.salvamento[estado]}
        </span>
        <div className={estilos.decideOResto}>
          <Botao disabled={!temPremissa} onClick={() => mudar({ passo: 'resumo' }, true)}>
            {t.decideORestoPorMim}
          </Botao>
          {temPremissa ? null : (
            <span className={estilos.aviso}>{t.decideORestoPrecisaDePremissa}</span>
          )}
        </div>
      </header>

      <PassoAPasso
        rotulo={serie ? t.passosRotuloSerie : t.passosRotulo}
        passos={passos}
        atual={passo}
        aoIr={(id) => mudar({ passo: id }, true)}
      />

      <div className={estilos.conteudo}>
        {passo === 'premissa' ? (
          <PassoPremissa
            controle={controle}
            nomeDaIAdePlanejamento={nomeDaIA('planejamento')}
            nomeDaIAleve={nomeDaIA('leves')}
          />
        ) : null}
        {passo === 'formato' ? (
          <PassoFormato controle={controle} nomeDaIAleve={nomeDaIA('leves')} />
        ) : null}
        {passo === 'conceito' || passo === 'dinamica' || passo === 'tom' || passo === 'final' ? (
          <PassoRodada
            key={passo}
            controle={controle}
            rodada={passo}
            nomeDaIAleve={nomeDaIA('leves')}
          />
        ) : null}
        {passo === 'elenco' ? <PassoElenco controle={controle} /> : null}
        {passo === 'acontecimentos' ? (
          <PassoAcontecimentos
            controle={controle}
            nomeDaIAdePlanejamento={nomeDaIA('planejamento')}
          />
        ) : null}
        {passo === 'tamanho' ? <PassoTamanho controle={controle} /> : null}
        {passo === 'resumo' ? <PassoResumo controle={controle} /> : null}
        {passo === 'biblia' ? <PassoBiblia controle={controle} /> : null}
      </div>
    </div>
  );
}

/** Abre o planejamento salvo (se o endereço tem um id) e entrega ao assistente. */
function Carregador({
  idInicial,
  aoCriar,
  tipoInicial,
}: {
  idInicial: string | undefined;
  aoCriar: (id: string) => void;
  tipoInicial: 'conto' | 'serie';
}) {
  const historia = useHistoria(idInicial);
  if (idInicial === undefined) {
    return <Assistente inicial={undefined} aoCriar={aoCriar} tipoInicial={tipoInicial} />;
  }
  if (historia.isError) {
    return (
      <div className={estilos.tela}>
        <Faixa tom="erro" titulo={t.naoAchei} />
      </div>
    );
  }
  if (!historia.data) return <p aria-busy="true">{t.carregando}</p>;
  return <Assistente inicial={historia.data} aoCriar={aoCriar} tipoInicial={historia.data.tipo} />;
}

/**
 * `/nova/conto` ou `/nova/serie` começa um planejamento; com `:id`, retoma um que já existe no
 * mesmo passo (05_interface.md, seções 6.3 e 7.2). A história só nasce na primeira mudança.
 */
export function NovoConto({ tipo = 'conto' }: { tipo?: 'conto' | 'serie' } = {}) {
  const { id } = useParams();
  const navegar = useNavigate();
  const [criadoAqui, setCriadoAqui] = useState<string | undefined>(undefined);
  const [chave, setChave] = useState(id ?? `novo-${tipo}`);
  const [idAnterior, setIdAnterior] = useState(id);
  const [tipoAnterior, setTipoAnterior] = useState(tipo);

  // Outro planejamento (ou um novo) pede uma tela nova; o id que acabei de criar, não.
  if (id !== idAnterior || tipo !== tipoAnterior) {
    setIdAnterior(id);
    setTipoAnterior(tipo);
    if (id === undefined || id !== criadoAqui) setChave(id ?? `novo-${tipo}`);
  }

  return (
    <Carregador
      key={chave}
      idInicial={chave.startsWith('novo-') ? undefined : (id ?? chave)}
      tipoInicial={tipo}
      aoCriar={(novo) => {
        setCriadoAqui(novo);
        void navegar(tipo === 'serie' ? `/nova/serie/${novo}` : `/nova/conto/${novo}`, {
          replace: true,
        });
      }}
    />
  );
}
