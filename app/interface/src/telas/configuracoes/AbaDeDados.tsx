import { useState } from 'react';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { useAcoesDaHistoria, useAcoesDeDados, useDados } from '../../dados/historias.ts';
import { textos } from '../../textos/pt-BR.ts';
import { formatarDia, formatarHora } from '../../utilidades/formatar.ts';
import estilos from './AbaDeDados.module.css';

const t = textos.dados;
const quando = (iso: string) => `${formatarDia(iso)} às ${formatarHora(iso)}`;

export function AbaDeDados() {
  const { data, isError } = useDados();
  const acoes = useAcoesDeDados();
  const { restaurar } = useAcoesDaHistoria();
  const avisar = useAvisos();
  const [confirmando, setConfirmando] = useState(false);

  if (isError) return <Faixa tom="erro" titulo={t.erro} />;
  if (!data) return null;

  return (
    <div>
      <section>
        <h2>{t.pasta}</h2>
        <p className={estilos.caminho}>{data.pasta}</p>
        <Botao onClick={() => acoes.abrirPasta.mutate()}>{t.abrirPasta}</Botao>
      </section>

      <section>
        <h2>{t.copias}</h2>
        <p className={estilos.legenda}>{t.copiasExplica}</p>
        {data.copias.length === 0 ? <p>{t.semCopias}</p> : null}
        <ul className={estilos.lista}>
          {data.copias.map((copia) => (
            <li key={copia.nome}>
              <span>{copia.nome}</span>
              <span className={estilos.legenda}>
                {`${quando(copia.criadaEm)}, ${Math.max(1, Math.round(copia.tamanho / 1024))} KB`}
              </span>
            </li>
          ))}
        </ul>
        <Botao
          ocupado={acoes.copiar.isPending}
          onClick={() =>
            acoes.copiar.mutate(undefined, { onSuccess: () => avisar({ texto: t.copiaFeita }) })
          }
        >
          {acoes.copiar.isPending ? t.fazendo : t.fazerAgora}
        </Botao>
      </section>

      <section>
        <h2>{t.lixeira}</h2>
        {data.lixeira.length === 0 ? <p>{t.lixeiraVazia}</p> : null}
        <ul className={estilos.lista}>
          {data.lixeira.map((item) => (
            <li key={item.id}>
              <span>{item.titulo || textos.biblioteca.semTitulo}</span>
              <span className={estilos.legenda}>
                {`${t.tipos[item.tipo]}, ${quando(item.excluidaEm)}`}
              </span>
              <Botao
                onClick={() =>
                  restaurar.mutate(item.id, { onSuccess: () => avisar({ texto: t.restaurada }) })
                }
              >
                {t.restaurar}
                <span className="soParaLeitorDeTela">
                  {textos.geral.doisPontos(item.titulo || textos.biblioteca.semTitulo)}
                </span>
              </Botao>
            </li>
          ))}
        </ul>
        {data.lixeira.length > 0 ? (
          <Botao variante="perigo" onClick={() => setConfirmando(true)}>
            {t.esvaziar}
          </Botao>
        ) : null}
      </section>

      {confirmando ? (
        <Dialogo titulo={t.esvaziar} aoFechar={() => setConfirmando(false)}>
          <p>{t.esvaziarPergunta(data.lixeira.length)}</p>
          <div className={estilos.botoes}>
            <Botao onClick={() => setConfirmando(false)}>{t.cancelar}</Botao>
            <Botao
              variante="perigo"
              onClick={() => {
                acoes.esvaziar.mutate();
                setConfirmando(false);
              }}
            >
              {t.esvaziar}
            </Botao>
          </div>
        </Dialogo>
      ) : null}
    </div>
  );
}
