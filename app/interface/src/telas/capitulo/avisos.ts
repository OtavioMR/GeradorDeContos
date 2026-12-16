import type { Trabalho } from '@gc/compartilhado';
import { useEffect, useRef } from 'react';
import { textos } from '../../textos/pt-BR.ts';

const CHAVE_DE_AVISOS_RECUSADOS = 'gc:avisos-recusados';

/** O Windows pode avisar quando o capítulo ficar pronto? (a permissão é pedida na primeira escrita) */
export function permissaoDeAvisos(): NotificationPermission | 'indisponivel' {
  return typeof Notification === 'undefined' ? 'indisponivel' : Notification.permission;
}

export const jaRecusouOsAvisos = (): boolean =>
  localStorage.getItem(CHAVE_DE_AVISOS_RECUSADOS) === '1';
export const recusarOsAvisos = (): void => localStorage.setItem(CHAVE_DE_AVISOS_RECUSADOS, '1');

/**
 * Quando o trabalho termina com a janela fora de foco: notificação do Windows (se eu permiti) e o
 * título da janela vira "✓ Capítulo pronto" até eu voltar (05_interface.md, seção 8.4).
 */
export function useAvisoDeCapituloPronto(
  trabalho: Pick<Trabalho, 'id' | 'estado'> | undefined,
  historia: string,
  palavras: number,
): void {
  const anterior = useRef<{ id: string; estado: string } | undefined>(undefined);

  useEffect(() => {
    const antes = anterior.current;
    anterior.current = trabalho ? { id: trabalho.id, estado: trabalho.estado } : undefined;
    if (!trabalho || trabalho.estado !== 'concluido') return;
    // Só avisa o que eu vi andando: abrir uma tela de um capítulo antigo não avisa nada.
    if (antes?.id !== trabalho.id || antes.estado === 'concluido') return;
    if (document.hasFocus() && document.visibilityState === 'visible') return;

    const tituloAntes = document.title;
    document.title = textos.capitulo.notificacao.tituloDaJanela;
    const voltar = () => {
      document.title = tituloAntes;
      window.removeEventListener('focus', voltar);
    };
    window.addEventListener('focus', voltar);

    if (permissaoDeAvisos() === 'granted') {
      new Notification(textos.capitulo.notificacao.titulo, {
        body: textos.capitulo.notificacao.corpo(historia, palavras),
      });
    }
  }, [trabalho, historia, palavras]);
}
