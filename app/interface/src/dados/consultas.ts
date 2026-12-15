import {
  Config,
  EstadoDasIAs,
  RespostaDeTrabalhos,
  ResultadoDoTesteDeIA,
  type MudancaDeConfig,
} from '@gc/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chamar } from './cliente.ts';

/** Uma chave por recurso (05_interface.md, seção 13). O evento `dados-alterados` recarrega só a afetada. */
export const chaves = {
  config: ['config'] as const,
  ia: ['ia'] as const,
  trabalhos: ['trabalhos'] as const,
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

export function useEstadoDasIAs() {
  return useQuery({
    queryKey: chaves.ia,
    queryFn: ({ signal }) => chamar('/api/ia', { esquema: EstadoDasIAs, sinal: signal }),
  });
}

/** Testar IAs: uma chamada mínima a cada IA. Gasta um pouquinho de cota, só quando eu pedir. */
export function useTestarIAs() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: () =>
      chamar('/api/ia/testar', {
        metodo: 'POST',
        corpo: {},
        esquema: ResultadoDoTesteDeIA.array(),
      }),
    onSettled: () => void cliente.invalidateQueries({ queryKey: chaves.ia }),
  });
}

export function useAtualizarCotaDoClaude() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: () =>
      chamar('/api/ia/cota/atualizar', {
        metodo: 'POST',
        corpo: { provedor: 'claude' },
        esquema: EstadoDasIAs,
      }),
    onSuccess: (estado) => cliente.setQueryData(chaves.ia, estado),
  });
}

export function useTrabalhos() {
  return useQuery({
    queryKey: chaves.trabalhos,
    queryFn: ({ signal }) =>
      chamar('/api/trabalhos', { esquema: RespostaDeTrabalhos, sinal: signal }),
  });
}

type AcaoDeTrabalho =
  | { acao: 'pausar' | 'continuar'; id: string }
  | { acao: 'cancelar'; id: string; guardarTexto?: boolean }
  | { acao: 'decidir'; id: string; opcao: string };

/** Pausar, continuar, cancelar e decidir. A tela se atualiza pelos eventos ao vivo. */
export function useAcaoDeTrabalho() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (pedido: AcaoDeTrabalho) => {
      const corpo =
        pedido.acao === 'cancelar'
          ? { guardarTexto: pedido.guardarTexto ?? true }
          : pedido.acao === 'decidir'
            ? { opcao: pedido.opcao }
            : {};
      return chamar(`/api/trabalhos/${pedido.id}/${pedido.acao}`, { metodo: 'POST', corpo });
    },
    onSettled: () => void cliente.invalidateQueries({ queryKey: chaves.trabalhos }),
  });
}
