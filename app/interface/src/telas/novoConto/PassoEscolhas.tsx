import {
  camposDoContoBasico,
  esquemaDeDecisoes,
  esquemaDeSugestoes,
  escolhaDoCampo,
  marcaDaEscolha,
  valorDaDecisao,
  type Campo,
} from '@gc/compartilhado';
import { Botao } from '../../componentes/Botao.tsx';
import { CampoDaHistoria, type DecisaoDeCampo } from '../../componentes/CampoDaHistoria.tsx';
import { MarcaDeOrigem } from '../../componentes/MarcaDeOrigem.tsx';
import { executarTarefa } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.escolhas;

/** O valor de uma escolha para o painel "Até agora". */
export function resumoDaEscolha(valor: string | undefined, marca: string): string {
  if (marca === 'tanto_faz') return textos.campo.tantoFazExplicacao;
  return valor?.trim() ? valor : '';
}

/** Passo 3: as escolhas do conto básico, com o painel "Até agora" ao lado. */
export function PassoEscolhas({
  controle,
  nomeDaIAleve,
}: {
  controle: ControleDoRascunho;
  nomeDaIAleve: string;
}) {
  const { rascunho, mudarEscolha, garantirSalvo } = controle;
  const campos = camposDoContoBasico();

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

  return (
    <div className={estilos.escolhas}>
      <div>
        <header>
          <h2 className={estilos.subtitulo}>{t.titulo}</h2>
          <p className={estilos.dica}>{t.dica}</p>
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
          <Botao onClick={() => controle.mudar({ passo: 'personagens' }, true)}>
            {textos.novoConto.voltar}
          </Botao>
          <Botao variante="principal" onClick={() => controle.mudar({ passo: 'tamanho' }, true)}>
            {t.continuar}
          </Botao>
        </div>
      </div>

      <aside className={estilos.ateAgora} aria-labelledby="ate-agora">
        <h2 id="ate-agora" className={estilos.subtitulo}>
          {t.atAgora}
        </h2>
        <dl className={estilos.resumoLateral}>
          {campos.map((campo) => {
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
      </aside>
    </div>
  );
}
