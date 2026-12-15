import { LIMITE_DO_GUIA, type RespostaDoGuia } from '@gc/compartilhado';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { ErroDeApi } from '../../dados/cliente.ts';
import { chaves, gravarGuia, useGuia } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './AbaDoGuia.module.css';
import { secaoDoCursor, secoesDoGuia } from './secoes.ts';

const t = textos.gosto;
const ESPERA_DO_SALVAMENTO_EM_MS = 800;
const ESPERA_DE_NOVA_TENTATIVA_EM_MS = 3000;
const numero = (n: number) => n.toLocaleString('pt-BR');

type EstadoDoSalvamento = 'salvo' | 'pendente' | 'salvando' | 'erro' | 'conflito';

/**
 * O editor do guia. Salva 800 ms depois de parar de digitar e ao sair do campo (05_interface.md,
 * seção 8.1). Cada gravação leva a versão que a tela leu; se outra janela mudou o guia, o servidor
 * recusa e a tela avisa, sem perder o que está escrito aqui.
 */
function Editor({ inicial, aoRecarregar }: { inicial: RespostaDoGuia; aoRecarregar: () => void }) {
  const cliente = useQueryClient();
  const [texto, setTexto] = useState(inicial.texto);
  const [estado, setEstado] = useState<EstadoDoSalvamento>('salvo');
  const [cursor, setCursor] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);

  const textoAtual = useRef(inicial.texto);
  const textoSalvo = useRef(inicial.texto);
  const versao = useRef(inicial.versao);
  const gravando = useRef(false);
  const emConflito = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const salvar = useCallback(
    async function salvar(): Promise<void> {
      clearTimeout(temporizador.current);
      if (gravando.current || emConflito.current) return;
      if (textoAtual.current === textoSalvo.current) {
        setEstado('salvo');
        return;
      }
      gravando.current = true;
      setEstado('salvando');
      const enviado = textoAtual.current;
      try {
        const gravado = await gravarGuia(enviado, versao.current);
        versao.current = gravado.versao;
        textoSalvo.current = enviado;
        gravando.current = false;
        cliente.setQueryData(chaves.guia, gravado);
        // Se deu tempo de digitar mais durante a gravação, grava de novo.
        if (textoAtual.current === enviado) setEstado('salvo');
        else await salvar();
      } catch (erro) {
        gravando.current = false;
        if (erro instanceof ErroDeApi && erro.codigo === 'CONFLITO') {
          emConflito.current = true;
          setEstado('conflito');
        } else {
          setEstado('erro');
          temporizador.current = setTimeout(() => void salvar(), ESPERA_DE_NOVA_TENTATIVA_EM_MS);
        }
      }
    },
    [cliente],
  );

  // Ao sair da tela, fechar a janela ou esconder o app, guarda o que ainda não foi salvo.
  useEffect(() => {
    const guardar = () => void salvar();
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden') guardar();
    };
    window.addEventListener('pagehide', guardar);
    document.addEventListener('visibilitychange', aoEsconder);
    return () => {
      window.removeEventListener('pagehide', guardar);
      document.removeEventListener('visibilitychange', aoEsconder);
      guardar();
      clearTimeout(temporizador.current);
    };
  }, [salvar]);

  const aoDigitar = (novo: string) => {
    setTexto(novo);
    textoAtual.current = novo;
    if (emConflito.current) return;
    setEstado('pendente');
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => void salvar(), ESPERA_DO_SALVAMENTO_EM_MS);
  };

  const secoes = useMemo(() => secoesDoGuia(texto), [texto]);
  const secaoAtual = secaoDoCursor(secoes, cursor);

  const irPara = (posicao: number) => {
    const elemento = area.current;
    if (!elemento) return;
    // Mede a altura do texto até o título para rolar até ele: o `textarea` não rola sozinho.
    const completo = elemento.value;
    elemento.value = completo.slice(0, posicao);
    const altura = elemento.scrollHeight;
    elemento.value = completo;
    const estilo = getComputedStyle(elemento);
    const linha = parseFloat(estilo.lineHeight) || 24;
    elemento.scrollTop = Math.max(0, altura - parseFloat(estilo.paddingBottom) - linha);
    elemento.focus({ preventScroll: true });
    elemento.setSelectionRange(posicao, posicao);
    setCursor(posicao);
  };

  const mensagemDoEstado: Record<EstadoDoSalvamento, string> = {
    salvo: textos.salvamento.salvo,
    pendente: textos.salvamento.pendente,
    salvando: textos.salvamento.salvando,
    erro: textos.salvamento.naoSalvou,
    conflito: textos.salvamento.pendente,
  };

  return (
    <>
      {estado === 'conflito' ? (
        <div className={estilos.conflito}>
          <Faixa tom="erro" titulo={t.conflito}>
            {t.conflitoDetalhe}
          </Faixa>
          <Botao onClick={aoRecarregar}>{t.recarregar}</Botao>
        </div>
      ) : null}
      {texto.length > LIMITE_DO_GUIA ? <Faixa titulo={t.pesado(numero(LIMITE_DO_GUIA))} /> : null}
      <div className={estilos.guia}>
        <nav className={estilos.indice} aria-label={t.secoes}>
          <h2 className={estilos.tituloDoIndice}>{t.secoes}</h2>
          {secoes.length === 0 ? (
            <p className={estilos.semSecoes}>{t.semSecoes}</p>
          ) : (
            <ul>
              {secoes.map((secao, indice) => (
                <li key={`${secao.posicao}`} data-nivel={secao.nivel}>
                  <button
                    type="button"
                    className={estilos.secao}
                    aria-current={indice === secaoAtual ? 'location' : undefined}
                    onClick={() => irPara(secao.posicao)}
                  >
                    {secao.titulo}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
        <textarea
          ref={area}
          className={estilos.editor}
          aria-label={t.editor}
          value={texto}
          spellCheck
          lang="pt-BR"
          onChange={(evento) => aoDigitar(evento.target.value)}
          onSelect={(evento) => setCursor(evento.currentTarget.selectionStart)}
          onBlur={() => void salvar()}
        />
      </div>
      <footer className={estilos.rodape}>
        <span>{t.tamanhoEExplicacao(numero(texto.length))}</span>
        <span role="status" className={estilos.estado} data-estado={estado}>
          {mensagemDoEstado[estado]}
        </span>
      </footer>
    </>
  );
}

export function AbaDoGuia() {
  const guia = useGuia();
  // Cada recarga (depois de um conflito) refaz o editor com o texto que está no servidor.
  const [geracao, setGeracao] = useState(0);

  if (guia.isError && !guia.data) return <Faixa tom="erro" titulo={t.erroAoCarregar} />;
  if (!guia.data) return <p aria-busy="true">{t.carregando}</p>;

  return (
    <Editor
      key={geracao}
      inicial={guia.data}
      aoRecarregar={() => void guia.refetch().then(() => setGeracao((anterior) => anterior + 1))}
    />
  );
}
