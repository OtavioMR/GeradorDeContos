import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { useAcoesDaBiblia, useBiblia } from '../../dados/biblia.ts';
import { useConfig, useTrabalhos } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import { PainelDaBiblia } from '../biblia/Biblia.tsx';
import { iniciarPrimeiroCapitulo, type ModoDeInicioDoCapitulo } from './iniciarCapitulo.ts';
import estilos from './NovoConto.module.css';
import { iaDeEscrita } from './PassoTamanho.tsx';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.biblia;

/**
 * Passo final do Novo conto: gerar, editar, travar, refazer seções e aprovar a mini bíblia
 * antes de escrever (05_interface.md, seção 7.2).
 */
export function PassoBiblia({ controle }: { controle: ControleDoRascunho }) {
  const { rascunho } = controle;
  const historiaId = controle.idDaHistoria();
  const config = useConfig();
  const navegar = useNavigate();
  const avisar = useAvisos();
  const dados = useBiblia(historiaId);
  const { data: trabalhos } = useTrabalhos();
  const acoes = useAcoesDaBiblia(historiaId ?? '');

  // Ao entrar direto neste passo sem história criada ainda, garante um id para gerar ou editar.
  useEffect(() => {
    if (historiaId === undefined) void controle.garantirSalvo();
  }, [controle, historiaId]);

  const [iniciando, setIniciando] = useState<ModoDeInicioDoCapitulo | undefined>(undefined);
  const [erro, setErro] = useState<string | undefined>(undefined);

  const biblia = dados.data?.biblia ?? null;
  const versaoAprovada = dados.data?.versaoAprovada ?? null;
  const mudouDesdeAprovacao = dados.data?.mudouDesdeAprovacao ?? false;
  const precisaAprovar = biblia !== null && (versaoAprovada === null || mudouDesdeAprovacao);
  const trabalhoAtivo =
    historiaId === undefined
      ? undefined
      : (trabalhos ?? []).find(
          (trabalho) =>
            trabalho.historiaId === historiaId &&
            (trabalho.receita === 'gerar_biblia' || trabalho.receita === 'refazer_secao_biblia') &&
            (trabalho.estado === 'rodando' ||
              trabalho.estado === 'na_fila' ||
              trabalho.estado === 'aguardando_decisao'),
        );

  const ia = iaDeEscrita(rascunho, config.data?.ia.porGrupo.escrita);
  const serie = rascunho.tipo === 'serie';

  const concluirSerie = async () => {
    setIniciando('escrever');
    setErro(undefined);
    if (precisaAprovar) {
      try {
        await acoes.aprovar.mutateAsync();
      } catch {
        setErro(t.erroAoAprovarSerie);
        setIniciando(undefined);
        return;
      }
    }
    const id = historiaId ?? (await controle.garantirSalvo());
    void navegar(`/historia/${id}/mapa`);
  };

  const comecar = async (modo: ModoDeInicioDoCapitulo, aprovarAntes: boolean) => {
    setIniciando(modo);
    setErro(undefined);
    if (aprovarAntes && precisaAprovar) {
      try {
        await acoes.aprovar.mutateAsync();
      } catch {
        setErro(t.erroAoAprovar);
        setIniciando(undefined);
        return;
      }
    }
    try {
      const destino = await iniciarPrimeiroCapitulo(controle, modo, {
        tamanho: rascunho.tamanho,
        modelo: ia,
      });
      void navegar(destino);
    } catch {
      setErro(t.erroAoEscrever);
      setIniciando(undefined);
    }
  };

  const guardar = async () => {
    await controle.salvarAgora();
    avisar({ texto: t.guardado });
    void navegar('/');
  };

  const bloqueado =
    trabalhoAtivo !== undefined || iniciando !== undefined || acoes.aprovar.isPending;

  return (
    <div className={estilos.passoBiblia}>
      <PainelDaBiblia
        embutida
        historiaId={historiaId}
        {...(rascunho.ia.planejamento ? { modeloSugerido: rascunho.ia.planejamento } : {})}
        aoGarantirHistoria={controle.garantirSalvo}
        titulo={serie ? t.tituloSerie : t.titulo}
        dica={serie ? t.dicaSerie : t.dica}
        textoVazio={serie ? t.vazioTextoSerie : t.vazioTexto}
        rotuloGerar={serie ? t.gerarSerie : t.gerar}
      />

      {erro ? <Faixa tom="erro" titulo={erro} /> : null}

      <div className={estilos.rodape}>
        <Botao onClick={() => controle.irPara(controle.anterior ?? 'resumo')}>
          {textos.novoConto.voltar}
        </Botao>
        <Botao
          variante="discreto"
          disabled={iniciando !== undefined}
          onClick={() => void guardar()}
        >
          {t.guardar}
        </Botao>
        {serie ? (
          <Botao
            variante={biblia ? 'principal' : 'normal'}
            disabled={bloqueado}
            ocupado={iniciando === 'escrever'}
            onClick={() => void concluirSerie()}
          >
            {iniciando === 'escrever'
              ? t.aprovandoSerie
              : precisaAprovar
                ? t.aprovarSerie
                : t.abrirHistoria}
          </Botao>
        ) : (
          <>
            <Botao
              disabled={bloqueado}
              ocupado={iniciando === 'plano'}
              onClick={() => void comecar('plano', false)}
            >
              {iniciando === 'plano' ? textos.novoConto.resumo.iniciando : t.verOPlano}
            </Botao>
            <Botao
              variante={biblia ? 'principal' : 'normal'}
              disabled={bloqueado}
              ocupado={iniciando === 'escrever'}
              onClick={() => void comecar('escrever', precisaAprovar)}
            >
              {iniciando === 'escrever'
                ? precisaAprovar
                  ? t.aprovando
                  : textos.novoConto.resumo.iniciando
                : precisaAprovar
                  ? t.aprovarEEscrever
                  : t.escrever}
            </Botao>
          </>
        )}
      </div>
    </div>
  );
}
