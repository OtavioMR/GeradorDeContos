import { useDados } from '../../dados/historias.ts';
import { textos } from '../../textos/pt-BR.ts';

const t = textos.sobre;

export function AbaSobre() {
  const { data } = useDados();
  return (
    <div>
      {data ? <p>{t.versao(data.versao)}</p> : null}
      <p>{t.privacidade}</p>
      <h2>{t.atalhos}</h2>
      <dl>
        {t.lista.map(([tecla, acao]) => (
          <div key={tecla}>
            <dt>
              <kbd>{tecla}</kbd>
            </dt>
            <dd>{acao}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
