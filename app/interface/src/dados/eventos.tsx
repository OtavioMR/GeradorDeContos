import { EventoDadosAlterados, EventoOla, PARAMETRO_DA_CHAVE } from '@gc/compartilhado';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { lerChave } from './cliente.ts';
import { chaves } from './consultas.ts';

interface EstadoDosEventos {
  /** `false` quando a conexão com o servidor caiu (e o navegador está tentando de novo). */
  conectado: boolean;
  versao: string | undefined;
}

const Contexto = createContext<EstadoDosEventos>({ conectado: true, versao: undefined });

export function useEventos(): EstadoDosEventos {
  return useContext(Contexto);
}

/**
 * Mantém a conexão de eventos ao vivo. É por ela que o servidor sabe que há uma janela aberta
 * (02_arquitetura.md, seção 4.3) e que as janelas ficam iguais entre si.
 */
export function ProvedorDeEventos({ children }: { children: ReactNode }) {
  const cliente = useQueryClient();
  const [conectado, setConectado] = useState(true);
  const [versao, setVersao] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const fonte = new EventSource(
      `/api/eventos?${PARAMETRO_DA_CHAVE}=${encodeURIComponent(lerChave())}`,
    );

    fonte.addEventListener('open', () => setConectado(true));
    fonte.addEventListener('error', () => setConectado(false));
    fonte.addEventListener('ola', (evento) => {
      const dados = EventoOla.safeParse(JSON.parse((evento as MessageEvent<string>).data));
      if (dados.success) setVersao(dados.data.versao);
      // Depois de reconectar, tudo pode ter mudado enquanto estava fora.
      void cliente.invalidateQueries();
    });
    // Mudou algo nos trabalhos ou nas IAs: recarrega só essas telas.
    for (const evento of ['trabalho-atualizado', 'trabalho-concluido']) {
      fonte.addEventListener(
        evento,
        () => void cliente.invalidateQueries({ queryKey: chaves.trabalhos }),
      );
    }
    for (const evento of ['cota-atualizada', 'ia-diagnostico']) {
      fonte.addEventListener(evento, () => void cliente.invalidateQueries({ queryKey: chaves.ia }));
    }
    fonte.addEventListener('dados-alterados', (evento) => {
      const dados = EventoDadosAlterados.safeParse(
        JSON.parse((evento as MessageEvent<string>).data),
      );
      if (!dados.success) return;
      const { tipo, id } = dados.data;
      if (tipo === 'config') void cliente.invalidateQueries({ queryKey: chaves.config });
      else void cliente.invalidateQueries({ queryKey: id ? [tipo, id] : [tipo] });
    });

    return () => fonte.close();
  }, [cliente]);

  const valor = useMemo(() => ({ conectado, versao }), [conectado, versao]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
