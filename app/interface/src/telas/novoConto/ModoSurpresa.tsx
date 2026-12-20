import {
  SurpresasPlanejadas,
  capituloDoAcontecimento,
  novoId,
  type Acontecimento,
  type SurpresaPlanejada,
} from '@gc/compartilhado';
import { Sparkles, Trash2 } from 'lucide-react';
import { Botao } from '../../componentes/Botao.tsx';
import { BotaoIcone } from '../../componentes/BotaoIcone.tsx';
import { Dica } from '../../componentes/Dica.tsx';
import { useTarefaRapida } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.acontecimentos.surpresa;
const MAXIMO_DE_SURPRESAS = 5;

/** Onde a surpresa cai, sem dizer o que ela é. */
export function ondeCaiASurpresa(surpresa: Acontecimento, serie: boolean, total: number): string {
  if (serie) return t.planejadaNoCapitulo(capituloDoAcontecimento(surpresa.momento, total));
  const momento = typeof surpresa.momento === 'string' ? surpresa.momento : 'meio';
  return t.planejadaNoMomento(t.momentos[momento]);
}

/** Transforma o que a IA planejou em acontecimentos ocultos. */
function comoAcontecimento(
  surpresa: SurpresaPlanejada,
  serie: boolean,
  total: number,
): Acontecimento {
  return {
    id: novoId(),
    descricao: surpresa.descricao.trim(),
    momento: serie
      ? { capitulo: Math.min(Math.max(surpresa.capitulo, 1), total) }
      : surpresa.momento,
    origem: 'ia',
    oculto: true,
  };
}

/**
 * Modo surpresa (01_produto.md, seção 5.3): a IA planeja reviravoltas que ficam escondidas de mim.
 * Aqui só aparece onde cada uma cai ("Uma surpresa planejada para o capítulo 9"), nunca o conteúdo.
 */
export function ModoSurpresa({
  controle,
  nomeDaIAdePlanejamento,
}: {
  controle: ControleDoRascunho;
  nomeDaIAdePlanejamento: string;
}) {
  const { rascunho, mudar } = controle;
  const serie = rascunho.tipo === 'serie';
  const total = serie ? rascunho.capitulosPlanejados : 1;
  const tarefa = useTarefaRapida(SurpresasPlanejadas);
  const pensando = tarefa.estado === 'pensando';
  const surpresas = rascunho.acontecimentos.filter((item) => item.oculto === true);

  const planejar = async () => {
    let id: string;
    try {
      id = await controle.garantirSalvo();
    } catch {
      return;
    }
    const resposta = await tarefa.executar({
      tarefa: 'planejar_surpresas',
      historiaId: id,
      parametros: { quantas: Math.min(2, MAXIMO_DE_SURPRESAS - surpresas.length) },
    });
    if (!resposta) return;
    const novas = resposta.surpresas
      .slice(0, MAXIMO_DE_SURPRESAS - surpresas.length)
      .map((item) => comoAcontecimento(item, serie, total));
    mudar({ acontecimentos: [...rascunho.acontecimentos, ...novas] }, true);
  };

  return (
    <section className={estilos.sugestoes} aria-labelledby="modo-surpresa">
      <h3 id="modo-surpresa" className={estilos.tituloDoBloco}>
        {t.titulo}
      </h3>
      <p className={estilos.dica}>{t.dica}</p>
      {surpresas.length === 0 ? (
        <p className={estilos.dica}>{t.vazio}</p>
      ) : (
        <ul className={estilos.acontecimentos}>
          {surpresas.map((item, indice) => (
            <li key={item.id} className={estilos.linhaDeSurpresa}>
              <span>{ondeCaiASurpresa(item, serie, total)}</span>
              <BotaoIcone
                rotulo={t.tirar(indice + 1)}
                icone={<Trash2 size={18} strokeWidth={1.5} aria-hidden="true" />}
                onClick={() =>
                  mudar(
                    {
                      acontecimentos: rascunho.acontecimentos.filter(
                        (outro) => outro.id !== item.id,
                      ),
                    },
                    true,
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
      <div className={estilos.linha}>
        <Dica texto={textos.campo.usaIa(nomeDaIAdePlanejamento)}>
          <Botao
            icone={<Sparkles size={16} strokeWidth={1.5} aria-hidden="true" />}
            ocupado={pensando}
            disabled={pensando || surpresas.length >= MAXIMO_DE_SURPRESAS}
            onClick={() => void planejar()}
          >
            {pensando ? textos.campo.pensando : surpresas.length > 0 ? t.planejarMais : t.planejar}
          </Botao>
        </Dica>
        {surpresas.length >= MAXIMO_DE_SURPRESAS ? (
          <span className={estilos.dica}>{t.limite}</span>
        ) : null}
      </div>
      {tarefa.erro ? (
        <p className={estilos.erro} role="alert">
          {tarefa.erro}
        </p>
      ) : null}
    </section>
  );
}
