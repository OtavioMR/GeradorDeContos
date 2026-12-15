import { META_DO_TEMA, type Tema } from '@gc/compartilhado';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useConfig, useMudarConfig } from '../dados/consultas.ts';
import { useConsultaDeMidia } from '../utilidades/useConsultaDeMidia.ts';

export type TemaAplicado = 'escuro' | 'claro';

interface ValorDoTema {
  /** A escolha: escuro, claro ou seguir o Windows. */
  escolha: Tema;
  /** O tema que está valendo agora. */
  aplicado: TemaAplicado;
  alternar: () => void;
  definir: (tema: Tema) => void;
}

const Contexto = createContext<ValorDoTema | undefined>(undefined);

export function useTema(): ValorDoTema {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useTema precisa estar dentro do ProvedorDeTema');
  return valor;
}

/** O tema que o servidor escreveu na página antes de enviá-la. */
function temaDaPagina(): Tema {
  const meta = document.querySelector<HTMLMetaElement>(`meta[name="${META_DO_TEMA}"]`);
  const valor = meta?.content;
  return valor === 'claro' || valor === 'sistema' ? valor : 'escuro';
}

/** Tema (escuro, claro ou seguir o Windows), com troca por botão e por `Ctrl+Shift+L`. */
export function ProvedorDeTema({ children }: { children: ReactNode }) {
  const config = useConfig();
  const mudarConfig = useMudarConfig();
  // Uma escolha ainda não confirmada pelo servidor: o tema muda na hora, sem esperar a gravação.
  const [pendente, setPendente] = useState<Tema | undefined>(undefined);
  const [temaInicial] = useState<Tema>(temaDaPagina);
  const sistemaEscuro = useConsultaDeMidia('(prefers-color-scheme: dark)');

  // A escolha vem da configuração salva, então outra janela que mude o tema também vale aqui.
  const escolha: Tema = pendente ?? config.data?.aparencia.tema ?? temaInicial;

  const aplicado: TemaAplicado =
    escolha === 'sistema' ? (sistemaEscuro ? 'escuro' : 'claro') : escolha;

  useEffect(() => {
    document.documentElement.setAttribute('data-tema', aplicado);
  }, [aplicado]);

  const { mutate } = mudarConfig;
  const definir = useCallback(
    (tema: Tema) => {
      setPendente(tema);
      // Ao terminar (certo ou errado), vale de novo o que o servidor tem.
      mutate({ aparencia: { tema } }, { onSettled: () => setPendente(undefined) });
    },
    [mutate],
  );

  const alternar = useCallback(() => {
    definir(aplicado === 'escuro' ? 'claro' : 'escuro');
  }, [aplicado, definir]);

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.ctrlKey && evento.shiftKey && evento.key.toLowerCase() === 'l') {
        evento.preventDefault();
        alternar();
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [alternar]);

  const valor = useMemo(
    () => ({ escolha, aplicado, alternar, definir }),
    [escolha, aplicado, alternar, definir],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
