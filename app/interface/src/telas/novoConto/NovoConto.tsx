import { PASSOS_DO_RITMO, modeloPorId, type GrupoDeTarefa } from '@gc/compartilhado';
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
import { PassoPremissa } from './PassoPremissa.tsx';
import { PassoRodada } from './PassoRodada.tsx';
import { PassoResumo } from './PassoResumo.tsx';
import { PassoTamanho } from './PassoTamanho.tsx';
import { useRascunho } from './useRascunho.ts';
import type { Historia } from '@gc/compartilhado';

const t = textos.novoConto;
const PASSOS_DE_CADA_RITMO = {
  rapido: PASSOS_DO_RITMO.rapido.map((id) => ({ id, rotulo: t.passos[id] })),
  completo: PASSOS_DO_RITMO.completo.map((id) => ({ id, rotulo: t.passos[id] })),
};

function Assistente({
  inicial,
  aoCriar,
}: {
  inicial: Historia | undefined;
  aoCriar: (id: string) => void;
}) {
  const controle = useRascunho(inicial, aoCriar);
  const { rascunho, estado, mudar } = controle;
  const config = useConfig();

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
        <TituloDeTela>{t.titulo}</TituloDeTela>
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
        rotulo={t.passosRotulo}
        passos={PASSOS_DE_CADA_RITMO[rascunho.ritmo]}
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
}: {
  idInicial: string | undefined;
  aoCriar: (id: string) => void;
}) {
  const historia = useHistoria(idInicial);
  if (idInicial === undefined) return <Assistente inicial={undefined} aoCriar={aoCriar} />;
  if (historia.isError) {
    return (
      <div className={estilos.tela}>
        <Faixa tom="erro" titulo={t.naoAchei} />
      </div>
    );
  }
  if (!historia.data) return <p aria-busy="true">{t.carregando}</p>;
  return <Assistente inicial={historia.data} aoCriar={aoCriar} />;
}

/**
 * `/nova/conto` começa um planejamento; `/nova/conto/:id` retoma um que já existe, no mesmo passo
 * (05_interface.md, seção 6.3). A história só nasce na primeira mudança: nesse instante o endereço
 * ganha o id (sem recarregar a tela, para não atrapalhar quem está digitando).
 */
export function NovoConto() {
  const { id } = useParams();
  const navegar = useNavigate();
  const [criadoAqui, setCriadoAqui] = useState<string | undefined>(undefined);
  const [chave, setChave] = useState(id ?? 'novo');
  const [idAnterior, setIdAnterior] = useState(id);

  // Outro planejamento (ou um novo) pede uma tela nova; o id que acabei de criar, não.
  if (id !== idAnterior) {
    setIdAnterior(id);
    if (id === undefined || id !== criadoAqui) setChave(id ?? 'novo');
  }

  return (
    <Carregador
      key={chave}
      idInicial={chave === 'novo' ? undefined : (id ?? chave)}
      aoCriar={(novo) => {
        setCriadoAqui(novo);
        void navegar(`/nova/conto/${novo}`, { replace: true });
      }}
    />
  );
}
