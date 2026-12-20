import {
  IdeiasDePremissa,
  TitulosSugeridos,
  type Ideia,
  type RitmoDoPlanejamento,
} from '@gc/compartilhado';
import { Lightbulb } from 'lucide-react';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto, CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dica } from '../../componentes/Dica.tsx';
import { Sugestoes } from '../../componentes/Sugestoes.tsx';
import { useTarefaRapida } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.premissa;
const RITMOS: RitmoDoPlanejamento[] = ['completo', 'rapido'];

/** Passo 1: a premissa, "Me dá ideias" e o título (05_interface.md, seção 6.3). */
export function PassoPremissa({
  controle,
  nomeDaIAdePlanejamento,
  nomeDaIAleve,
}: {
  controle: ControleDoRascunho;
  nomeDaIAdePlanejamento: string;
  nomeDaIAleve: string;
}) {
  const { rascunho, mudar, garantirSalvo } = controle;
  const ideias = useTarefaRapida(IdeiasDePremissa);
  const titulos = useTarefaRapida(TitulosSugeridos);
  const [listaDeIdeias, setListaDeIdeias] = useState<Ideia[] | null>(null);
  const [ideiasVistas, setIdeiasVistas] = useState<string[]>([]);
  const [listaDeTitulos, setListaDeTitulos] = useState<string[] | null>(null);
  const [titulosVistos, setTitulosVistos] = useState<string[]>([]);

  const temPremissa = rascunho.premissa.trim() !== '';

  /** Rápido liga "A IA cria os coadjuvantes"; voltar ao Completo desliga o que o Rápido ligou. */
  const escolherRitmo = (ritmo: RitmoDoPlanejamento) => {
    if (ritmo === rascunho.ritmo) return;
    mudar({ ritmo, iaCria: ritmo === 'rapido' }, true);
  };

  const pedirIdeias = async (outras: boolean) => {
    const evitar = outras ? ideiasVistas : [];
    const resultado = await ideias.executar({
      tarefa: 'ideias_de_premissa',
      parametros: { tema: rascunho.premissa.trim(), evitar },
    });
    if (!resultado) return;
    setListaDeIdeias(resultado.ideias);
    setIdeiasVistas([...evitar, ...resultado.ideias.map((ideia) => ideia.titulo)]);
  };

  const pedirTitulos = async (outros: boolean) => {
    const evitar = outros ? titulosVistos : [];
    let id: string;
    try {
      id = await garantirSalvo();
    } catch {
      return;
    }
    const resultado = await titulos.executar({
      tarefa: 'sugerir_titulos',
      historiaId: id,
      parametros: { evitar },
    });
    if (!resultado) return;
    setListaDeTitulos(resultado.titulos);
    setTitulosVistos([...evitar, ...resultado.titulos]);
  };

  return (
    <div className={estilos.passo}>
      <AreaDeTexto
        rotulo={rascunho.tipo === 'serie' ? t.perguntaSerie : t.pergunta}
        dica={t.dica}
        placeholder={t.exemplo}
        value={rascunho.premissa}
        onChange={(evento) => mudar({ premissa: evento.target.value })}
        onBlur={() => void controle.salvarAgora()}
      />

      <div className={estilos.linha}>
        <span>{t.semIdeia}</span>
        <Dica texto={textos.campo.usaIa(nomeDaIAdePlanejamento)}>
          <Botao
            icone={<Lightbulb size={16} strokeWidth={1.5} aria-hidden="true" />}
            ocupado={ideias.estado === 'pensando' && listaDeIdeias === null}
            onClick={() => void pedirIdeias(false)}
          >
            {ideias.estado === 'pensando' && listaDeIdeias === null
              ? textos.campo.pensando
              : t.meDaIdeias}
          </Botao>
        </Dica>
      </div>
      {ideias.erro ? (
        <p className={estilos.erro} role="alert">
          {ideias.erro}
        </p>
      ) : null}

      {listaDeIdeias ? (
        <Sugestoes
          rotulo={t.ideias}
          rotuloDoUsar={t.usarEsta}
          rotuloDoutras={t.outrasIdeias}
          ocupado={ideias.estado === 'pensando'}
          itens={listaDeIdeias.map((ideia) => ({
            id: ideia.titulo,
            titulo: `${ideia.titulo} (${ideia.genero})`,
            detalhe: (
              <>
                <p>{ideia.premissa}</p>
                <p>{textos.novoConto.premissa.ganchoDa(ideia.gancho)}</p>
              </>
            ),
          }))}
          aoUsar={(item) => {
            const ideia = listaDeIdeias.find((candidata) => candidata.titulo === item.id);
            if (!ideia) return;
            mudar(
              {
                premissa: ideia.premissa,
                ...(rascunho.titulo.trim() === '' ? { titulo: ideia.titulo } : {}),
              },
              true,
            );
            setListaDeIdeias(null);
          }}
          aoPedirOutras={() => void pedirIdeias(true)}
          aoFechar={() => setListaDeIdeias(null)}
        />
      ) : null}

      <div className={estilos.linhaDoTitulo}>
        <CampoDeTexto
          rotulo={t.titulo}
          dica={t.tituloDica}
          value={rascunho.titulo}
          onChange={(evento) => mudar({ titulo: evento.target.value })}
          onBlur={() => void controle.salvarAgora()}
        />
        <Dica texto={textos.campo.usaIa(nomeDaIAleve)}>
          <Botao
            disabled={!temPremissa}
            ocupado={titulos.estado === 'pensando' && listaDeTitulos === null}
            onClick={() => void pedirTitulos(false)}
          >
            {titulos.estado === 'pensando' && listaDeTitulos === null
              ? textos.campo.pensando
              : t.sugerirTitulo}
          </Botao>
        </Dica>
      </div>
      {titulos.erro ? (
        <p className={estilos.erro} role="alert">
          {titulos.erro}
        </p>
      ) : null}

      {listaDeTitulos ? (
        <Sugestoes
          rotulo={t.titulos}
          rotuloDoUsar={textos.campo.usarEsta}
          rotuloDoutras={t.outrosTitulos}
          ocupado={titulos.estado === 'pensando'}
          itens={listaDeTitulos.map((titulo) => ({ id: titulo, titulo }))}
          aoUsar={(item) => {
            mudar({ titulo: item.titulo }, true);
            setListaDeTitulos(null);
          }}
          aoPedirOutras={() => void pedirTitulos(true)}
          aoFechar={() => setListaDeTitulos(null)}
        />
      ) : null}

      <fieldset className={estilos.ritmos}>
        <legend className={estilos.legenda}>{t.ritmo.pergunta}</legend>
        {RITMOS.map((ritmo) => (
          <label key={ritmo} className={estilos.ritmo}>
            <input
              type="radio"
              name="ritmo-do-planejamento"
              value={ritmo}
              checked={rascunho.ritmo === ritmo}
              onChange={() => escolherRitmo(ritmo)}
            />
            <strong>{t.ritmo[ritmo].nome}</strong>
            <span className={estilos.dica}>
              {ritmo === 'rapido' && rascunho.tipo === 'serie'
                ? t.ritmo.rapido.explicacaoSerie
                : t.ritmo[ritmo].explicacao}
            </span>
          </label>
        ))}
      </fieldset>

      <div className={estilos.rodape}>
        {temPremissa ? null : <span className={estilos.aviso}>{t.precisaDePremissa}</span>}
        <Botao
          variante="principal"
          disabled={!temPremissa}
          onClick={() => controle.irPara(controle.proximo ?? 'resumo')}
        >
          {textos.novoConto.passos[controle.proximo ?? 'resumo']}
        </Botao>
      </div>
    </div>
  );
}
