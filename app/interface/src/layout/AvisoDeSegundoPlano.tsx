import type { Trabalho } from '@gc/compartilhado';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Botao } from '../componentes/Botao.tsx';
import { Faixa } from '../componentes/Faixa.tsx';
import { useAcaoDeTrabalho, useTrabalhos } from '../dados/consultas.ts';
import { textos } from '../textos/pt-BR.ts';
import estilos from './AppLayout.module.css';

const CHAVE_VISTO_EM = 'gc:visto-em';
const CHAVE_DISPENSADOS = 'gc:dispensados';
const CADA_QUANTO_GUARDAR_EM_MS = 15_000;

export interface EscritaDeFora {
  trabalho: Trabalho;
  tipo: 'pronto' | 'parou';
}

const ehEscritaDeCapitulo = (trabalho: Trabalho) =>
  (trabalho.receita === 'gerar_capitulo' || trabalho.receita === 'continuar_capitulo') &&
  trabalho.parametros.soPlano !== true &&
  trabalho.historiaId !== undefined;

/**
 * O que aconteceu com as escritas enquanto a janela esteve fechada (05_interface.md, seção 9.4):
 * capítulos que ficaram prontos depois da última vez que a janela esteve aberta, e escritas que
 * pararam porque o app foi fechado no meio.
 */
export function escritasDeFora(
  trabalhos: readonly Trabalho[],
  vistoEm: string | undefined,
  dispensados: readonly string[],
): EscritaDeFora[] {
  const achadas: EscritaDeFora[] = [];
  for (const trabalho of trabalhos) {
    if (!ehEscritaDeCapitulo(trabalho) || dispensados.includes(trabalho.id)) continue;
    if (
      trabalho.estado === 'concluido' &&
      vistoEm !== undefined &&
      (trabalho.terminadoEm ?? '') > vistoEm
    ) {
      achadas.push({ trabalho, tipo: 'pronto' });
    } else if (trabalho.estado === 'interrompido') {
      achadas.push({ trabalho, tipo: 'parou' });
    }
  }
  return achadas;
}

const lerLista = (chave: string): string[] => {
  try {
    const bruto: unknown = JSON.parse(localStorage.getItem(chave) ?? '[]');
    return Array.isArray(bruto)
      ? bruto.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
};

/** "Enquanto você estava fora…" no topo da tela, uma vez, ao abrir a janela. */
export function AvisoDeSegundoPlano() {
  const trabalhos = useTrabalhos();
  const acao = useAcaoDeTrabalho();
  const [lista, setLista] = useState<EscritaDeFora[]>([]);
  const decidiu = useRef(false);
  // A última vez que a janela esteve aberta, lida antes de este componente começar a atualizá-la.
  const [vistoEmAoAbrir] = useState(() => localStorage.getItem(CHAVE_VISTO_EM) ?? undefined);

  // Decide uma vez, quando a lista de trabalhos chega: depois disso a janela está "vista".
  useEffect(() => {
    if (decidiu.current || !trabalhos.data) return;
    decidiu.current = true;
    setLista(escritasDeFora(trabalhos.data, vistoEmAoAbrir, lerLista(CHAVE_DISPENSADOS)));
  }, [trabalhos.data, vistoEmAoAbrir]);

  // Enquanto a janela está aberta, guarda "visto em" de tempos em tempos e ao fechar.
  useEffect(() => {
    const guardar = () => localStorage.setItem(CHAVE_VISTO_EM, new Date().toISOString());
    guardar();
    const temporizador = setInterval(guardar, CADA_QUANTO_GUARDAR_EM_MS);
    window.addEventListener('pagehide', guardar);
    return () => {
      clearInterval(temporizador);
      window.removeEventListener('pagehide', guardar);
      guardar();
    };
  }, []);

  const dispensar = (id: string) => {
    localStorage.setItem(CHAVE_DISPENSADOS, JSON.stringify([...lerLista(CHAVE_DISPENSADOS), id]));
    setLista((atual) => atual.filter((item) => item.trabalho.id !== id));
  };

  if (lista.length === 0) return null;
  const t = textos.capitulo.foraDaJanela;
  return (
    <div className={estilos.aviso}>
      {lista.map(({ trabalho, tipo }) => {
        const capitulo = trabalho.capitulo ?? 1;
        const palavras = trabalho.passos.reduce((soma, passo) => soma + (passo.palavras ?? 0), 0);
        const destino = `/historia/${trabalho.historiaId}/capitulo/${capitulo}`;
        return (
          <Faixa
            key={trabalho.id}
            tom="alerta"
            titulo={tipo === 'pronto' ? t.pronto(capitulo, palavras) : t.parou(capitulo)}
          >
            <span className={estilos.acoesDoAviso}>
              {tipo === 'pronto' ? (
                <Link to={destino} onClick={() => dispensar(trabalho.id)}>
                  {t.lerAgora}
                </Link>
              ) : (
                <Botao
                  disabled={acao.isPending}
                  onClick={() => {
                    acao.mutate({ acao: 'continuar', id: trabalho.id });
                    dispensar(trabalho.id);
                  }}
                >
                  {t.continuar}
                </Botao>
              )}
              <Botao variante="discreto" onClick={() => dispensar(trabalho.id)}>
                {t.dispensar}
              </Botao>
            </span>
          </Faixa>
        );
      })}
    </div>
  );
}
