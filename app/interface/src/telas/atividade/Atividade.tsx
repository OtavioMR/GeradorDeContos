import { modeloPorId, type Trabalho } from '@gc/compartilhado';
import type { ReactNode } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { CartaoDeDecisao } from '../../componentes/CartaoDeDecisao.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import { useAcaoDeTrabalho, useTrabalhos } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import { formatarDia, formatarDuracao, formatarHora } from '../../utilidades/formatar.ts';
import { useAgora } from '../../utilidades/useAgora.ts';
import estilos from './Atividade.module.css';

const t = textos.atividade;

/** O nome do trabalho em palavras: o que ele faz. */
export function nomeDoTrabalho(trabalho: Trabalho): string {
  if (trabalho.receita === 'gerar_capitulo' || trabalho.receita === 'continuar_capitulo') {
    const capitulo = trabalho.capitulo ?? 1;
    if (trabalho.parametros.soPlano === true) return t.receitas.soPlano(capitulo);
    return t.receitas[trabalho.receita](capitulo);
  }
  const tarefa = trabalho.passos[0]?.tarefa;
  return tarefa ? t.tarefas[tarefa] : trabalho.receita;
}

function legendaDoEstado(trabalho: Trabalho): string {
  switch (trabalho.estado) {
    case 'na_fila':
      return t.naFila;
    case 'pausado':
      return t.pausado;
    case 'interrompido':
      return t.interrompido;
    case 'falhou':
      return trabalho.erro?.mensagem ?? t.falhou;
    case 'cancelado':
      return t.cancelado;
    case 'concluido':
      return t.concluido;
    default:
      return '';
  }
}

function LinhaDeTrabalho({ trabalho, agora }: { trabalho: Trabalho; agora: Date }) {
  const acao = useAcaoDeTrabalho();
  const rodando = trabalho.passos.find((passo) => passo.estado === 'rodando');
  const modelo = trabalho.passos.find((passo) => passo.modelo)?.modelo;
  const terminado = trabalho.terminadoEm !== undefined;
  const duracao = formatarDuracao(
    trabalho.iniciadoEm,
    terminado ? new Date(trabalho.terminadoEm ?? agora) : agora,
  );
  const palavras = trabalho.passos.reduce((soma, passo) => soma + (passo.palavras ?? 0), 0);

  const detalhes = [
    rodando ? t.resumo.passo(rodando.rotulo) : legendaDoEstado(trabalho),
    duracao ? t.resumo.tempo(duracao) : '',
    modelo ? (modeloPorId(modelo)?.nome ?? modelo) : '',
    terminado && palavras > 0 ? t.resumo.palavras(palavras) : '',
    terminado ? formatarDia(trabalho.terminadoEm, agora) : '',
  ].filter(Boolean);

  const ocupado = acao.isPending;
  const pedir = (pedido: Parameters<typeof acao.mutate>[0]) => acao.mutate(pedido);

  return (
    <li className={estilos.linha}>
      <div className={estilos.texto}>
        <span className={estilos.nome}>{nomeDoTrabalho(trabalho)}</span>
        <span className={estilos.detalhes}>{detalhes.join(', ')}</span>
      </div>
      <div className={estilos.acoes}>
        {(trabalho.estado === 'rodando' || trabalho.estado === 'na_fila') && (
          <>
            <Botao
              variante="discreto"
              disabled={ocupado}
              onClick={() => pedir({ acao: 'pausar', id: trabalho.id })}
            >
              {t.pausar}
            </Botao>
            <Botao
              variante="discreto"
              disabled={ocupado}
              onClick={() => pedir({ acao: 'cancelar', id: trabalho.id })}
            >
              {t.cancelar}
            </Botao>
          </>
        )}
        {(trabalho.estado === 'pausado' ||
          trabalho.estado === 'interrompido' ||
          trabalho.estado === 'falhou') && (
          <>
            <Botao disabled={ocupado} onClick={() => pedir({ acao: 'continuar', id: trabalho.id })}>
              {t.continuar}
            </Botao>
            <Botao
              variante="discreto"
              disabled={ocupado}
              onClick={() => pedir({ acao: 'cancelar', id: trabalho.id })}
            >
              {t.cancelar}
            </Botao>
          </>
        )}
        {trabalho.estado === 'cancelado' &&
          trabalho.passos.some((passo) => passo.estado !== 'concluido') && (
            <Botao
              variante="discreto"
              disabled={ocupado}
              onClick={() => pedir({ acao: 'continuar', id: trabalho.id })}
            >
              {t.continuar}
            </Botao>
          )}
      </div>
    </li>
  );
}

export function rotuloDaOpcao(opcao: string, ate: string | undefined): string {
  if (opcao === 'parar') return t.decisao.parar;
  if (opcao === 'esperar') {
    const hora = formatarHora(ate);
    return hora ? t.decisao.esperar(hora) : t.decisao.esperarSemHora;
  }
  if (opcao.startsWith('trocar:')) {
    const id = opcao.slice('trocar:'.length);
    return t.decisao.trocar(modeloPorId(id)?.nome ?? id);
  }
  return opcao;
}

function DecisaoDeTrabalho({ trabalho }: { trabalho: Trabalho }) {
  const acao = useAcaoDeTrabalho();
  const decisao = trabalho.decisao;
  if (!decisao) return null;
  const hora = formatarHora(decisao.ate);
  const esperando = trabalho.agendadoPara ? formatarHora(trabalho.agendadoPara) : '';

  return (
    <li className={estilos.decisao}>
      <CartaoDeDecisao
        titulo={`${nomeDoTrabalho(trabalho)}: ${t.decisao.cotaTitulo.toLowerCase()}`}
        acoes={
          esperando ? (
            <>
              <span className={estilos.detalhes}>{t.esperandoAte(esperando)}</span>
              <Botao
                variante="discreto"
                disabled={acao.isPending}
                onClick={() => acao.mutate({ acao: 'decidir', id: trabalho.id, opcao: 'parar' })}
              >
                {t.decisao.parar}
              </Botao>
            </>
          ) : (
            decisao.opcoes.map((opcao) => (
              <Botao
                key={opcao}
                variante={opcao === 'parar' ? 'discreto' : 'normal'}
                disabled={acao.isPending}
                onClick={() => acao.mutate({ acao: 'decidir', id: trabalho.id, opcao })}
              >
                {rotuloDaOpcao(opcao, decisao.ate)}
              </Botao>
            ))
          )
        }
      >
        {hora ? t.decisao.cotaTextoComHora(hora) : t.decisao.cotaTexto}
      </CartaoDeDecisao>
    </li>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className={estilos.secao}>
      <h2 className={estilos.subtitulo}>{titulo}</h2>
      <ul className={estilos.lista}>{children}</ul>
    </section>
  );
}

/** Trabalhos em andamento, os que precisam de mim e os recentes (05_interface.md, seção 6.8). */
export function Atividade() {
  const { data: trabalhos } = useTrabalhos();
  const agora = useAgora(5_000);
  const todos = trabalhos ?? [];

  const precisa = todos.filter((trabalho) => trabalho.estado === 'aguardando_decisao');
  const andando = todos.filter(
    (trabalho) => trabalho.estado === 'rodando' || trabalho.estado === 'na_fila',
  );
  const parados = todos.filter(
    (trabalho) =>
      trabalho.estado === 'pausado' ||
      trabalho.estado === 'interrompido' ||
      trabalho.estado === 'falhou',
  );
  const recentes = todos
    .filter((trabalho) => trabalho.estado === 'concluido' || trabalho.estado === 'cancelado')
    .sort((a, b) => (b.terminadoEm ?? '').localeCompare(a.terminadoEm ?? ''));

  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <TituloDeTela>{t.titulo}</TituloDeTela>
      </header>

      {todos.length === 0 ? <Vazio>{t.vazio}</Vazio> : null}
      {todos.length > 0 && andando.length === 0 && precisa.length === 0 && parados.length === 0 ? (
        <p className={estilos.nada}>{t.vazio}</p>
      ) : null}

      {precisa.length > 0 ? (
        <Secao titulo={t.precisaDeVoce}>
          {precisa.map((trabalho) => (
            <DecisaoDeTrabalho key={trabalho.id} trabalho={trabalho} />
          ))}
        </Secao>
      ) : null}
      {andando.length > 0 ? (
        <Secao titulo={t.agora}>
          {andando.map((trabalho) => (
            <LinhaDeTrabalho key={trabalho.id} trabalho={trabalho} agora={agora} />
          ))}
        </Secao>
      ) : null}
      {parados.length > 0 ? (
        <Secao titulo={t.paradosEPausados}>
          {parados.map((trabalho) => (
            <LinhaDeTrabalho key={trabalho.id} trabalho={trabalho} agora={agora} />
          ))}
        </Secao>
      ) : null}
      {recentes.length > 0 ? (
        <Secao titulo={t.recentes}>
          {recentes.map((trabalho) => (
            <LinhaDeTrabalho key={trabalho.id} trabalho={trabalho} agora={agora} />
          ))}
        </Secao>
      ) : null}
    </div>
  );
}
