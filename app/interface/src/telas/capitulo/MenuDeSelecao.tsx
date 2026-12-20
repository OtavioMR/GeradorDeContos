import { MAX_PALAVRAS_DO_TRECHO, type IdDaAcaoDeTrecho } from '@gc/compartilhado';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './MenuDeSelecao.module.css';

const t = textos.ajustes.trecho;

interface Selecao {
  texto: string;
  /** Onde a seleção está na janela, para pôr o menu em cima dela. */
  topo: number;
  baixo: number;
  meio: number;
}

type Modo = 'menu' | 'tom' | 'fala';

export interface PedidoDoMenu {
  acao: IdDaAcaoDeTrecho;
  trecho: string;
  instrucao?: string;
}

/** O texto selecionado dentro do corpo do capítulo, ou nada (seleção fora dele ou vazia). */
export function lerSelecaoDoCorpo(): Selecao | undefined {
  const selecao = window.getSelection();
  if (!selecao || selecao.rangeCount === 0 || selecao.isCollapsed) return undefined;
  const faixa = selecao.getRangeAt(0);
  const origem = faixa.commonAncestorContainer;
  const elemento = origem instanceof Element ? origem : origem.parentElement;
  if (!elemento?.closest('[data-corpo-do-capitulo="true"]')) return undefined;
  const texto = selecao.toString().trim();
  if (texto === '') return undefined;
  const caixa = faixa.getBoundingClientRect();
  return {
    texto,
    topo: caixa.top,
    baixo: caixa.bottom,
    meio: caixa.left + caixa.width / 2,
  };
}

/**
 * A barrinha que aparece ao selecionar um trecho do capítulo (05_interface.md, seção 7.6):
 * Reescrever, Alongar, Encurtar, Mudar o tom e Mudar esta fala. Os dois últimos perguntam como
 * deve ficar antes de pedir.
 */
export function MenuDeSelecao({
  nomeDaIA,
  ocupado,
  erro,
  aoPedir,
}: {
  nomeDaIA: string;
  ocupado: boolean;
  erro: string | undefined;
  aoPedir: (pedido: PedidoDoMenu) => void;
}) {
  const [selecao, setSelecao] = useState<Selecao | undefined>(undefined);
  const [modo, setModo] = useState<Modo>('menu');
  const [instrucao, setInstrucao] = useState('');
  const caixa = useRef<HTMLDivElement>(null);
  const idDoCampo = useId();

  const fechar = useCallback(() => {
    setSelecao(undefined);
    setModo('menu');
    setInstrucao('');
  }, []);

  // Enquanto escrevo o tom ou a fala, o foco sai do texto e a seleção se perde: o menu guarda a sua.
  useEffect(() => {
    const aoSelecionar = () => {
      if (modo !== 'menu') return;
      setSelecao(lerSelecaoDoCorpo());
    };
    const aoRolarOuRedimensionar = () => {
      if (modo === 'menu') setSelecao(lerSelecaoDoCorpo());
    };
    document.addEventListener('selectionchange', aoSelecionar);
    window.addEventListener('scroll', aoRolarOuRedimensionar, { passive: true });
    window.addEventListener('resize', aoRolarOuRedimensionar);
    return () => {
      document.removeEventListener('selectionchange', aoSelecionar);
      window.removeEventListener('scroll', aoRolarOuRedimensionar);
      window.removeEventListener('resize', aoRolarOuRedimensionar);
    };
  }, [modo]);

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape' && selecao) {
        fechar();
        window.getSelection()?.removeAllRanges();
      } else if (evento.altKey && evento.key.toLowerCase() === 't' && selecao) {
        evento.preventDefault();
        caixa.current?.querySelector<HTMLElement>('button, input')?.focus();
      }
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [selecao, fechar]);

  // Clicar fora do menu, com a pergunta aberta, desiste dela.
  useEffect(() => {
    if (modo === 'menu') return;
    const aoClicar = (evento: MouseEvent) => {
      if (!caixa.current?.contains(evento.target as Node)) fechar();
    };
    document.addEventListener('mousedown', aoClicar);
    return () => document.removeEventListener('mousedown', aoClicar);
  }, [modo, fechar]);

  if (!selecao) return null;

  const palavras = selecao.texto.split(/\s+/).length;
  const grande = palavras > MAX_PALAVRAS_DO_TRECHO;
  const acima = selecao.topo > 72;
  const estilo = {
    top: acima ? selecao.topo - 8 : selecao.baixo + 8,
    left: Math.min(Math.max(selecao.meio, 160), window.innerWidth - 160),
  };

  const pedir = (acao: IdDaAcaoDeTrecho, detalhe?: string) => {
    aoPedir({ acao, trecho: selecao.texto, ...(detalhe ? { instrucao: detalhe } : {}) });
    fechar();
    window.getSelection()?.removeAllRanges();
  };

  const perguntando = modo !== 'menu';
  const acao: IdDaAcaoDeTrecho = modo === 'fala' ? 'mudar_fala' : 'mudar_tom';

  return (
    <div
      ref={caixa}
      className={estilos.menu}
      data-posicao={acima ? 'acima' : 'abaixo'}
      style={estilo}
      role="toolbar"
      aria-label={t.menu}
      aria-keyshortcuts="Alt+T"
      title={`${t.usaIa(nomeDaIA)}. ${t.dica}`}
      // Clicar nos botões não pode desfazer a seleção do texto.
      onMouseDown={(evento) => {
        if (!(evento.target as HTMLElement).closest('input')) evento.preventDefault();
      }}
    >
      {perguntando ? (
        <form
          className={estilos.pergunta}
          onSubmit={(evento) => {
            evento.preventDefault();
            if (instrucao.trim() !== '') pedir(acao, instrucao.trim());
          }}
        >
          <label htmlFor={idDoCampo} className={estilos.rotulo}>
            {modo === 'tom' ? t.tomRotulo : t.falaRotulo}
          </label>
          {modo === 'tom' ? (
            <span className={estilos.sugestoes}>
              {t.tomSugestoes.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  className={estilos.sugestao}
                  onClick={() => pedir('mudar_tom', sugestao.toLocaleLowerCase('pt-BR'))}
                >
                  {sugestao}
                </button>
              ))}
            </span>
          ) : null}
          <span className={estilos.linha}>
            <input
              id={idDoCampo}
              className={estilos.campo}
              value={instrucao}
              maxLength={500}
              placeholder={modo === 'tom' ? t.tomExemplo : t.falaExemplo}
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              onChange={(evento) => setInstrucao(evento.target.value)}
            />
            <Botao type="submit" variante="principal" disabled={instrucao.trim() === ''}>
              {t.aplicar}
            </Botao>
            <Botao
              variante="discreto"
              onClick={() => {
                setModo('menu');
                setInstrucao('');
              }}
            >
              {t.voltar}
            </Botao>
          </span>
        </form>
      ) : (
        <>
          {(
            [
              ['reescrever', t.reescrever],
              ['alongar', t.alongar],
              ['encurtar', t.encurtar],
            ] as const
          ).map(([id, rotulo]) => (
            <Botao
              key={id}
              variante="discreto"
              disabled={ocupado || grande}
              onClick={() => pedir(id)}
            >
              {rotulo}
            </Botao>
          ))}
          {(['mudar_tom', 'mudar_fala'] as const).map((id) => (
            <Botao
              key={id}
              variante="discreto"
              disabled={ocupado || grande}
              aria-haspopup="dialog"
              onClick={() => setModo(id === 'mudar_tom' ? 'tom' : 'fala')}
            >
              {id === 'mudar_tom' ? t.mudarTom : t.mudarFala}
            </Botao>
          ))}
        </>
      )}
      {erro ? (
        <p className={estilos.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
