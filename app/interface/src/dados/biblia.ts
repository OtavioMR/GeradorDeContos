import {
  Biblia,
  ItemDaBiblia,
  RespostaDaBiblia,
  RespostaDeAprovarBiblia,
  RespostaDeTarefa,
  type IdDaSecaoDaBiblia,
  type MudancaDeItemDaBiblia,
  type Origem,
  type PedidoDeGerarBiblia,
  type PedidoDeRefazerSecaoDaBiblia,
} from '@gc/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { chamar } from './cliente.ts';
import { chaves } from './consultas.ts';
import { chavesDeHistorias } from './historias.ts';

const ItemCriado = z.object({ biblia: Biblia, item: ItemDaBiblia });

export const chavesDaBiblia = {
  uma: (historiaId: string) => ['biblia', historiaId] as const,
  versao: (historiaId: string, versao: number) => ['biblia', historiaId, 'versao', versao] as const,
};

export function useBiblia(historiaId: string | undefined) {
  return useQuery({
    queryKey: chavesDaBiblia.uma(historiaId ?? ''),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/biblia`, {
        esquema: RespostaDaBiblia,
        sinal: signal,
      }),
    enabled: historiaId !== undefined,
  });
}

export function useVersaoDaBiblia(historiaId: string | undefined, versao: number | undefined) {
  return useQuery({
    queryKey: chavesDaBiblia.versao(historiaId ?? '', versao ?? 0),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/biblia/versoes/${versao}`, {
        esquema: Biblia,
        sinal: signal,
      }),
    enabled: historiaId !== undefined && versao !== undefined,
  });
}

export function useAcoesDaBiblia(historiaId: string) {
  const cliente = useQueryClient();
  const base = `/api/historias/${historiaId}/biblia`;
  const recarregar = () => {
    void cliente.invalidateQueries({ queryKey: chavesDaBiblia.uma(historiaId) });
    void cliente.invalidateQueries({ queryKey: chavesDeHistorias.uma(historiaId) });
    void cliente.invalidateQueries({ queryKey: chavesDeHistorias.todas });
    void cliente.invalidateQueries({ queryKey: chaves.trabalhos });
  };

  return {
    gerar: useMutation({
      mutationFn: ({
        historiaId: alvo,
        ...pedido
      }: PedidoDeGerarBiblia & { historiaId?: string } = {}) =>
        chamar(`/api/historias/${alvo ?? historiaId}/biblia/gerar`, {
          metodo: 'POST',
          corpo: pedido,
          esquema: RespostaDeTarefa,
        }),
      onSettled: (_res, _err, variaveis) => {
        const alvo = variaveis?.historiaId ?? historiaId;
        void cliente.invalidateQueries({ queryKey: chavesDaBiblia.uma(alvo) });
        void cliente.invalidateQueries({ queryKey: chavesDeHistorias.uma(alvo) });
        void cliente.invalidateQueries({ queryKey: chavesDeHistorias.todas });
        void cliente.invalidateQueries({ queryKey: chaves.trabalhos });
      },
    }),
    refazerSecao: useMutation({
      mutationFn: ({
        secaoId,
        ...corpo
      }: PedidoDeRefazerSecaoDaBiblia & { secaoId: IdDaSecaoDaBiblia }) =>
        chamar(`${base}/secoes/${secaoId}/refazer`, {
          metodo: 'POST',
          corpo,
          esquema: RespostaDeTarefa,
        }),
      onSettled: recarregar,
    }),
    editarItem: useMutation({
      mutationFn: ({ itemId, mudanca }: { itemId: string; mudanca: MudancaDeItemDaBiblia }) =>
        chamar(`${base}/itens/${itemId}`, { metodo: 'PATCH', corpo: mudanca, esquema: Biblia }),
      onSuccess: () => recarregar(),
    }),
    adicionarItem: useMutation({
      mutationFn: (pedido: { secaoId: IdDaSecaoDaBiblia; texto: string; origem?: Origem }) =>
        chamar(`${base}/itens`, { metodo: 'POST', corpo: pedido, esquema: ItemCriado }),
      onSuccess: () => recarregar(),
    }),
    removerItem: useMutation({
      mutationFn: (itemId: string) =>
        chamar(`${base}/itens/${itemId}`, { metodo: 'DELETE', esquema: Biblia }),
      onSuccess: () => recarregar(),
    }),
    aprovar: useMutation({
      mutationFn: () =>
        chamar(`${base}/aprovar`, { metodo: 'POST', esquema: RespostaDeAprovarBiblia }),
      onSuccess: () => recarregar(),
    }),
    restaurarVersao: useMutation({
      mutationFn: (versao: number) =>
        chamar(`${base}/versoes/${versao}/restaurar`, { metodo: 'POST', esquema: Biblia }),
      onSuccess: () => recarregar(),
    }),
  };
}
