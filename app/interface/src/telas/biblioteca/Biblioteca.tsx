import type { Historia } from '@gc/compartilhado';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import { useTrabalhos } from '../../dados/consultas.ts';
import { useHistorias } from '../../dados/historias.ts';
import { abrirBusca } from '../../layout/abrirBusca.ts';
import { textos } from '../../textos/pt-BR.ts';
import { situacaoDe, tituloDe } from '../historia/situacao.ts';
import { Capa } from './Capa.tsx';
import { ContinuarDeOndeParei } from './ContinuarDeOndeParei.tsx';
import estilos from './Biblioteca.module.css';

const t = textos.biblioteca;
type Filtro = keyof typeof t.filtros;
type Ordem = keyof typeof t.ordens;

export function Biblioteca() {
  const historias = useHistorias();
  const { data: trabalhos = [] } = useTrabalhos();
  const navegar = useNavigate();
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [ordem, setOrdem] = useState<Ordem>('recentes');

  const todas = historias.data ?? [];
  const ativas = todas.filter((historia) => !historia.arquivada);
  const passa = (historia: Historia) =>
    filtro === 'arquivadas'
      ? historia.arquivada
      : !historia.arquivada &&
        (filtro === 'todas' || situacaoDe(historia, trabalhos).grupo === filtro);
  // O servidor já manda da mais recente para a mais antiga.
  const lista = todas.filter(passa);
  if (ordem === 'titulo') lista.sort((a, b) => tituloDe(a).localeCompare(tituloDe(b), 'pt-BR'));
  const [ultimaLida] = ativas
    .filter((historia) => historia.ultimaLeitura?.em)
    .sort((a, b) => (b.ultimaLeitura?.em ?? '').localeCompare(a.ultimaLeitura?.em ?? ''));
  const palavras = ativas.reduce((soma, historia) => soma + historia.progresso.palavras, 0);

  const novo = (
    <div className={estilos.acoesDoTopo}>
      <Botao
        variante="principal"
        icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
        onClick={() => void navegar('/nova/conto')}
      >
        {t.novoConto}
      </Botao>
      <Botao
        icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
        onClick={() => void navegar('/nova/serie')}
      >
        {t.novaSerie}
      </Botao>
    </div>
  );

  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <TituloDeTela>{t.titulo}</TituloDeTela>
        <Botao
          className={estilos.buscar}
          icone={<Search size={16} strokeWidth={1.5} aria-hidden="true" />}
          aria-keyshortcuts="Control+K"
          onClick={abrirBusca}
        >
          {t.buscar}
          <kbd aria-hidden="true">{'Ctrl K'}</kbd>
        </Botao>
      </header>

      {historias.isError ? <Faixa tom="erro" titulo={t.erroAoCarregar} /> : null}
      {historias.isPending ? <p aria-busy="true">{t.carregando}</p> : null}
      {historias.data && todas.length === 0 ? <Vazio acao={novo}>{t.vazio}</Vazio> : null}

      {todas.length > 0 ? (
        <>
          {ultimaLida ? <ContinuarDeOndeParei historia={ultimaLida} /> : null}
          <div>{novo}</div>
          <section className={estilos.estante} aria-labelledby="minhas-historias">
            <div className={estilos.cabecalho}>
              <h2 id="minhas-historias">{t.minhas}</h2>
              <span className={estilos.situacao}>{t.contagem(ativas.length, palavras)}</span>
            </div>
            <div className={estilos.filtros}>
              <label>
                {t.filtro}
                <select value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)}>
                  {Object.entries(t.filtros).map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t.ordenar}
                <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
                  {Object.entries(t.ordens).map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {lista.length === 0 ? (
              <p className={estilos.situacao}>{t.nadaNoFiltro}</p>
            ) : (
              <ul className={estilos.lista}>
                {lista.map((historia) => (
                  <Capa key={historia.id} historia={historia} trabalhos={trabalhos} />
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
