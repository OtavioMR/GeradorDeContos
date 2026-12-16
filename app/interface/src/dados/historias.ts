import {
  Historia,
  RespostaDaLixeira,
  RespostaDeDados,
  RespostaDeHistorias,
  type MudancaDeEscolhas,
  type MudancaDeHistoria,
} from '@gc/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chamar } from './cliente.ts';

/**
 * O evento `dados-alterados` com tipo `historias` recarrega a lista e a história afetada
 * (as chaves começam por `historias`).
 */
export const chavesDeHistorias = {
  todas: ['historias'] as const,
  uma: (id: string) => ['historias', id] as const,
};

export function useHistorias() {
  return useQuery({
    queryKey: chavesDeHistorias.todas,
    queryFn: ({ signal }) =>
      chamar('/api/historias', { esquema: RespostaDeHistorias, sinal: signal }),
  });
}

export function useHistoria(id: string | undefined) {
  return useQuery({
    queryKey: chavesDeHistorias.uma(id ?? ''),
    queryFn: ({ signal }) => chamar(`/api/historias/${id}`, { esquema: Historia, sinal: signal }),
    enabled: id !== undefined,
    // O assistente guarda a sua própria cópia enquanto edita: ao abrir, lê sempre do servidor.
    gcTime: 0,
  });
}

export function useCriarHistoria() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: () => chamar('/api/historias', { metodo: 'POST', corpo: {}, esquema: Historia }),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: chavesDeHistorias.todas }),
  });
}

/** Grava só o que mudou. `keepalive`: o pedido termina mesmo se a janela fechar agora. */
export function mudarHistoria(id: string, mudanca: MudancaDeHistoria) {
  return chamar(`/api/historias/${id}`, {
    metodo: 'PATCH',
    corpo: mudanca,
    esquema: Historia,
    keepalive: true,
  });
}

export function mudarEscolhas(id: string, mudanca: MudancaDeEscolhas) {
  return chamar(`/api/historias/${id}/escolhas`, {
    metodo: 'PATCH',
    corpo: mudanca,
    esquema: Historia,
    keepalive: true,
  });
}

/** Renomear, duplicar, arquivar, cor da capa, lixeira e restaurar. */
export function useAcoesDaHistoria() {
  const cliente = useQueryClient();
  const recarregar = () => {
    void cliente.invalidateQueries({ queryKey: chavesDeHistorias.todas });
    void cliente.invalidateQueries({ queryKey: ['dados'] });
  };
  return {
    renomear: useMutation({
      mutationFn: ({ id, titulo }: { id: string; titulo: string }) =>
        chamar(`/api/historias/${id}/renomear`, {
          metodo: 'POST',
          corpo: { titulo },
          esquema: Historia,
        }),
      onSettled: recarregar,
    }),
    mudar: useMutation({
      mutationFn: ({ id, ...mudanca }: MudancaDeHistoria & { id: string }) =>
        mudarHistoria(id, mudanca),
      onSettled: recarregar,
    }),
    duplicar: useMutation({
      mutationFn: (id: string) =>
        chamar(`/api/historias/${id}/duplicar`, { metodo: 'POST', esquema: Historia }),
      onSettled: recarregar,
    }),
    paraALixeira: useMutation({
      mutationFn: (id: string) =>
        chamar(`/api/historias/${id}/lixeira`, { metodo: 'POST', esquema: RespostaDaLixeira }),
      onSettled: recarregar,
    }),
    restaurar: useMutation({
      mutationFn: (idNaLixeira: string) =>
        chamar(`/api/lixeira/${idNaLixeira}/restaurar`, { metodo: 'POST' }),
      onSettled: recarregar,
    }),
  };
}

/** Configurações › Dados. */
export function useDados() {
  return useQuery({
    queryKey: ['dados'],
    queryFn: ({ signal }) => chamar('/api/dados', { esquema: RespostaDeDados, sinal: signal }),
    gcTime: 0,
  });
}

export function useAcoesDeDados() {
  const cliente = useQueryClient();
  const recarregar = () => void cliente.invalidateQueries({ queryKey: ['dados'] });
  return {
    abrirPasta: useMutation({
      mutationFn: () => chamar('/api/dados/abrir', { metodo: 'POST' }),
    }),
    copiar: useMutation({
      mutationFn: () => chamar('/api/dados/copias', { metodo: 'POST' }),
      onSettled: recarregar,
    }),
    esvaziar: useMutation({
      mutationFn: () => chamar('/api/lixeira', { metodo: 'DELETE' }),
      onSettled: recarregar,
    }),
  };
}
