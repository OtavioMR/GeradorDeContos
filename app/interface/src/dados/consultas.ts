import { Config, type MudancaDeConfig } from '@gc/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chamar } from './cliente.ts';

/** Uma chave por recurso (05_interface.md, seção 13). O evento `dados-alterados` recarrega só a afetada. */
export const chaves = {
  config: ['config'] as const,
};

export function useConfig() {
  return useQuery({
    queryKey: chaves.config,
    queryFn: ({ signal }) => chamar('/api/config', { esquema: Config, sinal: signal }),
  });
}

export function useMudarConfig() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (mudanca: MudancaDeConfig) =>
      chamar('/api/config', { metodo: 'PATCH', corpo: mudanca, esquema: Config }),
    onSuccess: (nova) => {
      cliente.setQueryData(chaves.config, nova);
    },
  });
}
