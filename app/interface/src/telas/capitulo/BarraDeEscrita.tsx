import { modeloPorId, type Trabalho } from '@gc/compartilhado';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { BarraDeCenas } from '../../componentes/BarraDeCenas.tsx';
import { CartaoDeDecisao } from '../../componentes/CartaoDeDecisao.tsx';
import { useAcaoDeTrabalho } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import { formatarDuracao, formatarHora } from '../../utilidades/formatar.ts';
import { useAgora } from '../../utilidades/useAgora.ts';
import { rotuloDaOpcao } from '../atividade/Atividade.tsx';
import estilos from './Capitulo.module.css';

const t = textos.escrevendo;

/** Os passos que escrevem texto (o plano de cenas não conta como cena). */
const passosDeEscrita = (trabalho: Trabalho) =>
  trabalho.passos.filter(
    (passo) =>
      passo.tarefa !== 'plano_de_cenas' &&
      passo.tarefa !== 'localizar_mudanca' &&
      passo.tarefa !== 'registrar_continuidade' &&
      passo.tarefa !== 'revisar_capitulo',
  );

export function nomeDaCota(idDoModelo: string | undefined): string {
  if (!idDoModelo) return t.cotas.claude;
  const provedor = modeloPorId(idDoModelo)?.provedor;
  if (provedor === 'falso') return t.cotas.falso;
  if (provedor === 'agy')
    return idDoModelo.startsWith('agy-claude') ? t.cotas.agyClaude : t.cotas.agyGemini;
  return t.cotas.claude;
}

/** Em que cena o trabalho está: a que está rodando, ou a primeira que ainda falta. */
export function cenaDoTrabalho(trabalho: Trabalho): {
  atual: number;
  total: number;
  feitas: number;
} {
  const passos = passosDeEscrita(trabalho);
  const feitas = passos.filter((passo) => passo.estado === 'concluido').length;
  const indiceDoRodando = passos.findIndex((passo) => passo.estado === 'rodando');
  const atual = indiceDoRodando >= 0 ? indiceDoRodando + 1 : Math.min(feitas + 1, passos.length);
  return { atual, total: passos.length, feitas };
}

/**
 * A barra presa no topo enquanto o capítulo é escrito: cena, tempo, quem escreve, Pausar e
 * Cancelar (que pergunta se guarda o texto). Quando a cota acaba, o cartão de decisão aparece aqui.
 */
export function BarraDeEscrita({ trabalho, capitulo }: { trabalho: Trabalho; capitulo: number }) {
  const acao = useAcaoDeTrabalho();
  const agora = useAgora(1000);
  const [perguntando, setPerguntando] = useState(false);
  const [pausando, setPausando] = useState(false);

  const planejando =
    trabalho.passos.find((passo) => passo.estado === 'rodando')?.tarefa === 'plano_de_cenas';
  const { atual, total, feitas } = cenaDoTrabalho(trabalho);
  const modelo = trabalho.passos.find((passo) => passo.modelo)?.modelo;
  const rodando = trabalho.estado === 'rodando';
  const mudanca = trabalho.receita === 'mudar_algo' || trabalho.receita === 'ajuste_rapido';
  const procurando =
    trabalho.passos.find((passo) => passo.estado === 'rodando')?.tarefa === 'localizar_mudanca';
  const registrandoContinuidade =
    trabalho.passos.find((passo) => passo.estado === 'rodando')?.tarefa ===
    'registrar_continuidade';
  const revisando =
    trabalho.passos.find((passo) => passo.estado === 'rodando')?.tarefa === 'revisar_capitulo';
  const ocupado = acao.isPending;

  const titulo = mudanca ? textos.ajustes.mudando(capitulo) : t.titulo(capitulo);
  const rotulo = revisando
    ? t.revisandoCapitulo
    : registrandoContinuidade
      ? t.registrandoContinuidade
      : procurando
        ? textos.ajustes.procurando
        : planejando
          ? t.planejando
          : trabalho.parametros.cenaExtra === true
            ? t.cenaExtra
            : total > 1
              ? t.cena(atual, total)
              : t.escrevendoOCapitulo;

  if (trabalho.estado === 'aguardando_decisao' && trabalho.decisao) {
    const hora = formatarHora(trabalho.decisao.ate);
    const esperando = trabalho.agendadoPara ? formatarHora(trabalho.agendadoPara) : '';
    return (
      <div className={estilos.decisao}>
        <CartaoDeDecisao
          titulo={t.cotaTitulo(nomeDaCota(modelo))}
          acoes={
            esperando ? (
              <>
                <span className={estilos.legenda}>{t.esperandoAte(esperando)}</span>
                <Botao
                  variante="discreto"
                  disabled={ocupado}
                  onClick={() => acao.mutate({ acao: 'decidir', id: trabalho.id, opcao: 'parar' })}
                >
                  {textos.atividade.decisao.parar}
                </Botao>
              </>
            ) : (
              trabalho.decisao.opcoes.map((opcao) => (
                <Botao
                  key={opcao}
                  variante={opcao === 'parar' ? 'discreto' : 'normal'}
                  disabled={ocupado}
                  onClick={() => acao.mutate({ acao: 'decidir', id: trabalho.id, opcao })}
                >
                  {rotuloDaOpcao(opcao, trabalho.decisao?.ate)}
                </Botao>
              ))
            )
          }
        >
          {`${feitas > 0 ? t.cotaTexto(feitas) : t.cotaTextoSemCena}${hora ? ` ${t.cotaRenova(hora)}` : ''}`}
        </CartaoDeDecisao>
      </div>
    );
  }

  return (
    <div className={estilos.barra} role="region" aria-label={titulo}>
      <div className={estilos.linhaDaBarra}>
        <strong className={estilos.tituloDaBarra}>{titulo}</strong>
        {total > 1 ? (
          <BarraDeCenas total={total} feitas={feitas} rodando={rodando && !planejando} />
        ) : null}
        <span>{rotulo}</span>
        <span className={estilos.legenda}>{formatarDuracao(trabalho.iniciadoEm, agora)}</span>
        {modelo ? (
          <span className={estilos.legenda}>{modeloPorId(modelo)?.nome ?? modelo}</span>
        ) : null}
        <span className={estilos.espaco} />
        {perguntando ? (
          <div className={estilos.pergunta} role="group" aria-label={t.guardarOTexto}>
            <span>{t.guardarOTexto}</span>
            <Botao
              variante="principal"
              disabled={ocupado}
              onClick={() => acao.mutate({ acao: 'cancelar', id: trabalho.id, guardarTexto: true })}
            >
              {t.guardar}
            </Botao>
            <Botao
              disabled={ocupado}
              onClick={() =>
                acao.mutate({ acao: 'cancelar', id: trabalho.id, guardarTexto: false })
              }
            >
              {t.descartar}
            </Botao>
            <Botao variante="discreto" onClick={() => setPerguntando(false)}>
              {t.voltar}
            </Botao>
          </div>
        ) : (
          <>
            <Botao
              disabled={ocupado || pausando || !rodando}
              onClick={() => {
                setPausando(true);
                acao.mutate({ acao: 'pausar', id: trabalho.id });
              }}
            >
              {pausando ? t.pausando : t.pausar}
            </Botao>
            <Botao
              variante="discreto"
              onClick={() =>
                // Uma mudança cancelada não deixa texto pela metade: nada a perguntar.
                mudanca
                  ? acao.mutate({ acao: 'cancelar', id: trabalho.id, guardarTexto: false })
                  : setPerguntando(true)
              }
            >
              {t.cancelar}
            </Botao>
          </>
        )}
      </div>
    </div>
  );
}
