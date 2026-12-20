import { useState } from 'react';
import type { Acontecimento, CapituloPlanejado } from '@gc/compartilhado';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto, CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Mapa.module.css';

const t = textos.mapa.dividirDialogo;

/**
 * Diálogo para dividir um capítulo em dois: escolhe o corte das cenas e, para cada acontecimento
 * vinculado, em qual parte ele deve ficar (evitando perder ou deslocar eventos da história).
 */
export function DialogoDividir({
  capitulo,
  acontecimentos,
  ocupado,
  aoConfirmar,
  aoFechar,
}: {
  capitulo: CapituloPlanejado;
  acontecimentos: readonly Acontecimento[];
  ocupado: boolean;
  aoConfirmar: (dados: {
    corteCenas: number;
    tituloParte2: string;
    objetivoParte2: string;
    acontecimentosParte2: string[];
  }) => void;
  aoFechar: () => void;
}) {
  const totalCenas = capitulo.cenasPrincipais.length;
  const corteInicial = totalCenas >= 2 ? Math.ceil(totalCenas / 2) : totalCenas;
  const [corteCenas, setCorteCenas] = useState(corteInicial);
  const [tituloParte2, setTituloParte2] = useState(
    `${capitulo.tituloProvisorio || `Capítulo ${capitulo.numero}`} (parte 2)`.slice(0, 160),
  );
  const [objetivoParte2, setObjetivoParte2] = useState(capitulo.objetivo);

  const porId = new Map(acontecimentos.map((ac) => [ac.id, ac]));
  const vinculados = capitulo.acontecimentos
    .map((id) => porId.get(id))
    .filter((ac): ac is Acontecimento => ac !== undefined);

  const [naParte2, setNaParte2] = useState<Record<string, boolean>>(() => {
    const inicial: Record<string, boolean> = {};
    const meio = vinculados.length >= 2 ? Math.ceil(vinculados.length / 2) : vinculados.length;
    vinculados.forEach((ac, idx) => {
      inicial[ac.id] = idx >= meio;
    });
    return inicial;
  });

  const confirmar = () => {
    aoConfirmar({
      corteCenas,
      tituloParte2: tituloParte2.trim(),
      objetivoParte2: objetivoParte2.trim(),
      acontecimentosParte2: vinculados.filter((ac) => naParte2[ac.id]).map((ac) => ac.id),
    });
  };

  return (
    <Dialogo titulo={t.titulo(capitulo.numero)} aoFechar={aoFechar}>
      <div className={estilos.dialogoCorpo}>
        <p className={estilos.legenda}>{t.explica}</p>

        {totalCenas >= 2 ? (
          <label className={estilos.campoLabel}>
            <span>{t.corteLabel}</span>
            <select
              className={estilos.selectSimples}
              value={corteCenas}
              onChange={(evento) => setCorteCenas(Number(evento.target.value))}
            >
              {Array.from({ length: totalCenas - 1 }, (_, i) => i + 1).map((corte) => (
                <option key={corte} value={corte}>
                  {t.corteOpcao(corte, totalCenas - corte)}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <CampoDeTexto
          rotulo={t.tituloParte2}
          value={tituloParte2}
          maxLength={160}
          onChange={(evento) => setTituloParte2(evento.target.value)}
        />
        <AreaDeTexto
          rotulo={t.objetivoParte2}
          value={objetivoParte2}
          rows={2}
          onChange={(evento) => setObjetivoParte2(evento.target.value)}
        />

        {vinculados.length > 0 ? (
          <fieldset className={estilos.fieldsetAcon}>
            <legend className={estilos.rotuloPequeno}>{t.acontecimentosLabel}</legend>
            <ul className={estilos.listaDividirAcon}>
              {vinculados.map((ac) => (
                <li key={ac.id} className={estilos.linhaDividirAcon}>
                  <span>{ac.descricao}</span>
                  <div className={estilos.radiosDividir}>
                    <label className={estilos.radioLabel}>
                      <input
                        type="radio"
                        name={`dividir-${ac.id}`}
                        checked={!naParte2[ac.id]}
                        onChange={() => setNaParte2((antes) => ({ ...antes, [ac.id]: false }))}
                      />
                      <span>{t.parte1(capitulo.numero)}</span>
                    </label>
                    <label className={estilos.radioLabel}>
                      <input
                        type="radio"
                        name={`dividir-${ac.id}`}
                        checked={Boolean(naParte2[ac.id])}
                        onChange={() => setNaParte2((antes) => ({ ...antes, [ac.id]: true }))}
                      />
                      <span>{t.parte2(capitulo.numero)}</span>
                    </label>
                  </div>
                </li>
              ))}
            </ul>
          </fieldset>
        ) : null}

        <div className={estilos.botoesLinha}>
          <Botao variante="principal" disabled={ocupado} onClick={confirmar}>
            {t.confirmar}
          </Botao>
          <Botao variante="discreto" onClick={aoFechar}>
            {t.cancelar}
          </Botao>
        </div>
      </div>
    </Dialogo>
  );
}
