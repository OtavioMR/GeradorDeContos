import { z } from 'zod';
import {
  CapituloInfo,
  PARAMETRO_DA_CHAVE,
  RespostaDeVersao,
  type PedidoDeAvaliacao,
  type PedidoDeEdicao,
  type PedidoDeMudanca,
  type PedidoParaRefazer,
  PlanoDeCenas,
  RespostaDeAplicarRevisao,
  RespostaDeCapitulo,
  RespostaDeIgnorarAviso,
  RespostaDeRaioX,
  RespostaDeTarefa,
  type EdicaoDoPlano,
  type PedidoDeAplicarRevisao,
  type PedidoDeEscrita,
  type PedidoDePlano,
  type PedidoDeRevisarCapitulo,
  type PedidoDeTrecho,
  type PedidoParaContinuar,
  type Trabalho,
} from '@gc/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { lerChave, chamar } from './cliente.ts';
import { chaves } from './consultas.ts';

const ListaDeCapitulos = z.array(CapituloInfo);

/** As chaves começam por `historias`: o evento `dados-alterados` da história recarrega o capítulo. */
export const chavesDeCapitulo = {
  um: (historiaId: string, numero: number) =>
    ['historias', historiaId, 'capitulo', numero] as const,
  lista: (historiaId: string) => ['historias', historiaId, 'capitulos'] as const,
};

export const SEPARADOR_DE_CENAS = '\n\n* * *\n\n';

export function useCapitulos(historiaId: string | undefined) {
  return useQuery({
    queryKey: chavesDeCapitulo.lista(historiaId ?? ''),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/capitulos`, {
        esquema: ListaDeCapitulos,
        sinal: signal,
      }),
    enabled: historiaId !== undefined,
  });
}

export function useCapitulo(historiaId: string | undefined, numero: number) {
  return useQuery({
    queryKey: chavesDeCapitulo.um(historiaId ?? '', numero),
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/capitulos/${numero}`, {
        esquema: RespostaDeCapitulo,
        sinal: signal,
      }),
    enabled: historiaId !== undefined,
  });
}

export function useRaioX(
  historiaId: string | undefined,
  numero: number,
  ativo: boolean,
  versaoAtual?: number,
) {
  return useQuery({
    queryKey: [...chavesDeCapitulo.um(historiaId ?? '', numero), 'raio-x', versaoAtual ?? 0],
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/capitulos/${numero}/raio-x`, {
        esquema: RespostaDeRaioX,
        sinal: signal,
      }),
    enabled: historiaId !== undefined && ativo,
  });
}

export function useVersao(historiaId: string, numero: number, versao: number | undefined) {
  return useQuery({
    queryKey: [...chavesDeCapitulo.um(historiaId, numero), 'versao', versao],
    queryFn: ({ signal }) =>
      chamar(`/api/historias/${historiaId}/capitulos/${numero}/versoes/${versao}`, {
        esquema: RespostaDeVersao,
        sinal: signal,
      }),
    enabled: versao !== undefined,
  });
}

/** Escrever, planejar, ajustar o plano e continuar. O trabalho aparece pelos eventos ao vivo. */
export function useAcoesDoCapitulo(historiaId: string, numero: number) {
  const cliente = useQueryClient();
  const base = `/api/historias/${historiaId}/capitulos/${numero}`;
  const recarregar = () => {
    void cliente.invalidateQueries({ queryKey: chavesDeCapitulo.um(historiaId, numero) });
    void cliente.invalidateQueries({ queryKey: chavesDeCapitulo.lista(historiaId) });
    void cliente.invalidateQueries({ queryKey: ['historias', historiaId, 'mapa'] });
    void cliente.invalidateQueries({ queryKey: ['continuidade', historiaId] });
    void cliente.invalidateQueries({ queryKey: chaves.trabalhos });
  };
  return {
    refazer: useMutation({
      mutationFn: (pedido: PedidoParaRefazer) =>
        chamar(`${base}/refazer`, { metodo: 'POST', corpo: pedido, esquema: RespostaDeTarefa }),
      onSettled: recarregar,
    }),
    mudar: useMutation({
      mutationFn: (pedido: PedidoDeMudanca) =>
        chamar(`${base}/mudar`, { metodo: 'POST', corpo: pedido, esquema: RespostaDeTarefa }),
      onSettled: recarregar,
    }),
    editar: useMutation({
      mutationFn: (pedido: PedidoDeEdicao) =>
        chamar(`${base}/texto`, { metodo: 'PUT', corpo: pedido, esquema: CapituloInfo }),
    }),
    usarVersao: useMutation({
      mutationFn: (versao: number) =>
        chamar(`${base}/versoes/${versao}/usar`, { metodo: 'POST', esquema: CapituloInfo }),
      onSettled: recarregar,
    }),
    avaliar: useMutation({
      mutationFn: (pedido: PedidoDeAvaliacao) =>
        chamar(`${base}/avaliacao`, { metodo: 'PUT', corpo: pedido, esquema: CapituloInfo }),
      onSettled: recarregar,
    }),
    escrever: useMutation({
      mutationFn: (pedido: PedidoDeEscrita) =>
        chamar(`${base}/escrever`, { metodo: 'POST', corpo: pedido, esquema: RespostaDeTarefa }),
      onSettled: recarregar,
    }),
    planejar: useMutation({
      mutationFn: (pedido: PedidoDePlano) =>
        chamar(`${base}/plano`, { metodo: 'POST', corpo: pedido, esquema: RespostaDeTarefa }),
      onSettled: recarregar,
    }),
    editarPlano: useMutation({
      mutationFn: (edicao: EdicaoDoPlano) =>
        chamar(`${base}/plano`, { metodo: 'PUT', corpo: edicao, esquema: PlanoDeCenas }),
      onSettled: recarregar,
    }),
    continuar: useMutation({
      mutationFn: (pedido: PedidoParaContinuar) =>
        chamar(`${base}/continuar`, { metodo: 'POST', corpo: pedido, esquema: RespostaDeTarefa }),
      onSettled: recarregar,
    }),
    revisar: useMutation({
      mutationFn: (pedido: PedidoDeRevisarCapitulo) =>
        chamar(`${base}/revisar`, { metodo: 'POST', corpo: pedido, esquema: RespostaDeTarefa }),
      onSettled: recarregar,
    }),
    ajustarTrecho: useMutation({
      mutationFn: (pedido: PedidoDeTrecho) =>
        chamar(`${base}/trecho`, { metodo: 'POST', corpo: pedido, esquema: RespostaDeTarefa }),
      onSettled: recarregar,
    }),
    aplicarRevisao: useMutation({
      mutationFn: (pedido: PedidoDeAplicarRevisao) =>
        chamar(`${base}/revisao/aplicar`, {
          metodo: 'POST',
          corpo: pedido,
          esquema: RespostaDeAplicarRevisao,
        }),
      onSettled: recarregar,
    }),
    ignorarAviso: useMutation({
      mutationFn: (avisoId: string) =>
        chamar(`${base}/revisao/${avisoId}/ignorar`, {
          metodo: 'POST',
          esquema: RespostaDeIgnorarAviso,
        }),
      onSettled: recarregar,
    }),
  };
}

/** Guarda a posição de leitura (0 a 1) para o "continuar de onde parei". */
export function guardarPosicaoDeLeitura(historiaId: string, capitulo: number, posicao: number) {
  return chamar(`/api/historias/${historiaId}`, {
    metodo: 'PATCH',
    corpo: { ultimaLeitura: { capitulo, posicao: Math.min(1, Math.max(0, posicao)) } },
    keepalive: true,
  });
}

/** Junta o texto das cenas do trabalho (os passos que não são o plano), na ordem. */
export function montarTextoDoTrabalho(
  trabalho: Pick<Trabalho, 'passos' | 'parametros'>,
  textos: Readonly<Record<number, string>>,
): string {
  const partes: string[] = [];
  const inicial = trabalho.parametros.textoInicial;
  // Mudar algo: cada cena é a original até a IA começar a reescrevê-la.
  if (trabalho.passos.some((passo) => passo.tarefa === 'localizar_mudanca')) {
    return (typeof inicial === 'string' ? inicial : '')
      .split(SEPARADOR_DE_CENAS)
      .map((cena, i) => textos[i + 2]?.trim() || cena)
      .join(SEPARADOR_DE_CENAS);
  }
  if (typeof inicial === 'string' && inicial.trim() !== '') partes.push(inicial.trim());
  for (const passo of trabalho.passos) {
    if (
      passo.tarefa === 'plano_de_cenas' ||
      passo.tarefa === 'registrar_continuidade' ||
      passo.tarefa === 'revisar_capitulo'
    )
      continue;
    const texto = (textos[passo.numero] ?? '').trim();
    if (texto !== '') partes.push(texto);
  }
  return partes.join(SEPARADOR_DE_CENAS);
}

export interface TextosAoVivo {
  /** O texto de cada passo, pelo número do passo. */
  textos: Readonly<Record<number, string>>;
  /** O passo que está planejando (a IA ainda não escreveu nada). */
  pensandoNoPasso: number | undefined;
}

const VAZIO: TextosAoVivo = { textos: {}, pensandoNoPasso: undefined };

/**
 * O canal ao vivo de um trabalho (SSE). O texto fica fora do estado do React e a tela é
 * redesenhada uma vez por quadro, por mais trechos que cheguem (05_interface.md, seção 8.3).
 */
export function useTextosDoTrabalho(
  trabalhoId: string | undefined,
  /** O canal só abre enquanto o trabalho está andando; parado, o texto vem do capítulo salvo. */
  ativo: boolean,
): TextosAoVivo {
  const [guardado, setGuardado] = useState<{ id: string; retrato: TextosAoVivo } | undefined>(
    undefined,
  );
  const dados = useRef<{ textos: Record<number, string>; pensando: number | undefined }>({
    textos: {},
    pensando: undefined,
  });

  useEffect(() => {
    dados.current = { textos: {}, pensando: undefined };
    if (!trabalhoId || !ativo || typeof EventSource === 'undefined') return;

    let quadro: number | undefined;
    const pedirQuadro = () => {
      if (quadro !== undefined) return;
      quadro = requestAnimationFrame(() => {
        quadro = undefined;
        setGuardado({
          id: trabalhoId,
          retrato: {
            textos: { ...dados.current.textos },
            pensandoNoPasso: dados.current.pensando,
          },
        });
      });
    };

    const fonte = new EventSource(
      `/api/trabalhos/${trabalhoId}/eventos?${PARAMETRO_DA_CHAVE}=${encodeURIComponent(lerChave())}`,
    );
    const ler = (evento: Event) =>
      JSON.parse((evento as MessageEvent<string>).data) as Record<string, unknown>;

    fonte.addEventListener('retrato', (evento) => {
      const { textos } = ler(evento) as { textos?: Record<string, string> };
      dados.current.textos = Object.fromEntries(
        Object.entries(textos ?? {}).map(([numero, texto]) => [Number(numero), texto]),
      );
      dados.current.pensando = undefined;
      pedirQuadro();
    });
    fonte.addEventListener('passo', (evento) => {
      const { numero, texto } = ler(evento) as { numero: number; texto?: string };
      dados.current.textos[numero] = texto ?? '';
      dados.current.pensando = numero;
      pedirQuadro();
    });
    fonte.addEventListener('pensando', (evento) => {
      dados.current.pensando = (ler(evento) as { numero: number }).numero;
      pedirQuadro();
    });
    fonte.addEventListener('trecho', (evento) => {
      const { numero, texto } = ler(evento) as { numero: number; texto: string };
      dados.current.textos[numero] = (dados.current.textos[numero] ?? '') + texto;
      dados.current.pensando = undefined;
      pedirQuadro();
    });
    fonte.addEventListener('passo-concluido', (evento) => {
      const { numero, texto } = ler(evento) as { numero: number; texto?: string };
      if (texto !== undefined) dados.current.textos[numero] = texto;
      dados.current.pensando = undefined;
      pedirQuadro();
    });
    fonte.addEventListener('fim', () => {
      dados.current.pensando = undefined;
      pedirQuadro();
      fonte.close();
    });

    return () => {
      fonte.close();
      if (quadro !== undefined) cancelAnimationFrame(quadro);
    };
  }, [trabalhoId, ativo]);

  return ativo && guardado && guardado.id === trabalhoId ? guardado.retrato : VAZIO;
}
