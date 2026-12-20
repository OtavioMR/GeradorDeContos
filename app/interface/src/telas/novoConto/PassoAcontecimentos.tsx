import {
  AcontecimentosSugeridos,
  MOMENTOS_DO_CONTO,
  novoId,
  type Acontecimento,
  type AcontecimentoSugerido,
  type MomentoDoConto,
} from '@gc/compartilhado';
import { Lightbulb, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { BotaoIcone } from '../../componentes/BotaoIcone.tsx';
import { AreaDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dica } from '../../componentes/Dica.tsx';
import { Opcoes } from '../../componentes/Opcoes.tsx';
import { useTarefaRapida } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import { ModoSurpresa } from './ModoSurpresa.tsx';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.acontecimentos;
const ROTULOS_BASE = MOMENTOS_DO_CONTO.map((momento) => t.momentos[momento]);
const MAXIMO = 30;

const rotuloDoMomento = (momento: Acontecimento['momento']): string[] =>
  typeof momento === 'string' ? [t.momentos[momento]] : [t.capituloEspecifico];

const momentoDoRotulo = (
  rotulo: string | undefined,
  atual: Acontecimento['momento'],
): Acontecimento['momento'] | undefined => {
  if (rotulo === t.capituloEspecifico) {
    return typeof atual === 'object' ? atual : { capitulo: 1 };
  }
  return MOMENTOS_DO_CONTO.find((momento) => t.momentos[momento] === rotulo);
};

/**
 * Rodada 5: os grandes acontecimentos, com o momento aproximado. Eu escrevo os meus, ou peço
 * sugestões à IA e aceito ou descarto cada uma (01_produto.md, seção 5.3).
 */
export function PassoAcontecimentos({
  controle,
  nomeDaIAdePlanejamento,
}: {
  controle: ControleDoRascunho;
  nomeDaIAdePlanejamento: string;
}) {
  const { rascunho } = controle;
  // As surpresas (modo surpresa) ficam escondidas: só `ModoSurpresa` mexe nelas.
  const acontecimentos = rascunho.acontecimentos.filter((item) => item.oculto !== true);
  const surpresas = rascunho.acontecimentos.filter((item) => item.oculto === true);
  /** Quem mexe na lista visível não pode perder as surpresas escondidas. */
  const mudar = (parte: Parameters<ControleDoRascunho['mudar']>[0], naHora?: boolean) =>
    controle.mudar(
      parte.acontecimentos
        ? { ...parte, acontecimentos: [...parte.acontecimentos, ...surpresas] }
        : parte,
      naHora,
    );
  const tarefa = useTarefaRapida(AcontecimentosSugeridos);
  const [sugestoes, setSugestoes] = useState<AcontecimentoSugerido[] | null>(null);
  const [vistas, setVistas] = useState<string[]>([]);

  const pensando = tarefa.estado === 'pensando';

  const trocar = (id: string, parte: Partial<Acontecimento>) =>
    mudar({
      acontecimentos: acontecimentos.map((item) => (item.id === id ? { ...item, ...parte } : item)),
    });

  const adicionar = (descricao: string, momento: MomentoDoConto, naHora: boolean) =>
    mudar(
      {
        acontecimentos: [...acontecimentos, { id: novoId(), descricao, momento, origem: 'eu' }],
      },
      naHora,
    );

  const pedir = async (outros: boolean) => {
    let id: string;
    try {
      id = await controle.garantirSalvo();
    } catch {
      return;
    }
    const evitar = [
      ...acontecimentos.map((item) => item.descricao).filter((texto) => texto.trim() !== ''),
      ...(outros ? vistas : []),
    ];
    const resposta = await tarefa.executar({
      tarefa: 'sugerir_acontecimentos',
      historiaId: id,
      parametros: { evitar },
    });
    if (!resposta) return;
    setSugestoes(resposta.acontecimentos);
    setVistas((antes) => [
      ...(outros ? antes : []),
      ...resposta.acontecimentos.map((a) => a.descricao),
    ]);
  };

  const tirarDaLista = (sugestao: AcontecimentoSugerido) =>
    setSugestoes((lista) => (lista ?? []).filter((item) => item !== sugestao));

  return (
    <div className={estilos.passo}>
      <header>
        <h2 className={estilos.subtitulo}>{t.titulo}</h2>
        <p className={estilos.dica}>{t.dica}</p>
      </header>

      {acontecimentos.length === 0 ? (
        <p className={estilos.dica}>{t.vazio}</p>
      ) : (
        <ul className={estilos.acontecimentos}>
          {acontecimentos.map((item, indice) => (
            <li key={item.id} className={estilos.acontecimento}>
              <AreaDeTexto
                rotulo={t.descricao(indice + 1)}
                placeholder={t.exemplo}
                value={item.descricao}
                maxLength={300}
                onChange={(evento) => trocar(item.id, { descricao: evento.target.value })}
                onBlur={() => void controle.salvarAgora()}
              />
              <div>
                <Opcoes
                  rotulo={t.momento(indice + 1)}
                  opcoes={
                    rascunho.tipo === 'serie'
                      ? [...ROTULOS_BASE, t.capituloEspecifico]
                      : ROTULOS_BASE
                  }
                  valores={rotuloDoMomento(item.momento)}
                  permiteOutra={false}
                  aoMudar={([rotulo]) => {
                    const momento = momentoDoRotulo(rotulo, item.momento);
                    if (momento) {
                      mudar(
                        {
                          acontecimentos: acontecimentos.map((outro) =>
                            outro.id === item.id ? { ...outro, momento } : outro,
                          ),
                        },
                        true,
                      );
                    }
                  }}
                />
                {rascunho.tipo === 'serie' && typeof item.momento === 'object' ? (
                  <div className={estilos.seletorCapituloAcontecimento}>
                    <select
                      className={estilos.seletorSimples}
                      aria-label={t.qualCapitulo(indice + 1)}
                      value={Math.min(item.momento.capitulo, rascunho.capitulosPlanejados)}
                      onChange={(evento) => {
                        const capitulo = Number(evento.target.value);
                        mudar(
                          {
                            acontecimentos: acontecimentos.map((outro) =>
                              outro.id === item.id ? { ...outro, momento: { capitulo } } : outro,
                            ),
                          },
                          true,
                        );
                      }}
                    >
                      {Array.from({ length: rascunho.capitulosPlanejados }, (_, i) => i + 1).map(
                        (n) => (
                          <option key={n} value={n}>
                            {t.opcaoCapitulo(n)}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                ) : null}
              </div>
              <BotaoIcone
                rotulo={t.tirar(indice + 1)}
                icone={<Trash2 size={18} strokeWidth={1.5} aria-hidden="true" />}
                onClick={() =>
                  mudar(
                    { acontecimentos: acontecimentos.filter((outro) => outro.id !== item.id) },
                    true,
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}

      <div className={estilos.linha}>
        <Botao
          icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
          disabled={acontecimentos.length >= MAXIMO}
          onClick={() => adicionar('', 'meio', true)}
        >
          {t.adicionar}
        </Botao>
        <Dica texto={textos.campo.usaIa(nomeDaIAdePlanejamento)}>
          <Botao
            icone={<Lightbulb size={16} strokeWidth={1.5} aria-hidden="true" />}
            ocupado={pensando && sugestoes === null}
            disabled={pensando}
            onClick={() => void pedir(false)}
          >
            {pensando && sugestoes === null ? textos.campo.pensando : t.sugerir}
          </Botao>
        </Dica>
      </div>
      {tarefa.erro ? (
        <p className={estilos.erro} role="alert">
          {tarefa.erro}
        </p>
      ) : null}

      {sugestoes ? (
        <section className={estilos.sugestoes} aria-labelledby="acontecimentos-sugeridos">
          <h3 id="acontecimentos-sugeridos" className={estilos.tituloDoBloco}>
            {t.sugestoes}
          </h3>
          {sugestoes.length === 0 ? (
            <p className={estilos.dica}>{t.semSugestoes}</p>
          ) : (
            <ul className={estilos.listaDeSugestoes} aria-busy={pensando || undefined}>
              {sugestoes.map((sugestao) => (
                <li key={sugestao.descricao} className={estilos.sugestao}>
                  <div className={estilos.dadosDoMembro}>
                    <strong>{sugestao.descricao}</strong>
                    <span className={estilos.dica}>
                      {t.noMomento(t.momentos[sugestao.momento])}
                    </span>
                    <span className={estilos.dica}>{t.motivo(sugestao.motivo)}</span>
                  </div>
                  <div className={estilos.linha}>
                    <Botao
                      disabled={pensando || acontecimentos.length >= MAXIMO}
                      onClick={() => {
                        adicionar(sugestao.descricao, sugestao.momento, true);
                        tirarDaLista(sugestao);
                      }}
                    >
                      {t.aceitar}
                      <span className="soParaLeitorDeTela">
                        {textos.geral.doisPontos(sugestao.descricao)}
                      </span>
                    </Botao>
                    <Botao
                      variante="discreto"
                      disabled={pensando}
                      onClick={() => tirarDaLista(sugestao)}
                    >
                      {t.descartar}
                      <span className="soParaLeitorDeTela">
                        {textos.geral.doisPontos(sugestao.descricao)}
                      </span>
                    </Botao>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className={estilos.linha}>
            <Dica texto={textos.campo.usaIa(nomeDaIAdePlanejamento)}>
              <Botao variante="discreto" ocupado={pensando} onClick={() => void pedir(true)}>
                {pensando ? textos.campo.pensando : t.sugerirOutros}
              </Botao>
            </Dica>
            <Botao variante="discreto" onClick={() => setSugestoes(null)}>
              {t.fechar}
            </Botao>
          </div>
        </section>
      ) : null}

      <ModoSurpresa controle={controle} nomeDaIAdePlanejamento={nomeDaIAdePlanejamento} />

      <div className={estilos.rodape}>
        <Botao onClick={() => controle.irPara(controle.anterior ?? 'premissa')}>
          {textos.novoConto.voltar}
        </Botao>
        <Botao variante="principal" onClick={() => controle.irPara(controle.proximo ?? 'resumo')}>
          {textos.novoConto.passos[controle.proximo ?? 'resumo']}
        </Botao>
      </div>
    </div>
  );
}
