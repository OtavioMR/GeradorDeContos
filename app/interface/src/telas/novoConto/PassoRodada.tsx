import {
  RODADAS_DO_CONTO,
  camposDaRodada,
  camposDoConto,
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  escolhaDoCampo,
  marcaDaEscolha,
  valorDaDecisao,
  type Campo,
  type RodadaDoPlanejamento,
} from '@gc/compartilhado';
import { Botao } from '../../componentes/Botao.tsx';
import { CampoDaHistoria, type DecisaoDeCampo } from '../../componentes/CampoDaHistoria.tsx';
import { MarcaDeOrigem } from '../../componentes/MarcaDeOrigem.tsx';
import { executarTarefa } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.rodadas;
type RodadaDoConto = (typeof RODADAS_DO_CONTO)[number];

/** O valor de uma escolha para o painel "Até agora". */
export function resumoDaEscolha(valor: string | undefined, marca: string): string {
  if (marca === 'tanto_faz') return textos.campo.tantoFazExplicacao;
  return valor?.trim() ? valor : '';
}

/**
 * Uma rodada de perguntas do planejamento completo (conceito, dinâmica, tom ou final), desenhada
 * do catálogo, com o painel "Até agora" ao lado (05_interface.md, seções 6.3 e 7.2).
 */
export function PassoRodada({
  controle,
  rodada,
  nomeDaIAleve,
}: {
  controle: ControleDoRascunho;
  rodada: RodadaDoConto;
  nomeDaIAleve: string;
}) {
  const { rascunho, mudarEscolha, garantirSalvo } = controle;
  const campos = camposDaRodada(rodada);
  const todos = camposDoConto();

  const sugerir = async (campo: Campo, evitar: string[]) => {
    const id = await garantirSalvo();
    const resposta = await executarTarefa(
      { tarefa: 'sugerir_opcoes', historiaId: id, parametros: { campo: campo.id, evitar } },
      esquemaDeSugestoes(campo),
    );
    return resposta.opcoes;
  };

  const decidir = async (campo: Campo): Promise<DecisaoDeCampo | undefined> => {
    const id = await garantirSalvo();
    const resposta = (await executarTarefa(
      { tarefa: 'decidir_por_mim', historiaId: id, parametros: { campos: [campo.id] } },
      esquemaDeDecisoes([campo]),
    )) as { decisoes: Record<string, { valor: unknown; justificativa: string }> };
    const decisao = resposta.decisoes[campo.id];
    if (!decisao) return undefined;
    return { valor: valorDaDecisao(decisao.valor), justificativa: decisao.justificativa };
  };

  const doutroPasso = (alvo: RodadaDoPlanejamento) =>
    todos.filter((campo) => campo.rodada === alvo);

  return (
    <div className={estilos.escolhas}>
      <div>
        <header>
          <h2 className={estilos.subtitulo}>{t[rodada].titulo}</h2>
          <p className={estilos.dica}>{t[rodada].dica}</p>
        </header>
        {campos.map((campo) => (
          <CampoDaHistoria
            key={campo.id}
            campo={campo}
            escolha={escolhaDoCampo(rascunho.escolhas, campo)}
            nomeDaIA={nomeDaIAleve}
            aoMudar={(nova) => mudarEscolha(campo.id, nova)}
            sugerir={(evitar) => sugerir(campo, evitar)}
            decidir={() => decidir(campo)}
          />
        ))}
        <div className={estilos.rodape}>
          {controle.anterior ? (
            <Botao onClick={() => controle.irPara(controle.anterior ?? 'premissa')}>
              {textos.novoConto.voltar}
            </Botao>
          ) : null}
          {controle.proximo ? (
            <Botao
              variante="principal"
              onClick={() => controle.irPara(controle.proximo ?? 'resumo')}
            >
              {textos.novoConto.passos[controle.proximo]}
            </Botao>
          ) : null}
        </div>
      </div>

      <aside className={estilos.ateAgora} aria-labelledby="ate-agora">
        <h2 id="ate-agora" className={estilos.subtitulo}>
          {t.atAgora}
        </h2>
        {RODADAS_DO_CONTO.map((alvo) => (
          <section key={alvo} className={estilos.grupoLateral} data-atual={alvo === rodada}>
            <h3 className={estilos.tituloDoGrupo}>{t[alvo].titulo}</h3>
            <dl className={estilos.resumoLateral}>
              {doutroPasso(alvo).map((campo) => {
                const escolha = escolhaDoCampo(rascunho.escolhas, campo);
                const marca = marcaDaEscolha(escolha);
                const valor = resumoDaEscolha(escolha.valor, marca);
                return (
                  <div key={campo.id} className={estilos.itemLateral}>
                    <dt>{campo.rotulo}</dt>
                    <dd>
                      {valor ? <span>{valor} </span> : null}
                      <MarcaDeOrigem marca={marca} />
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        ))}
      </aside>
    </div>
  );
}
