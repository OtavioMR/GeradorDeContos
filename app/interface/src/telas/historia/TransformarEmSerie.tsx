import {
  MAX_CAPITULOS_DA_SERIE,
  MIN_CAPITULOS_DA_SERIE,
  TAMANHOS,
  type Historia,
} from '@gc/compartilhado';
import { useState } from 'react';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto, CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { SeletorDeIA } from '../../componentes/SeletorDeIA.tsx';
import {
  useAcaoDeTrabalho,
  useConfig,
  useEstadoDasIAs,
  useTrabalhos,
} from '../../dados/consultas.ts';
import { useTransformarEmSerie } from '../../dados/mapa.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Historia.module.css';

const t = textos.historia.virarSerie;

const TAMANHOS_DA_SERIE = ['curto', 'normal', 'longo', 'gigante'] as const;
const CAPITULOS_SUGERIDOS = 6;

/** Um conto escrito vira série: ele passa a ser o capítulo 1 (01_produto.md, seção 9). */
export function TransformarEmSerie({ historia }: { historia: Historia }) {
  const avisar = useAvisos();
  const { data: config } = useConfig();
  const { data: estadoIA } = useEstadoDasIAs();
  const { data: trabalhos } = useTrabalhos();
  const acaoTrabalho = useAcaoDeTrabalho();
  const transformar = useTransformarEmSerie(historia.id);

  const [aberto, setAberto] = useState(false);
  const [capitulos, setCapitulos] = useState(String(CAPITULOS_SUGERIDOS));
  const [tamanho, setTamanho] = useState('');
  const [instrucao, setInstrucao] = useState('');
  const [modeloEscolhido, setModeloEscolhido] = useState<string | undefined>(undefined);

  const disponiveis = estadoIA?.modelosDisponiveis ?? ['claude-sonnet'];
  const modelo =
    modeloEscolhido ??
    (disponiveis.includes('falso') ? 'falso' : undefined) ??
    historia.ia?.planejamento ??
    config?.ia.porGrupo.planejamento ??
    disponiveis[0] ??
    'claude-sonnet';

  const ultimo = (trabalhos ?? [])
    .filter((tr) => tr.historiaId === historia.id && tr.receita === 'transformar_em_serie')
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))[0];
  const ativo =
    ultimo && ['na_fila', 'rodando', 'pausado', 'aguardando_decisao'].includes(ultimo.estado);

  const total = Number(capitulos);
  const valido =
    Number.isInteger(total) && total >= MIN_CAPITULOS_DA_SERIE && total <= MAX_CAPITULOS_DA_SERIE;

  const confirmar = () => {
    const escolhido = TAMANHOS_DA_SERIE.find((tipo) => tipo === tamanho);
    void transformar
      .mutateAsync({
        capitulos: total,
        modelo,
        ...(escolhido ? { tamanho: { tipo: escolhido } } : {}),
        ...(instrucao.trim() ? { instrucao: instrucao.trim() } : {}),
      })
      .then(
        () => setAberto(false),
        (erro: Error) => avisar({ texto: erro.message }),
      );
  };

  return (
    <section className={estilos.secao} aria-labelledby="virar-serie">
      <h2 id="virar-serie">{t.titulo}</h2>
      {ativo ? (
        <Faixa tom="alerta" titulo={t.andamento}>
          <Botao
            variante="normal"
            onClick={() =>
              void acaoTrabalho.mutateAsync({
                acao: 'cancelar',
                id: ultimo.id,
                guardarTexto: false,
              })
            }
          >
            {t.cancelarTrabalho}
          </Botao>
        </Faixa>
      ) : (
        <>
          {ultimo?.estado === 'falhou' && ultimo.erro ? (
            <Faixa tom="erro" titulo={ultimo.erro.mensagem} />
          ) : null}
          <p className={estilos.legenda}>{t.explica}</p>
          <Botao variante="normal" onClick={() => setAberto(true)}>
            {t.abrir}
          </Botao>
        </>
      )}

      {aberto ? (
        <Dialogo titulo={t.titulo} aoFechar={() => setAberto(false)}>
          <div className={estilos.dialogoCorpo}>
            <p className={estilos.legenda}>{t.detalhes}</p>
            <CampoDeTexto
              rotulo={t.capitulos}
              inputMode="numeric"
              min={MIN_CAPITULOS_DA_SERIE}
              max={MAX_CAPITULOS_DA_SERIE}
              value={capitulos}
              onChange={(evento) => setCapitulos(evento.target.value)}
            />
            <label className={estilos.campoSelecao}>
              <span>{t.tamanho}</span>
              <select value={tamanho} onChange={(evento) => setTamanho(evento.target.value)}>
                <option value="">{t.tamanhoDoConto}</option>
                {TAMANHOS_DA_SERIE.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {TAMANHOS[tipo].rotulo}
                  </option>
                ))}
              </select>
            </label>
            <AreaDeTexto
              rotulo={t.instrucao}
              placeholder={t.exemplo}
              value={instrucao}
              rows={3}
              maxLength={2000}
              onChange={(evento) => setInstrucao(evento.target.value)}
            />
            <SeletorDeIA
              rotulo={t.ia}
              valor={modelo}
              disponiveis={disponiveis}
              aoMudar={setModeloEscolhido}
            />
            <div className={estilos.botoes}>
              <Botao
                variante="principal"
                disabled={!valido || transformar.isPending}
                onClick={confirmar}
              >
                {t.confirmar}
              </Botao>
              <Botao variante="discreto" onClick={() => setAberto(false)}>
                {t.cancelar}
              </Botao>
            </div>
          </div>
        </Dialogo>
      ) : null}
    </section>
  );
}
