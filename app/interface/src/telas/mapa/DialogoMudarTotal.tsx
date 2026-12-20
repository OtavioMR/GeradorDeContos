import {
  MAX_CAPITULOS_DA_SERIE,
  descreverNumeros,
  planoDaMudancaDeTotal,
  type CapituloPlanejado,
} from '@gc/compartilhado';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto, CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { SeletorDeIA } from '../../componentes/SeletorDeIA.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Mapa.module.css';

const t = textos.mapa.totalDialogo;

/** Muda o número de capítulos, mostrando antes o que vai mudar (05_interface.md, 7.4). */
export function DialogoMudarTotal({
  capitulos,
  capitulosComTexto,
  modelo,
  disponiveis,
  aoMudarModelo,
  ocupado,
  aoConfirmar,
  aoFechar,
}: {
  capitulos: readonly CapituloPlanejado[];
  capitulosComTexto: readonly number[];
  modelo: string;
  disponiveis: readonly string[];
  aoMudarModelo: (modelo: string) => void;
  ocupado: boolean;
  aoConfirmar: (dados: { total: number; instrucao: string }) => void;
  aoFechar: () => void;
}) {
  const atual = capitulos.length;
  const [valor, setValor] = useState(String(atual));
  const [instrucao, setInstrucao] = useState('');

  const total = Number(valor);
  const plano = planoDaMudancaDeTotal(capitulos, total, capitulosComTexto);
  const valido =
    Number.isInteger(total) && total >= plano.minimo && total <= MAX_CAPITULOS_DA_SERIE;
  const muda = valido && total !== atual;
  const usaIA = plano.replanejados.length + plano.novos.length > 0;

  const linhas: [string, number[]][] = [
    [t.ficam, plano.mantidos],
    [t.replanejados, plano.replanejados],
    [t.novos, plano.novos],
    [t.saem, plano.removidos],
  ];

  return (
    <Dialogo titulo={t.titulo} aoFechar={aoFechar}>
      <div className={estilos.dialogoCorpo}>
        <p className={estilos.legenda}>{t.explica}</p>
        <CampoDeTexto
          rotulo={t.campo}
          inputMode="numeric"
          min={plano.minimo}
          max={MAX_CAPITULOS_DA_SERIE}
          value={valor}
          onChange={(evento) => setValor(evento.target.value)}
        />
        <div role="status" aria-live="polite">
          {!valido ? (
            <p>{t.limite(plano.minimo, MAX_CAPITULOS_DA_SERIE)}</p>
          ) : muda ? (
            <ul>
              {linhas
                .filter(([, numeros]) => numeros.length > 0)
                .map(([rotulo, numeros]) => (
                  <li key={rotulo}>{t.linha(rotulo, descreverNumeros(numeros))}</li>
                ))}
            </ul>
          ) : (
            <p className={estilos.legenda}>{t.mesmoNumero(atual)}</p>
          )}
        </div>
        {muda && usaIA ? (
          <>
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
              disponiveis={[...disponiveis]}
              aoMudar={aoMudarModelo}
            />
          </>
        ) : null}
        <div className={estilos.botoesLinha}>
          <Botao
            variante="principal"
            disabled={!muda || ocupado}
            onClick={() => aoConfirmar({ total, instrucao: instrucao.trim() })}
          >
            {muda && !usaIA ? t.confirmarCorte : t.confirmar}
          </Botao>
          <Botao variante="discreto" onClick={aoFechar}>
            {t.cancelar}
          </Botao>
        </div>
      </div>
    </Dialogo>
  );
}
