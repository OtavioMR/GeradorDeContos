import {
  Config,
  EstadoDasIAs,
  RegraRapida,
  RespostaDeBoasVindas,
  RespostaDeAvaliacoes,
  RespostaDeRegras,
  RespostaDoGuia,
  type MudancaDeRegra,
  type PedidoDeNovaRegra,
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
  boasVindas: ['boas-vindas'] as const,
  /** O evento `dados-alterados` com tipo `gosto` recarrega o guia e as regras. */
  gosto: ['gosto'] as const,
  guia: ['gosto', 'guia'] as const,
  regras: ['gosto', 'regras'] as const,
  avaliacoes: ['gosto', 'avaliacoes'] as const,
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

export function useBoasVindas() {
  return useQuery({
    queryKey: chaves.boasVindas,
    queryFn: ({ signal }) =>
      chamar('/api/boas-vindas', { esquema: RespostaDeBoasVindas, sinal: signal }),
    // Só vale a primeira leitura da tela: o resultado não deve mudar debaixo dela.
    staleTime: Infinity,
  });
}

/** Termina as boas-vindas: copia o guia (se eu quis) e marca a configuração. */
export function useConcluirBoasVindas() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (usarGuia: boolean) =>
      chamar('/api/boas-vindas/concluir', {
        metodo: 'POST',
        corpo: { usarGuia },
        esquema: Config,
      }),
    onSuccess: (config) => {
      cliente.setQueryData(chaves.config, config);
      void cliente.invalidateQueries({ queryKey: chaves.gosto });
    },
  });
}

/** Lê o guia. A tela do guia guarda o texto e a versão por conta própria (ver `Guia`). */
export function useGuia() {
  return useQuery({
    queryKey: chaves.guia,
    queryFn: ({ signal }) => chamar('/api/gosto/guia', { esquema: RespostaDoGuia, sinal: signal }),
    // Sem cópia velha: ao abrir a tela o texto vem sempre do servidor.
    gcTime: 0,
  });
}

export function gravarGuia(texto: string, versao: string) {
  return chamar('/api/gosto/guia', {
    metodo: 'PUT',
    corpo: { texto, versao },
    esquema: RespostaDoGuia,
    keepalive: true,
  });
}

export function useRegras() {
  return useQuery({
    queryKey: chaves.regras,
    queryFn: ({ signal }) =>
      chamar('/api/gosto/regras', { esquema: RespostaDeRegras, sinal: signal }),
  });
}

/** Os capítulos que avaliei, de todas as histórias (aba Avaliações de Meu gosto). */
export function useAvaliacoes() {
  return useQuery({
    queryKey: chaves.avaliacoes,
    queryFn: ({ signal }) =>
      chamar('/api/gosto/avaliacoes', { esquema: RespostaDeAvaliacoes, sinal: signal }),
    // Uma avaliação nova nasce em outra tela: ao abrir a aba a lista vem de novo.
    staleTime: 0,
  });
}

/** Criar, mudar, mover para a lixeira e desfazer. Depois de cada uma a lista é lida de novo. */
export function useAcoesDeRegras() {
  const cliente = useQueryClient();
  const recarregar = () => void cliente.invalidateQueries({ queryKey: chaves.regras });
  return {
    criar: useMutation({
      mutationFn: (pedido: PedidoDeNovaRegra) =>
        chamar('/api/gosto/regras', { metodo: 'POST', corpo: pedido, esquema: RegraRapida }),
      onSettled: recarregar,
    }),
    mudar: useMutation({
      mutationFn: ({ id, ...mudanca }: MudancaDeRegra & { id: string }) =>
        chamar(`/api/gosto/regras/${id}`, {
          metodo: 'PATCH',
          corpo: mudanca,
          esquema: RegraRapida,
        }),
      onSettled: recarregar,
    }),
    remover: useMutation({
      mutationFn: (id: string) => chamar(`/api/gosto/regras/${id}`, { metodo: 'DELETE' }),
      onSettled: recarregar,
    }),
    restaurar: useMutation({
      mutationFn: (id: string) =>
        chamar(`/api/gosto/regras/${id}/restaurar`, { metodo: 'POST', esquema: RegraRapida }),
      onSettled: recarregar,
    }),
  };
}
