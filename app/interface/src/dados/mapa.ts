import {
  MapaDeCapitulos,
  RespostaDeMudarTotal,
  RespostaDeTarefa,
  RespostaDoMapa,
  type MudancaDeCapituloDoMapa,
  type PedidoDeGerarMapa,
  type PedidoDeRefazerCapituloDoMapa,
  type PedidoParaDividirCapitulo,
  type PedidoParaJuntarCapitulos,
  type PedidoParaMudarTotal,
  type PedidoParaTransformarEmSerie,
  type PedidoParaReordenarMapa,
} from '@gc/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chamar } from './cliente.ts';
import { chaves } from './consultas.ts';
import { chavesDeHistorias } from './historias.ts';

export const chavesDoMapa = {
  uma: (historiaId: string) => ['mapa', historiaId] as const,
  versao: (historiaId: string, versao: number) => ['mapa', historiaId, 'versao', versao] as const,
};

export function useMapa(historiaId: string | undefined) {
  return useQuery({
    queryKey: chavesDoMapa.uma(historiaId ?? ''),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/mapa`, {
        esquema: RespostaDoMapa,
        sinal: signal,
      }),
    enabled: historiaId !== undefined,
  });
}

export function useVersaoDoMapa(historiaId: string | undefined, versao: number | undefined) {
  return useQuery({
    queryKey: chavesDoMapa.versao(historiaId ?? '', versao ?? 0),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/mapa/versoes/${versao}`, {
        esquema: MapaDeCapitulos,
        sinal: signal,
      }),
    enabled: historiaId !== undefined && versao !== undefined,
  });
}

export function useAcoesDoMapa(historiaId: string) {
  const cliente = useQueryClient();
  const base = `/api/historias/${historiaId}/mapa`;
  const recarregar = () => {
    void cliente.invalidateQueries({ queryKey: chavesDoMapa.uma(historiaId) });
    void cliente.invalidateQueries({ queryKey: chavesDeHistorias.uma(historiaId) });
    void cliente.invalidateQueries({ queryKey: chavesDeHistorias.todas });
    void cliente.invalidateQueries({ queryKey: chaves.trabalhos });
  };

  return {
    gerar: useMutation({
      mutationFn: (pedido: PedidoDeGerarMapa = {}) =>
        chamar(`${base}/gerar`, {
          metodo: 'POST',
          corpo: pedido,
          esquema: RespostaDeTarefa,
        }),
      onSettled: recarregar,
    }),
    refazerCapitulo: useMutation({
      mutationFn: ({ numero, ...corpo }: PedidoDeRefazerCapituloDoMapa & { numero: number }) =>
        chamar(`${base}/capitulos/${numero}/refazer`, {
          metodo: 'POST',
          corpo,
          esquema: RespostaDeTarefa,
        }),
      onSettled: recarregar,
    }),
    editarCapitulo: useMutation({
      mutationFn: ({ numero, mudanca }: { numero: number; mudanca: MudancaDeCapituloDoMapa }) =>
        chamar(`${base}/capitulos/${numero}`, {
          metodo: 'PATCH',
          corpo: mudanca,
          esquema: MapaDeCapitulos,
        }),
      onSuccess: recarregar,
    }),
    mudarTotal: useMutation({
      mutationFn: (pedido: PedidoParaMudarTotal) =>
        chamar(`${base}/total`, {
          metodo: 'POST',
          corpo: pedido,
          esquema: RespostaDeMudarTotal,
        }),
      onSettled: recarregar,
    }),
    reordenar: useMutation({
      mutationFn: (pedido: PedidoParaReordenarMapa) =>
        chamar(`${base}/reordenar`, {
          metodo: 'POST',
          corpo: pedido,
          esquema: MapaDeCapitulos,
        }),
      onSuccess: recarregar,
    }),
    juntar: useMutation({
      mutationFn: (pedido: PedidoParaJuntarCapitulos) =>
        chamar(`${base}/juntar`, {
          metodo: 'POST',
          corpo: pedido,
          esquema: MapaDeCapitulos,
        }),
      onSuccess: recarregar,
    }),
    dividir: useMutation({
      mutationFn: (pedido: PedidoParaDividirCapitulo) =>
        chamar(`${base}/dividir`, {
          metodo: 'POST',
          corpo: pedido,
          esquema: MapaDeCapitulos,
        }),
      onSuccess: recarregar,
    }),
    restaurarVersao: useMutation({
      mutationFn: (versao: number) =>
        chamar(`${base}/versoes/${versao}/restaurar`, {
          metodo: 'POST',
          esquema: MapaDeCapitulos,
        }),
      onSuccess: recarregar,
    }),
  };
}

export function useTransformarEmSerie(historiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (pedido: PedidoParaTransformarEmSerie) =>
      chamar(`/api/historias/${historiaId}/transformar-em-serie`, {
        metodo: 'POST',
        corpo: pedido,
        esquema: RespostaDeTarefa,
      }),
    onSettled: () => void cliente.invalidateQueries({ queryKey: chaves.trabalhos }),
  });
}
