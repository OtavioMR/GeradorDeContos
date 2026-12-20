import {
  RespostaDaContinuidade,
  RespostaDeEstado,
  RespostaDeFatoManual,
  RespostaDeSalvarRegistro,
  RespostaDeTarefa,
  type MudancaDeFatoManual,
  type PedidoDeConfirmarDesatualizados,
  type PedidoDeGerarContinuidade,
  type PedidoDeNovoFatoManual,
  type PedidoParaSalvarRegistro,
} from '@gc/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chamar } from './cliente.ts';
import { chaves } from './consultas.ts';

export const chavesDaContinuidade = {
  uma: (historiaId: string) => ['continuidade', historiaId] as const,
};

export function useContinuidade(historiaId: string | undefined) {
  return useQuery({
    queryKey: chavesDaContinuidade.uma(historiaId ?? ''),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/continuidade`, {
        esquema: RespostaDaContinuidade,
        sinal: signal,
      }),
    enabled: historiaId !== undefined,
  });
}

export function useAcoesDaContinuidade(historiaId: string) {
  const cliente = useQueryClient();
  const base = `/api/historias/${historiaId}/continuidade`;
  const recarregar = () => {
    void cliente.invalidateQueries({ queryKey: chavesDaContinuidade.uma(historiaId) });
    void cliente.invalidateQueries({ queryKey: chaves.trabalhos });
  };

  return {
    salvarRegistro: useMutation({
      mutationFn: ({ capitulo, dados }: { capitulo: number; dados: PedidoParaSalvarRegistro }) =>
        chamar(`${base}/${capitulo}`, {
          metodo: 'PUT',
          corpo: dados,
          esquema: RespostaDeSalvarRegistro,
        }),
      onSuccess: recarregar,
    }),
    gerarRegistro: useMutation({
      mutationFn: ({ capitulo, ...corpo }: PedidoDeGerarContinuidade & { capitulo: number }) =>
        chamar(`${base}/${capitulo}/gerar`, {
          metodo: 'POST',
          corpo,
          esquema: RespostaDeTarefa,
        }),
      onSettled: recarregar,
    }),
    confirmarDesatualizados: useMutation({
      mutationFn: (corpo: PedidoDeConfirmarDesatualizados = {}) =>
        chamar(`${base}/desatualizados/confirmar`, {
          metodo: 'POST',
          corpo,
          esquema: RespostaDaContinuidade,
        }),
      onSuccess: recarregar,
    }),
    adicionarFatoManual: useMutation({
      mutationFn: (corpo: PedidoDeNovoFatoManual) =>
        chamar(`${base}/fatos-manuais`, {
          metodo: 'POST',
          corpo,
          esquema: RespostaDeFatoManual,
        }),
      onSuccess: recarregar,
    }),
    editarFatoManual: useMutation({
      mutationFn: ({ fatoId, mudanca }: { fatoId: string; mudanca: MudancaDeFatoManual }) =>
        chamar(`${base}/fatos-manuais/${fatoId}`, {
          metodo: 'PATCH',
          corpo: mudanca,
          esquema: RespostaDeFatoManual,
        }),
      onSuccess: recarregar,
    }),
    removerFatoManual: useMutation({
      mutationFn: (fatoId: string) =>
        chamar(`${base}/fatos-manuais/${fatoId}`, {
          metodo: 'DELETE',
          esquema: RespostaDeEstado,
        }),
      onSuccess: recarregar,
    }),
  };
}
