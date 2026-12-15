import { X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { textos } from '../textos/pt-BR.ts';
import { BotaoIcone } from './BotaoIcone.tsx';
import estilos from './Aviso.module.css';

export interface PedidoDeAviso {
  texto: string;
  /** Uma ação no aviso, como **Desfazer**. O aviso dura mais tempo (10 s em vez de 5 s). */
  acao?: { rotulo: string; aoClicar: () => void };
}

interface AvisoNaTela extends PedidoDeAviso {
  id: number;
}

const TEMPO_NORMAL_EM_MS = 5000;
const TEMPO_COM_ACAO_EM_MS = 10_000;

const Contexto = createContext<((aviso: PedidoDeAviso) => void) | undefined>(undefined);

export function useAvisos(): (aviso: PedidoDeAviso) => void {
  const mostrar = useContext(Contexto);
  if (!mostrar) throw new Error('useAvisos precisa estar dentro do ProvedorDeAvisos');
  return mostrar;
}

function Item({ aviso, aoFechar }: { aviso: AvisoNaTela; aoFechar: (id: number) => void }) {
  useEffect(() => {
    const tempo = setTimeout(
      () => aoFechar(aviso.id),
      aviso.acao ? TEMPO_COM_ACAO_EM_MS : TEMPO_NORMAL_EM_MS,
    );
    return () => clearTimeout(tempo);
  }, [aviso, aoFechar]);

  return (
    <li className={estilos.aviso}>
      <span className={estilos.texto}>{aviso.texto}</span>
      {aviso.acao ? (
        <button
          type="button"
          className={estilos.acao}
          onClick={() => {
            aviso.acao?.aoClicar();
            aoFechar(aviso.id);
          }}
        >
          {aviso.acao.rotulo}
        </button>
      ) : null}
      <BotaoIcone
        rotulo={textos.aviso.fechar}
        icone={<X size={16} strokeWidth={1.5} />}
        onClick={() => aoFechar(aviso.id)}
      />
    </li>
  );
}

/** Mensagens passageiras no canto da tela. O leitor de tela lê cada uma ao aparecer. */
export function ProvedorDeAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<AvisoNaTela[]>([]);
  const proximo = useRef(1);

  const mostrar = useCallback((pedido: PedidoDeAviso) => {
    setAvisos((atuais) => [...atuais, { ...pedido, id: proximo.current++ }]);
  }, []);
  const fechar = useCallback((id: number) => {
    setAvisos((atuais) => atuais.filter((aviso) => aviso.id !== id));
  }, []);
  const valor = useMemo(() => mostrar, [mostrar]);

  return (
    <Contexto.Provider value={valor}>
      {children}
      <ul className={estilos.regiao} aria-live="polite" aria-label={textos.aviso.regiao}>
        {avisos.map((aviso) => (
          <Item key={aviso.id} aviso={aviso} aoFechar={fechar} />
        ))}
      </ul>
    </Contexto.Provider>
  );
}
