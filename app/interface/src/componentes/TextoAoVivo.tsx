import { ArrowDown } from 'lucide-react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { textos } from '../textos/pt-BR.ts';
import { Botao } from './Botao.tsx';
import { Leitor } from './Leitor.tsx';
import estilos from './TextoAoVivo.module.css';

/** Perto do fim da página: a rolagem ainda acompanha o texto. */
const MARGEM_DO_FIM_EM_PX = 120;

const pertoDoFim = () =>
  window.innerHeight + window.scrollY >=
  document.documentElement.scrollHeight - MARGEM_DO_FIM_EM_PX;

/**
 * O texto chegando da IA (05_interface.md, seção 8.3): a rolagem acompanha enquanto estou no fim
 * da página. Se eu subir para reler, ela para e aparece **Acompanhar o texto**. O leitor de tela
 * não lê palavra por palavra: só ouve o `anuncio` (início de cada cena e fim do capítulo).
 */
export function TextoAoVivo({
  numero,
  titulo,
  texto,
  anuncio,
}: {
  numero: number;
  titulo: string;
  texto: string;
  anuncio: string;
}) {
  const [acompanhando, setAcompanhando] = useState(true);

  // Quem sobe a página para reler para de ser puxado de volta; chegar ao fim volta a acompanhar.
  useEffect(() => {
    const aoRolar = () => setAcompanhando(pertoDoFim());
    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => window.removeEventListener('scroll', aoRolar);
  }, []);

  useLayoutEffect(() => {
    if (acompanhando) window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [texto, acompanhando]);

  const voltar = () => {
    setAcompanhando(true);
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  };

  return (
    <div>
      <Leitor numero={numero} titulo={titulo} texto={texto} escrevendo />
      <p className="soParaLeitorDeTela" role="status" aria-live="polite">
        {anuncio}
      </p>
      {acompanhando ? null : (
        <div className={estilos.acompanhar}>
          <Botao
            variante="principal"
            icone={<ArrowDown size={16} strokeWidth={1.5} aria-hidden="true" />}
            onClick={voltar}
          >
            {textos.escrevendo.acompanhar}
          </Botao>
        </div>
      )}
    </div>
  );
}
