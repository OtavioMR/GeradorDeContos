import {
  RITMO_PADRAO,
  passosDoPlanejamento,
  type Historia,
  type Trabalho,
} from '@gc/compartilhado';
import { textos } from '../../textos/pt-BR.ts';

const t = textos.biblioteca;

export type Grupo = 'planejando' | 'escrevendo' | 'pronta';

export interface Situacao {
  texto: string;
  grupo: Grupo;
  /** Há um trabalho de IA rodando nesta história. */
  rodando: boolean;
  /** A fita dourada: de 0 a 1 (num conto, cheia quando pronto; numa série, escritos / planejados). */
  progresso: number;
}

/** A situação em palavras. "Escrevendo" só vale com um trabalho rodando de verdade. */
export function situacaoDe(historia: Historia, trabalhos: Trabalho[] = []): Situacao {
  const rodando = trabalhos.some(
    (trabalho) =>
      trabalho.historiaId === historia.id &&
      (trabalho.estado === 'rodando' || trabalho.estado === 'na_fila'),
  );
  const totalPlanejado =
    historia.tipo === 'serie' && historia.serie ? historia.serie.capitulosPlanejados : 1;
  const progresso = Math.min(1, historia.progresso.capitulosEscritos / Math.max(1, totalPlanejado));
  if (rodando) return { texto: t.escrevendoNaCapa, grupo: 'escrevendo', rodando, progresso };
  if (historia.situacao === 'biblia_pronta' && progresso === 0) {
    return { texto: t.bibliaPronta, grupo: 'planejando', rodando, progresso };
  }
  const passo = historia.rascunhoDoPassoAPasso?.passo;
  if (passo) {
    const passos = passosDoPlanejamento(
      historia.tipo,
      historia.rascunhoDoPassoAPasso?.ritmo ?? RITMO_PADRAO,
    );
    const texto =
      passo === 'resumo'
        ? t.planejamentoPronto
        : t.planejando(Math.max(passos.indexOf(passo), 0) + 1, passos.length);
    return { texto, grupo: 'planejando', rodando, progresso };
  }
  if (historia.situacao === 'concluida') {
    return { texto: t.pronto, grupo: 'pronta', rodando, progresso: 1 };
  }
  if (historia.situacao === 'escrevendo' || historia.situacao === 'pausada') {
    if (historia.tipo === 'serie' && historia.progresso.capitulosEscritos > 0) {
      return {
        texto: t.capitulosNaCapa(historia.progresso.capitulosEscritos, totalPlanejado),
        grupo: 'escrevendo',
        rodando,
        progresso,
      };
    }
    return { texto: t.parouNoMeio, grupo: 'escrevendo', rodando, progresso };
  }
  return progresso >= 1
    ? { texto: t.pronto, grupo: 'pronta', rodando, progresso }
    : { texto: t.planejandoCurto, grupo: 'planejando', rodando, progresso };
}

export const tituloDe = (historia: Historia) =>
  historia.titulo.trim() || (historia.tipo === 'serie' ? t.semTituloSerie : t.semTitulo);
