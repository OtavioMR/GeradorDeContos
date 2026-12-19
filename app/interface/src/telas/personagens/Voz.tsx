import {
  FalasDeTeste,
  MAX_EXEMPLOS_DE_FALA,
  SITUACOES_DA_VOZ,
  type ExemploDeFala,
} from '@gc/compartilhado';
import { MessageSquareQuote, Plus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto, CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { executarTarefa } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import { novoId } from '../../utilidades/novoId.ts';
import estilos from './Personagens.module.css';

const t = textos.personagens.ficha;

/**
 * Os **Exemplos de fala** da parte Voz: falas escritas à mão (ou guardadas do **Testar a voz**).
 * Cada uma tem a situação e o texto. Vão nos pedidos da IA (01_produto.md, seção 4.3).
 */
export function ExemplosDeFala({
  exemplos,
  aoMudar,
  aoSair,
}: {
  exemplos: readonly ExemploDeFala[];
  aoMudar: (exemplos: ExemploDeFala[], naHora: boolean) => void;
  aoSair: () => void;
}) {
  const cheia = exemplos.length >= MAX_EXEMPLOS_DE_FALA;
  const mudarLinha = (linha: ExemploDeFala, parcial: Partial<ExemploDeFala>) =>
    aoMudar(
      exemplos.map((exemplo) => (exemplo.id === linha.id ? { ...linha, ...parcial } : exemplo)),
      false,
    );

  return (
    <div className={estilos.exemplos}>
      <h3 className={estilos.tituloDosExemplos}>{t.exemplosDeFala}</h3>
      <p className={estilos.dicaDaParte}>{t.exemplosDeFalaDica}</p>
      {exemplos.length === 0 ? <p className={estilos.dicaDaParte}>{t.semExemplos}</p> : null}

      <ul className={estilos.listaDeExemplos}>
        {exemplos.map((linha, indice) => (
          <li key={linha.id}>
            <div role="group" aria-label={t.exemplo(indice + 1)} className={estilos.exemplo}>
              <CampoDeTexto
                rotulo={t.situacaoDoExemplo}
                maxLength={80}
                value={linha.situacao}
                onChange={(evento) => mudarLinha(linha, { situacao: evento.target.value })}
                onBlur={aoSair}
              />
              <AreaDeTexto
                rotulo={t.textoDoExemplo}
                maxLength={1000}
                value={linha.texto}
                onChange={(evento) => mudarLinha(linha, { texto: evento.target.value })}
                onBlur={aoSair}
              />
              <Botao
                variante="discreto"
                icone={<X size={16} strokeWidth={1.5} aria-hidden="true" />}
                aria-label={t.tirarExemplo(indice + 1)}
                onClick={() =>
                  aoMudar(
                    exemplos.filter((exemplo) => exemplo.id !== linha.id),
                    true,
                  )
                }
              >
                {t.tirar}
              </Botao>
            </div>
          </li>
        ))}
      </ul>

      <div>
        <Botao
          icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
          disabled={cheia}
          onClick={() => aoMudar([...exemplos, { id: novoId(), situacao: '', texto: '' }], true)}
        >
          {t.escreverExemplo}
        </Botao>
        {cheia ? (
          <p className={estilos.dicaDaParte} role="status">
            {t.fichaCheiaDeExemplos(MAX_EXEMPLOS_DE_FALA)}
          </p>
        ) : null}
      </div>
    </div>
  );
}

interface EstadoDoPainel {
  /** `null` = painel fechado. */
  falas: FalasDeTeste | null;
  pensando: boolean;
  erro: string | undefined;
}

const FECHADO: EstadoDoPainel = { falas: null, pensando: false, erro: undefined };

/**
 * O botão **Testar a voz** e o painel com as três falas (irritado, com carinho, com ciúme).
 * Cada fala pode virar um exemplo de fala. "Testar de novo" pede falas diferentes das já vistas.
 */
export function TestarAVoz({
  personagemId,
  historiaId,
  inspiradoEmMim,
  cheia,
  salvarAntes,
  aoGuardar,
}: {
  personagemId: string;
  historiaId: string | undefined;
  inspiradoEmMim: boolean;
  /** A ficha já tem o máximo de exemplos. */
  cheia: boolean;
  /** O servidor lê a ficha do disco: o que está pendente precisa ir antes. */
  salvarAntes: () => Promise<void>;
  aoGuardar: (situacao: string, texto: string) => void;
}) {
  const [painel, setPainel] = useState<EstadoDoPainel>(FECHADO);
  const [aberto, setAberto] = useState(false);
  const [guardadas, setGuardadas] = useState<ReadonlySet<string>>(new Set());
  const [vistas, setVistas] = useState<string[]>([]);
  const controle = useRef<AbortController | undefined>(undefined);
  const titulo = useRef<HTMLHeadingElement>(null);
  const idDoTitulo = useId();

  useEffect(() => () => controle.current?.abort(), []);
  // O foco vai para o título quando as falas chegam, para o leitor de tela anunciar o painel.
  useEffect(() => {
    if (painel.falas || painel.erro) titulo.current?.focus();
  }, [painel.falas, painel.erro]);

  if (inspiradoEmMim) return <p className={estilos.dicaDaParte}>{t.testarAVozInspirado}</p>;

  const pedir = async (evitar: string[]) => {
    controle.current?.abort();
    const meu = new AbortController();
    controle.current = meu;
    setAberto(true);
    setPainel({ falas: null, pensando: true, erro: undefined });
    try {
      await salvarAntes();
      const falas = await executarTarefa(
        {
          tarefa: 'testar_voz',
          historiaId,
          parametros: { personagemId, evitar },
        },
        FalasDeTeste,
        meu.signal,
      );
      if (meu.signal.aborted) return;
      setGuardadas(new Set());
      setVistas((antes) => [...antes, ...SITUACOES_DA_VOZ.map((situacao) => falas[situacao.id])]);
      setPainel({ falas, pensando: false, erro: undefined });
    } catch (falha) {
      if (meu.signal.aborted) return;
      setPainel({
        falas: null,
        pensando: false,
        erro: falha instanceof Error ? falha.message : textos.erros.ia.generico,
      });
    }
  };

  const fechar = () => {
    controle.current?.abort();
    setAberto(false);
    setPainel(FECHADO);
    setVistas([]);
    setGuardadas(new Set());
  };

  return (
    <div className={estilos.testarAVoz}>
      <div className={estilos.acoesDaVoz}>
        <Botao
          icone={<MessageSquareQuote size={16} strokeWidth={1.5} aria-hidden="true" />}
          ocupado={painel.pensando}
          onClick={() => void pedir([])}
          aria-expanded={aberto}
        >
          {painel.pensando ? t.testandoAVoz : t.testarAVoz}
        </Botao>
      </div>

      {aberto ? (
        <section
          className={estilos.painelDaVoz}
          aria-labelledby={idDoTitulo}
          aria-live="polite"
          aria-busy={painel.pensando}
        >
          <h3 id={idDoTitulo} ref={titulo} tabIndex={-1} className={estilos.tituloDoPainel}>
            {t.testarAVoz}
          </h3>

          {painel.pensando ? <p role="status">{t.testandoAVoz}</p> : null}
          {painel.erro ? (
            <p className={estilos.erro} role="alert">
              {painel.erro}
            </p>
          ) : null}

          {painel.falas ? (
            <ul className={estilos.falas} aria-label={t.falasDeTeste}>
              {SITUACOES_DA_VOZ.map((situacao) => {
                const texto = painel.falas?.[situacao.id] ?? '';
                const jaGuardada = guardadas.has(situacao.id);
                return (
                  <li key={situacao.id} className={estilos.fala}>
                    <span className={estilos.situacaoDaFala}>{situacao.rotulo}</span>
                    <p className={estilos.textoDaFala}>{texto}</p>
                    <Botao
                      variante="discreto"
                      disabled={jaGuardada || cheia}
                      aria-label={jaGuardada ? undefined : t.guardarFala(situacao.rotulo)}
                      onClick={() => {
                        aoGuardar(situacao.rotulo, texto);
                        setGuardadas((antes) => new Set(antes).add(situacao.id));
                      }}
                    >
                      {jaGuardada ? t.guardado : t.guardarComoExemplo}
                    </Botao>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {painel.falas && cheia ? (
            <p className={estilos.dicaDaParte}>{t.fichaCheiaDeExemplos(MAX_EXEMPLOS_DE_FALA)}</p>
          ) : null}

          <div className={estilos.acoesDaVoz}>
            {painel.erro ? (
              <Botao onClick={() => void pedir(vistas)}>{t.tentarDeNovo}</Botao>
            ) : (
              <Botao ocupado={painel.pensando} onClick={() => void pedir(vistas)}>
                {t.testarDeNovo}
              </Botao>
            )}
            <Botao variante="discreto" onClick={fechar}>
              {t.fecharTeste}
            </Botao>
          </div>
        </section>
      ) : null}
    </div>
  );
}
