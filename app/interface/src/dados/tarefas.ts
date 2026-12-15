import { RespostaDeTarefa, RetratoDoTrabalho } from '@gc/compartilhado';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { z } from 'zod';
import { textos } from '../textos/pt-BR.ts';
import { chamar } from './cliente.ts';

/** Uma tarefa rápida de IA que não deu certo, com a mensagem pronta para a tela. */
export class ErroDeTarefa extends Error {
  constructor(
    public readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroDeTarefa';
  }
}

export interface PedidoDeTarefaRapida {
  tarefa: string;
  historiaId?: string | undefined;
  parametros?: Record<string, unknown>;
}

const INTERVALO_EM_MS = 250;

/** A mensagem de um erro de IA: o que aconteceu e o que fazer (05_interface.md, seção 9.4). */
export function mensagemDeErroDeIA(codigo: string | undefined): string {
  const mensagens = textos.erros.ia as Record<string, string>;
  return (codigo && mensagens[codigo]) || textos.erros.ia.generico;
}

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

/**
 * Pede uma tarefa rápida (`POST /api/tarefas`), espera o trabalho terminar e devolve o JSON
 * conferido pelo zod. Tarefas rápidas levam segundos, então basta perguntar a cada instante.
 * Se a cota acabar ou o pedido for cancelado, o trabalho é cancelado para não ficar na fila.
 */
export async function executarTarefa<T>(
  pedido: PedidoDeTarefaRapida,
  esquema: z.ZodType<T>,
  sinal?: AbortSignal,
): Promise<T> {
  const { trabalhoId } = await chamar('/api/tarefas', {
    metodo: 'POST',
    corpo: {
      tarefa: pedido.tarefa,
      ...(pedido.historiaId ? { historiaId: pedido.historiaId } : {}),
      parametros: pedido.parametros ?? {},
    },
    esquema: RespostaDeTarefa,
  });

  const cancelar = () =>
    chamar(`/api/trabalhos/${trabalhoId}/cancelar`, {
      metodo: 'POST',
      corpo: { guardarTexto: false },
    }).catch(() => undefined);

  for (;;) {
    if (sinal?.aborted) {
      void cancelar();
      throw new ErroDeTarefa('CANCELADO', textos.erros.ia.cancelado);
    }
    const { trabalho, textos: saidas } = await chamar(`/api/trabalhos/${trabalhoId}`, {
      esquema: RetratoDoTrabalho,
    });

    switch (trabalho.estado) {
      case 'concluido': {
        let bruto: unknown;
        try {
          bruto = JSON.parse(saidas['1'] ?? '');
        } catch {
          throw new ErroDeTarefa('FORMATO_INVALIDO', textos.erros.ia.FORMATO_INVALIDO);
        }
        const conferido = esquema.safeParse(bruto);
        if (!conferido.success) {
          throw new ErroDeTarefa('FORMATO_INVALIDO', textos.erros.ia.FORMATO_INVALIDO);
        }
        return conferido.data;
      }
      case 'falhou':
        throw new ErroDeTarefa(
          trabalho.erro?.codigo ?? 'DESCONHECIDO',
          mensagemDeErroDeIA(trabalho.erro?.codigo),
        );
      case 'aguardando_decisao':
        await cancelar();
        throw new ErroDeTarefa('COTA_ESGOTADA', mensagemDeErroDeIA('COTA_ESGOTADA'));
      case 'cancelado':
      case 'interrompido':
        throw new ErroDeTarefa('CANCELADO', textos.erros.ia.cancelado);
      default:
        await esperar(INTERVALO_EM_MS);
    }
  }
}

export interface EstadoDeTarefa<T> {
  /** O que está acontecendo agora. */
  estado: 'parado' | 'pensando' | 'erro';
  erro: string | undefined;
  /** Pede a tarefa. Devolve `undefined` se deu erro (a mensagem fica em `erro`) ou se foi cancelada. */
  executar(pedido: PedidoDeTarefaRapida): Promise<T | undefined>;
  limpar(): void;
}

/**
 * Uma tarefa rápida ligada a um componente: guarda se está pensando e o erro, e cancela o
 * pedido se o componente sair da tela.
 */
export function useTarefaRapida<T>(esquema: z.ZodType<T>): EstadoDeTarefa<T> {
  const [estado, setEstado] = useState<'parado' | 'pensando' | 'erro'>('parado');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const controle = useRef<AbortController | undefined>(undefined);

  useEffect(() => () => controle.current?.abort(), []);

  const executar = useCallback(
    async (pedido: PedidoDeTarefaRapida): Promise<T | undefined> => {
      controle.current?.abort();
      const meu = new AbortController();
      controle.current = meu;
      setEstado('pensando');
      setErro(undefined);
      try {
        const resultado = await executarTarefa(pedido, esquema, meu.signal);
        if (meu.signal.aborted) return undefined;
        setEstado('parado');
        return resultado;
      } catch (falha) {
        if (meu.signal.aborted) return undefined;
        setEstado('erro');
        setErro(falha instanceof Error ? falha.message : textos.erros.ia.generico);
        return undefined;
      }
    },
    [esquema],
  );

  const limpar = useCallback(() => {
    controle.current?.abort();
    setEstado('parado');
    setErro(undefined);
  }, []);

  return { estado, erro, executar, limpar };
}
