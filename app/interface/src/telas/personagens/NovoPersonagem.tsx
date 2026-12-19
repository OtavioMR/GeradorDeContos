import {
  PAPEIS,
  escolhasDaFicha,
  esquemaDaFicha,
  modeloPorId,
  type JeitoDeCriar,
} from '@gc/compartilhado';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Alternador } from '../../componentes/Alternador.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { useConfig } from '../../dados/consultas.ts';
import { useAcoesDePersonagem, type PedidoParaCriar } from '../../dados/personagens.ts';
import { useTarefaRapida } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Personagens.module.css';

const t = textos.personagens.criar;
const JEITOS: JeitoDeCriar[] = ['eu_preencho', 'com_ajuda', 'ia_cria'];
/** O esquema é montado do catálogo uma vez só: o gancho da tarefa depende dele ser o mesmo. */
const ESQUEMA_DA_FICHA = esquemaDaFicha();

/**
 * "Novo personagem": **Eu preencho**, **Com ajuda da IA** ou **A IA cria** (01_produto.md,
 * seção 4.2). Nos dois jeitos com IA a ficha só é gravada depois que a IA responde: cancelar não
 * deixa ficha vazia.
 */
export function NovoPersonagem({
  aoFechar,
  historiaId,
}: {
  aoFechar: () => void;
  /** Chamado de dentro de uma história: o personagem entra no elenco e a tela não muda. */
  historiaId?: string;
}) {
  const navegar = useNavigate();
  const config = useConfig();
  const acoes = useAcoesDePersonagem();
  const tarefa = useTarefaRapida(ESQUEMA_DA_FICHA);
  const [jeito, setJeito] = useState<JeitoDeCriar>('eu_preencho');
  const [inspirado, setInspirado] = useState(false);
  const [ideia, setIdeia] = useState('');
  const [papel, setPapel] = useState('');
  const [erro, setErro] = useState<string | undefined>(undefined);

  const idDaIA = config.data?.ia.porGrupo.planejamento;
  const nomeDaIA = (idDaIA ? modeloPorId(idDaIA)?.nome : undefined) ?? '…';
  const comIa = jeito !== 'eu_preencho';
  const pensando = tarefa.estado === 'pensando';
  const ocupado = pensando || acoes.criar.isPending || acoes.copiarParaAHistoria.isPending;
  const faltaIdeia = jeito === 'com_ajuda' && ideia.trim() === '';

  const gravar = async (pedido: PedidoParaCriar) => {
    try {
      const criado = await acoes.criar.mutateAsync(pedido);
      if (historiaId) {
        await acoes.copiarParaAHistoria.mutateAsync({ historiaId, personagemId: criado.id });
        aoFechar();
        return;
      }
      void navegar(`/personagens/${criado.id}`);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : textos.personagens.erro);
    }
  };

  const criar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (ocupado || faltaIdeia) return;
    setErro(undefined);
    if (jeito === 'eu_preencho') {
      await gravar({ jeitoDeCriar: 'eu_preencho', inspiradoEmMim: inspirado, campos: {} });
      return;
    }
    const pedidoDaIdeia = jeito === 'com_ajuda' ? ideia.trim() : undefined;
    const resposta = await tarefa.executar({
      tarefa: 'criar_personagem',
      parametros: {
        ...(pedidoDaIdeia ? { ideia: pedidoDaIdeia } : {}),
        ...(jeito === 'ia_cria' && papel ? { papel } : {}),
      },
    });
    // Cancelado ou com erro: a mensagem já está na tela e nada foi gravado.
    if (!resposta) return;
    await gravar({
      jeitoDeCriar: jeito,
      inspiradoEmMim: false,
      ...(pedidoDaIdeia ? { ideia: pedidoDaIdeia } : {}),
      campos: escolhasDaFicha(resposta.ficha),
      ...(resposta.resumo.trim() ? { resumo: resposta.resumo.trim() } : {}),
    });
  };

  return (
    <Dialogo titulo={t.titulo} aoFechar={aoFechar}>
      <form onSubmit={(evento) => void criar(evento)} className={estilos.formularioDoDialogo}>
        <fieldset className={estilos.jeitos} disabled={ocupado}>
          <legend className={estilos.legenda}>{t.jeito}</legend>
          {JEITOS.map((id) => (
            <label key={id} className={estilos.jeito}>
              <input
                type="radio"
                name="jeito-de-criar"
                value={id}
                checked={jeito === id}
                onChange={() => {
                  setJeito(id);
                  setErro(undefined);
                  tarefa.limpar();
                  if (id !== 'eu_preencho') setInspirado(false);
                }}
              />
              <strong>{t.jeitos[id].nome}</strong>
              <span className={estilos.explicacao}>{t.jeitos[id].explicacao}</span>
            </label>
          ))}
        </fieldset>

        {jeito === 'eu_preencho' ? (
          <div className={estilos.opcao}>
            <Alternador
              rotulo={t.inspirado}
              checked={inspirado}
              disabled={ocupado}
              onChange={(evento) => setInspirado(evento.target.checked)}
            />
            <p className={estilos.explicacao}>{t.inspiradoDica}</p>
          </div>
        ) : null}

        {jeito === 'com_ajuda' ? (
          <AreaDeTexto
            rotulo={t.ideia}
            dica={t.ideiaDica}
            placeholder={t.ideiaExemplo}
            value={ideia}
            disabled={ocupado}
            maxLength={2000}
            onChange={(evento) => setIdeia(evento.target.value)}
          />
        ) : null}

        {jeito === 'ia_cria' ? (
          <label className={estilos.papel}>
            {t.papel}
            <select
              value={papel}
              disabled={ocupado}
              onChange={(evento) => setPapel(evento.target.value)}
            >
              <option value="">{t.qualquerPapel}</option>
              {PAPEIS.map((opcao) => (
                <option key={opcao} value={opcao}>
                  {opcao}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {comIa ? <p className={estilos.explicacao}>{t.usaIa(nomeDaIA)}</p> : null}

        {tarefa.erro || erro ? (
          <p className={estilos.erro} role="alert">
            {tarefa.erro ?? erro}
          </p>
        ) : null}

        {pensando ? (
          <div className={estilos.criando}>
            <span role="status">{t.criando}</span>
            <Botao onClick={() => tarefa.limpar()}>{t.cancelar}</Botao>
          </div>
        ) : (
          <div className={estilos.botoes}>
            <Botao
              type="submit"
              variante="principal"
              ocupado={acoes.criar.isPending || acoes.copiarParaAHistoria.isPending}
              disabled={faltaIdeia}
            >
              {t.botao}
            </Botao>
            <Botao onClick={aoFechar}>{t.fechar}</Botao>
          </div>
        )}
      </form>
    </Dialogo>
  );
}
