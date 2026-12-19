import {
  Personagem,
  PersonagemDaGaleria,
  RespostaDeElenco,
  RespostaDePersonagens,
  RespostaDaLixeira,
  type MudancaDePersonagem,
  type PedidoDeNovoPersonagem,
} from '@gc/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { chamar } from './cliente.ts';
import { chavesDeHistorias } from './historias.ts';

/**
 * A galeria e as fichas começam por `personagens`, e o elenco de uma história por
 * `historias/<id>/elenco`: o evento `dados-alterados` recarrega o que foi afetado.
 */
export const chavesDePersonagens = {
  todos: ['personagens'] as const,
  um: (id: string) => ['personagens', id] as const,
  elenco: (historiaId: string) => ['historias', historiaId, 'elenco'] as const,
  copia: (historiaId: string, personagemId: string) =>
    ['historias', historiaId, 'elenco', personagemId] as const,
};

export function usePersonagens() {
  return useQuery({
    queryKey: chavesDePersonagens.todos,
    queryFn: ({ signal }) =>
      chamar('/api/personagens', { esquema: RespostaDePersonagens, sinal: signal }),
  });
}

/** `gcTime: 0`: a ficha guarda a sua própria cópia enquanto edita, então abre sempre do servidor. */
export function usePersonagem(id: string | undefined) {
  return useQuery({
    queryKey: chavesDePersonagens.um(id ?? ''),
    queryFn: ({ signal }) =>
      chamar(`/api/personagens/${id}`, { esquema: PersonagemDaGaleria, sinal: signal }),
    enabled: id !== undefined,
    gcTime: 0,
  });
}

export function useElenco(historiaId: string | undefined) {
  return useQuery({
    queryKey: chavesDePersonagens.elenco(historiaId ?? ''),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/elenco`, { esquema: RespostaDeElenco, sinal: signal }),
    enabled: historiaId !== undefined,
  });
}

export function useCopia(historiaId: string | undefined, personagemId: string | undefined) {
  return useQuery({
    queryKey: chavesDePersonagens.copia(historiaId ?? '', personagemId ?? ''),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/elenco/${personagemId}`, {
        esquema: Personagem,
        sinal: signal,
      }),
    enabled: historiaId !== undefined && personagemId !== undefined,
    gcTime: 0,
  });
}

/** Grava só o que mudou. `keepalive`: o pedido termina mesmo se a janela fechar agora. */
export function mudarPersonagem(id: string, mudanca: MudancaDePersonagem) {
  return chamar(`/api/personagens/${id}`, {
    metodo: 'PATCH',
    corpo: mudanca,
    esquema: PersonagemDaGaleria,
    keepalive: true,
  });
}

export function mudarCopia(historiaId: string, personagemId: string, mudanca: MudancaDePersonagem) {
  return chamar(`/api/historias/${historiaId}/elenco/${personagemId}`, {
    metodo: 'PATCH',
    corpo: mudanca,
    esquema: Personagem,
    keepalive: true,
  });
}

/** O que o servidor aceita ao criar: os campos de fora (com padrão) podem faltar. */
export type PedidoParaCriar = z.input<typeof PedidoDeNovoPersonagem>;

/** Criar, mover para a lixeira, copiar para uma história, tirar de uma história e desfazer. */
export function useAcoesDePersonagem() {
  const cliente = useQueryClient();
  const recarregar = () => {
    void cliente.invalidateQueries({ queryKey: chavesDePersonagens.todos });
    void cliente.invalidateQueries({ queryKey: chavesDeHistorias.todas });
    void cliente.invalidateQueries({ queryKey: ['dados'] });
  };
  return {
    criar: useMutation({
      mutationFn: (pedido: PedidoParaCriar) =>
        chamar('/api/personagens', {
          metodo: 'POST',
          corpo: pedido,
          esquema: PersonagemDaGaleria,
        }),
      onSettled: recarregar,
    }),
    paraALixeira: useMutation({
      mutationFn: (id: string) =>
        chamar(`/api/personagens/${id}`, { metodo: 'DELETE', esquema: RespostaDaLixeira }),
      onSettled: recarregar,
    }),
    copiarParaAHistoria: useMutation({
      mutationFn: ({ historiaId, personagemId }: { historiaId: string; personagemId: string }) =>
        chamar(`/api/historias/${historiaId}/elenco`, {
          metodo: 'POST',
          corpo: { personagemId },
          esquema: Personagem,
        }),
      onSettled: recarregar,
    }),
    tirarDaHistoria: useMutation({
      mutationFn: ({ historiaId, personagemId }: { historiaId: string; personagemId: string }) =>
        chamar(`/api/historias/${historiaId}/elenco/${personagemId}`, {
          metodo: 'DELETE',
          esquema: RespostaDaLixeira,
        }),
      onSettled: recarregar,
    }),
    restaurar: useMutation({
      mutationFn: (idNaLixeira: string) =>
        chamar(`/api/lixeira/${idNaLixeira}/restaurar`, { metodo: 'POST' }),
      onSettled: recarregar,
    }),
  };
}
