import { Lock } from 'lucide-react';
import type { Acontecimento, CapituloPlanejado } from '@gc/compartilhado';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Mapa.module.css';

const t = textos.mapa;

/**
 * Linha do tempo horizontal da série: nós clicáveis por capítulo, losango dourado nos capítulos
 * que têm grandes acontecimentos, e lista rápida dos acontecimentos alocados ou ainda soltos.
 */
export function LinhaDoTempo({
  capitulos,
  acontecimentos,
  aoIrParaCapitulo,
  aoAlocarAcontecimento,
}: {
  capitulos: readonly CapituloPlanejado[];
  acontecimentos: readonly Acontecimento[];
  aoIrParaCapitulo: (numero: number) => void;
  aoAlocarAcontecimento: (acontecimentoId: string, numeroDoCapitulo: number) => void;
}) {
  const porId = new Map(acontecimentos.map((ac) => [ac.id, ac]));
  const alocados = new Set<string>();
  const marcacoes: { numero: number; acontecimento: Acontecimento }[] = [];

  for (const cap of capitulos) {
    for (const id of cap.acontecimentos) {
      const ac = porId.get(id);
      if (!ac) continue;
      alocados.add(id);
      marcacoes.push({ numero: cap.numero, acontecimento: ac });
    }
  }
  const soltos = acontecimentos.filter((ac) => !alocados.has(ac.id));

  return (
    <section className={estilos.linhaDoTempo} aria-labelledby="titulo-linha-do-tempo">
      <div className={estilos.linhaDoTempoTopo}>
        <h2 id="titulo-linha-do-tempo" className={estilos.subtituloSecao}>
          {t.linhaDoTempo}
        </h2>
        <p className={estilos.legenda}>{t.linhaDoTempoDica}</p>
      </div>

      <div className={estilos.trilhoRolavel}>
        <ol className={estilos.trilho} aria-label={t.linhaDoTempo}>
          {capitulos.map((cap) => {
            const qtdAcon = cap.acontecimentos.filter((id) => porId.has(id)).length;
            const temAcon = qtdAcon > 0;
            return (
              <li key={cap.numero} className={estilos.noItem}>
                <button
                  type="button"
                  className={estilos.noBotao}
                  data-acontecimento={temAcon || undefined}
                  data-excecao={cap.tamanho !== undefined || undefined}
                  aria-label={`${t.irParaCapitulo(cap.numero, cap.tituloProvisorio)}${temAcon ? `, ${t.comAcontecimentos(qtdAcon)}` : ''}`}
                  onClick={() => aoIrParaCapitulo(cap.numero)}
                >
                  <span className={estilos.noMarca} aria-hidden="true" />
                  <span className={estilos.noNumero}>{cap.numero}</span>
                  {cap.travado ? (
                    <Lock
                      className={estilos.noCadeado}
                      size={11}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {marcacoes.length === 0 && soltos.length === 0 ? (
        <p className={estilos.legenda}>{t.semAcontecimentos}</p>
      ) : null}

      {marcacoes.length > 0 ? (
        <ul className={estilos.listaMarcacoes}>
          {marcacoes.map(({ numero, acontecimento }) => (
            <li key={`${numero}-${acontecimento.id}`}>
              <button
                type="button"
                className={estilos.marcacaoBotao}
                onClick={() => aoIrParaCapitulo(numero)}
              >
                <span className={estilos.losango} aria-hidden="true" />
                <span>{t.acontecimentoNoCapitulo(numero, acontecimento.descricao)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {soltos.length > 0 ? (
        <div className={estilos.soltos}>
          <p className={estilos.rotuloPequeno}>{t.acontecimentosSoltos}</p>
          <ul className={estilos.listaSoltos}>
            {soltos.map((ac) => (
              <li key={ac.id} className={estilos.soltoItem}>
                <span>{ac.descricao}</span>
                <select
                  className={estilos.selectSimples}
                  aria-label={t.colocarNoCapitulo(ac.descricao)}
                  defaultValue=""
                  onChange={(evento) => {
                    const num = Number(evento.target.value);
                    if (num >= 1) aoAlocarAcontecimento(ac.id, num);
                  }}
                >
                  <option value="">{t.escolherCapitulo}</option>
                  {capitulos.map((cap) => (
                    <option key={cap.numero} value={cap.numero}>
                      {t.opcaoCapitulo(cap.numero)}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
