import { modeloPorId } from '@gc/compartilhado';
import { lazy, Suspense } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { Leitor } from '../../componentes/Leitor.tsx';
import { useAcoesDoCapitulo, useCapitulo, useVersao } from '../../dados/capitulos.ts';
import { textos } from '../../textos/pt-BR.ts';
import { formatarDia } from '../../utilidades/formatar.ts';
import estilos from './Capitulo.module.css';

const t = textos.versoes;
const CompararVersoes = lazy(() => import('./CompararVersoes.tsx'));

/** A lista de versões do capítulo (05_interface.md, seção 6.6): ler e usar uma delas. */
export function Versoes() {
  const { id = '', n } = useParams();
  const numero = Number(n);
  const [busca, setBusca] = useSearchParams();
  const navegar = useNavigate();
  const capitulo = useCapitulo(id, numero);
  const acoes = useAcoesDoCapitulo(id, numero);
  const aberta = Number(busca.get('v')) || undefined;
  const versao = useVersao(id, numero, aberta);
  const info = capitulo.data?.capitulo;
  const voltar = `/historia/${id}/capitulo/${numero}`;
  // `?de=1&para=3`: a comparação fica no endereço e sobrevive a recarregar.
  const de = Number(busca.get('de')) || undefined;
  const para = Number(busca.get('para')) || undefined;
  const comparando = de !== undefined && para !== undefined && !!info;
  const comparar = (esquerda: number, direita: number) =>
    setBusca({ de: String(esquerda), para: String(direita) }, { replace: true });
  const usar = (versao: number) =>
    acoes.usarVersao.mutate(versao, { onSuccess: () => void navegar(voltar) });

  return (
    <div className={comparando ? estilos.telaLarga : estilos.tela}>
      <p className={estilos.caminho}>
        <Link to={voltar}>{t.voltar}</Link>
      </p>
      <h1 tabIndex={-1}>{t.titulo}</h1>
      {capitulo.isError || acoes.usarVersao.isError ? <Faixa tom="erro" titulo={t.erro} /> : null}
      {comparando ? (
        <Suspense fallback={<p className={estilos.dica}>{t.comparacao.comparando}</p>}>
          <CompararVersoes
            historiaId={id}
            numero={numero}
            versoes={info.versoes}
            versaoAtual={info.versaoAtual}
            de={de}
            para={para}
            ocupado={acoes.usarVersao.isPending}
            aoEscolher={comparar}
            aoUsar={usar}
            aoFechar={() => setBusca({}, { replace: true })}
          />
        </Suspense>
      ) : null}
      <ul className={estilos.listaDeVersoes} hidden={comparando}>
        {[...(info?.versoes ?? [])].reverse().map((item) => {
          const atual = item.numero === info?.versaoAtual;
          const modelo = item.ia
            ? (modeloPorId(item.ia.modelo)?.nome ?? item.ia.modelo)
            : undefined;
          return (
            <li key={item.numero} className={estilos.versao}>
              <div>
                <strong>{t.versao(item.numero)}</strong>
                {atual ? ` (${t.atual})` : ''}
                <div className={estilos.legenda}>
                  {[
                    formatarDia(item.criadaEm),
                    t.motivos[item.motivo],
                    modelo,
                    t.palavras(item.palavras),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                {item.instrucao ? (
                  <div className={estilos.legenda}>{`“${item.instrucao}”`}</div>
                ) : null}
              </div>
              <span className={estilos.espaco} />
              <Botao onClick={() => setBusca({ v: String(item.numero) }, { replace: true })}>
                {t.ler}
              </Botao>
              {atual ? null : (
                <>
                  <Botao onClick={() => comparar(item.numero, info?.versaoAtual ?? item.numero)}>
                    {t.comparar}
                  </Botao>
                  <Botao ocupado={acoes.usarVersao.isPending} onClick={() => usar(item.numero)}>
                    {t.usar}
                  </Botao>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {versao.data && !comparando ? (
        <Leitor numero={numero} titulo={versao.data.titulo} texto={versao.data.texto} />
      ) : null}
    </div>
  );
}
