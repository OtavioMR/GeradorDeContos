import {
  MODELOS,
  TAMANHOS,
  descreverPalavras,
  estimarEscrita,
  janelaDeCincoHoras,
  modeloPorId,
  type IdDoModelo,
  type Tamanho,
  type TamanhoPadrao,
} from '@gc/compartilhado';
import { useId } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { SeletorDeIA } from '../../componentes/SeletorDeIA.tsx';
import { useConfig, useEstadoDasIAs } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.tamanho;
const TAMANHOS_PADRAO = Object.keys(TAMANHOS) as TamanhoPadrao[];
const PALAVRAS_INICIAIS_DO_PERSONALIZADO = 4000;

/** A IA que vai escrever: a escolhida para esta história ou a padrão da escrita. */
export function iaDeEscrita(
  rascunho: ControleDoRascunho['rascunho'],
  padrao: IdDoModelo | undefined,
): IdDoModelo {
  return rascunho.ia.escrita ?? padrao ?? 'claude-sonnet';
}

/** Passo 4: tamanho do conto, quem escreve e quanto isso custa da cota. */
export function PassoTamanho({ controle }: { controle: ControleDoRascunho }) {
  const { rascunho, mudar } = controle;
  const config = useConfig();
  const estadoDasIAs = useEstadoDasIAs();
  const idDoGrupo = useId();

  const ia = iaDeEscrita(rascunho, config.data?.ia.porGrupo.escrita);
  const modelo = modeloPorId(ia);
  const disponiveis = estadoDasIAs.data?.modelosDisponiveis ?? MODELOS.map((m) => m.id);
  const estimativa = estimarEscrita(rascunho.tamanho);

  const janela = janelaDeCincoHoras(ia);
  const cota = estadoDasIAs.data?.cotas.find((c) => c.provedor === modelo?.provedor);
  const usado = cota?.janelas.find((j) => j.nome === janela)?.usado;
  const naoCabe = usado !== undefined && usado + estimativa.cotaPorCento / 100 > 1;

  const escolher = (tamanho: Tamanho) => mudar({ tamanho }, true);
  const personalizado = rascunho.tamanho.tipo === 'personalizado';
  const palavrasDoPersonalizado =
    rascunho.tamanho.tipo === 'personalizado' ? (rascunho.tamanho.palavras ?? '') : '';

  return (
    <div className={estilos.passo}>
      <fieldset className={estilos.tamanhos}>
        <legend className={estilos.subtitulo}>{t.grupo}</legend>
        {TAMANHOS_PADRAO.map((tipo) => (
          <label key={tipo} className={estilos.tamanho}>
            <input
              type="radio"
              name={idDoGrupo}
              checked={rascunho.tamanho.tipo === tipo}
              onChange={() => escolher({ tipo })}
            />
            <span className={estilos.tamanhoNome}>{TAMANHOS[tipo].rotulo}</span>
            <span>{descreverPalavras({ tipo })}</span>
            <span className={estilos.dica}>{t.minutos(TAMANHOS[tipo].minutos)}</span>
          </label>
        ))}
        <label className={estilos.tamanho}>
          <input
            type="radio"
            name={idDoGrupo}
            checked={personalizado}
            onChange={() =>
              escolher({ tipo: 'personalizado', palavras: PALAVRAS_INICIAIS_DO_PERSONALIZADO })
            }
          />
          <span className={estilos.tamanhoNome}>{t.personalizado}</span>
          <span className={estilos.palavras}>
            <input
              type="number"
              min={500}
              step={100}
              className={estilos.numero}
              aria-label={t.palavrasRotulo}
              disabled={!personalizado}
              value={palavrasDoPersonalizado}
              onChange={(evento) => {
                const palavras = Number(evento.target.value);
                if (Number.isInteger(palavras) && palavras > 0) {
                  escolher({ tipo: 'personalizado', palavras });
                }
              }}
            />{' '}
            {t.palavras}
          </span>
          <span className={estilos.dica}>{t.minutos(estimativa.minutos)}</span>
        </label>
      </fieldset>

      <section className={estilos.quemEscreve} aria-labelledby={`${idDoGrupo}-ia`}>
        <h2 id={`${idDoGrupo}-ia`} className={estilos.subtitulo}>
          {t.quemEscreve}
        </h2>
        <SeletorDeIA
          rotulo={t.quemEscreve}
          valor={ia}
          disponiveis={disponiveis}
          aoMudar={(id) => mudar({ ia: { ...rascunho.ia, escrita: id } }, true)}
        />
        <p className={estilos.estimativa} data-testid="estimativa">
          {modelo?.provedor === 'falso'
            ? t.semCota
            : `${t.estimativa(estimativa.cotaPorCento, modelo?.nome ?? ia)}${
                usado === undefined ? '' : ` ${t.voceEsta(Math.round(usado * 100))}`
              }`}
        </p>
        {naoCabe ? <Faixa titulo={t.naoCabe}>{t.naoCabeDetalhe}</Faixa> : null}
      </section>

      <div className={estilos.rodape}>
        <Botao onClick={() => controle.irPara(controle.anterior ?? 'premissa')}>
          {textos.novoConto.voltar}
        </Botao>
        <Botao variante="principal" onClick={() => mudar({ passo: 'resumo' }, true)}>
          {t.continuar}
        </Botao>
      </div>
    </div>
  );
}
