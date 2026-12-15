import { useRef, type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { textos } from '../../textos/pt-BR.ts';
import { AbaDoGuia } from './AbaDoGuia.tsx';
import { AbaDeRegras } from './AbaDeRegras.tsx';
import estilos from './Gosto.module.css';

const t = textos.gosto;
const ABAS = [
  { id: 'guia', rotulo: t.guia },
  { id: 'regras', rotulo: t.regras },
] as const;
type IdDaAba = (typeof ABAS)[number]['id'];

/** Meu gosto: o guia de preferências e as regras rápidas (05_interface.md, seção 6.7). */
export function Gosto() {
  const [parametros, setParametros] = useSearchParams();
  const aba: IdDaAba = parametros.get('aba') === 'regras' ? 'regras' : 'guia';
  const botoes = useRef<Record<string, HTMLButtonElement | null>>({});

  const escolher = (id: IdDaAba) =>
    setParametros(id === 'guia' ? {} : { aba: id }, { replace: true });

  // Setas trocam de aba, como em qualquer lista de abas.
  const aoTeclar = (evento: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    if (evento.key !== 'ArrowRight' && evento.key !== 'ArrowLeft') return;
    evento.preventDefault();
    const novo = ABAS[(indice + (evento.key === 'ArrowRight' ? 1 : ABAS.length - 1)) % ABAS.length];
    if (!novo) return;
    escolher(novo.id);
    botoes.current[novo.id]?.focus();
  };

  return (
    <div className={estilos.tela}>
      <header className={estilos.topo}>
        <TituloDeTela>{t.titulo}</TituloDeTela>
      </header>
      <div className={estilos.abas} role="tablist" aria-label={t.abas}>
        {ABAS.map((item, indice) => (
          <button
            key={item.id}
            ref={(elemento) => {
              botoes.current[item.id] = elemento;
            }}
            type="button"
            role="tab"
            id={`aba-${item.id}`}
            aria-selected={aba === item.id}
            aria-controls={`painel-${item.id}`}
            tabIndex={aba === item.id ? 0 : -1}
            className={estilos.aba}
            onClick={() => escolher(item.id)}
            onKeyDown={(evento) => aoTeclar(evento, indice)}
          >
            {item.rotulo}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`painel-${aba}`} aria-labelledby={`aba-${aba}`}>
        {aba === 'guia' ? <AbaDoGuia /> : <AbaDeRegras />}
      </div>
    </div>
  );
}
