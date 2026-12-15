import {
  Historia,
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
