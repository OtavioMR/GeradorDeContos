import { PreferenciaProposta, type RegraRapida } from '@gc/compartilhado';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { useAcoesDeRegras } from '../../dados/consultas.ts';
import { executarTarefa } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './GuardarComoPreferencia.module.css';

const t = textos.preferencia;

/** Decidido (guardei ou disse "agora não"): não pergunta de novo, nem depois de recarregar. */
export const chaveDaPreferencia = (trabalhoId: string) => `gc:preferencia-decidida:${trabalhoId}`;

type Estado = { tipo: 'pensando' } | { tipo: 'erro'; mensagem: string } | { tipo: 'pronto' };

/**
 * "Guardar como preferência?" depois de um "Mudar algo" (05_interface.md, seção 7.6). A IA transforma
 * o pedido numa regra curta e geral; eu leio, edito e guardo em Meu gosto, ou digo "agora não".
 */
export function GuardarComoPreferencia({
  trabalhoId,
  historiaId,
  pedido,
}: {
  trabalhoId: string;
  historiaId: string;
  pedido: string;
}) {
  const { criar } = useAcoesDeRegras();
  const avisar = useAvisos();
  const navegar = useNavigate();
  const idDoTexto = useId();
  const idDoTipo = useId();
  const chave = chaveDaPreferencia(trabalhoId);
  const [decidida, setDecidida] = useState(() => localStorage.getItem(chave) === '1');
  const [estado, setEstado] = useState<Estado>({ tipo: 'pensando' });
  const [texto, setTexto] = useState('');
  const [tipo, setTipo] = useState<RegraRapida['tipo']>('fazer');
  const [tentativa, setTentativa] = useState(0);
  const [erroAoGuardar, setErroAoGuardar] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (decidida) return;
    const controle = new AbortController();
    executarTarefa(
      { tarefa: 'generalizar_preferencia', parametros: { pedido } },
      PreferenciaProposta,
      controle.signal,
    )
      .then((regra) => {
        if (controle.signal.aborted) return;
        setTexto(regra.texto);
        setTipo(regra.tipo);
        setEstado({ tipo: 'pronto' });
      })
      .catch((falha: unknown) => {
        if (controle.signal.aborted) return;
        setEstado({
          tipo: 'erro',
          mensagem: falha instanceof Error && falha.message ? falha.message : t.falhou,
        });
      });
    return () => controle.abort();
  }, [decidida, pedido, tentativa]);

  if (decidida) return null;

  const encerrar = () => {
    localStorage.setItem(chave, '1');
    setDecidida(true);
  };

  const guardar = () => {
    if (texto.trim() === '') return;
    setErroAoGuardar(false);
    criar.mutate(
      { texto: texto.trim(), tipo, historiaDeOrigem: historiaId },
      {
        onSuccess: () => {
          encerrar();
          avisar({
            texto: t.guardada,
            acao: { rotulo: t.ver, aoClicar: () => void navegar('/gosto?aba=regras') },
          });
        },
        onError: () => setErroAoGuardar(true),
      },
    );
  };

  return (
    <section className={estilos.faixa} aria-labelledby={`${idDoTexto}-titulo`}>
      <h2 id={`${idDoTexto}-titulo`} ref={titulo} className={estilos.titulo}>
        {t.titulo}
      </h2>
      <p className={estilos.pedido}>{t.voceDisse(pedido)}</p>

      {estado.tipo === 'pensando' ? (
        <p className={estilos.estado} role="status">
          {t.pensando}
        </p>
      ) : null}

      {estado.tipo === 'erro' ? (
        <>
          <p className={estilos.erro} role="alert">
            {estado.mensagem}
          </p>
          <div className={estilos.acoes}>
            <Botao
              variante="principal"
              onClick={() => {
                setEstado({ tipo: 'pensando' });
                setTentativa(tentativa + 1);
              }}
            >
              {t.tentarDeNovo}
            </Botao>
            <Botao variante="discreto" onClick={encerrar}>
              {t.agoraNao}
            </Botao>
          </div>
        </>
      ) : null}

      {estado.tipo === 'pronto' ? (
        <>
          <div className={estilos.campos}>
            <div className={estilos.campo}>
              <label htmlFor={idDoTipo}>{t.tipo}</label>
              <select
                id={idDoTipo}
                value={tipo}
                onChange={(evento) => setTipo(evento.target.value as RegraRapida['tipo'])}
              >
                <option value="fazer">{textos.gosto.tipos.fazer}</option>
                <option value="evitar">{textos.gosto.tipos.evitar}</option>
              </select>
            </div>
            <div className={`${estilos.campo} ${estilos.cresce}`}>
              <label htmlFor={idDoTexto}>{t.regraProposta}</label>
              <input
                id={idDoTexto}
                value={texto}
                maxLength={400}
                onChange={(evento) => setTexto(evento.target.value)}
                onKeyDown={(evento) => {
                  if (evento.key === 'Enter') {
                    evento.preventDefault();
                    guardar();
                  }
                }}
              />
            </div>
          </div>
          {erroAoGuardar ? (
            <p className={estilos.erro} role="alert">
              {t.naoGuardou}
            </p>
          ) : null}
          <div className={estilos.acoes}>
            <Botao
              variante="principal"
              ocupado={criar.isPending}
              disabled={texto.trim() === ''}
              onClick={guardar}
            >
              {t.guardar}
            </Botao>
            <Botao variante="discreto" onClick={encerrar}>
              {t.agoraNao}
            </Botao>
          </div>
        </>
      ) : null}
    </section>
  );
}
