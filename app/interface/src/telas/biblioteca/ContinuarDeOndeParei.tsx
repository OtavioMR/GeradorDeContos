import type { Historia } from '@gc/compartilhado';
import { useNavigate } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { useCapitulo } from '../../dados/capitulos.ts';
import { textos } from '../../textos/pt-BR.ts';
import { formatarDia, formatarHora } from '../../utilidades/formatar.ts';
import { tituloDe } from '../historia/situacao.ts';
import { fraseEm } from './frase.ts';
import estilos from './Biblioteca.module.css';

const t = textos.biblioteca;

export function ContinuarDeOndeParei({ historia }: { historia: Historia }) {
  const leitura = historia.ultimaLeitura;
  const numero = leitura?.capitulo ?? 1;
  const capitulo = useCapitulo(historia.id, numero);
  const navegar = useNavigate();
  const texto = capitulo.data?.texto ?? '';
  if (!leitura || !texto.trim()) return null;

  const { posicao, em } = leitura;
  const trecho = t.trechos[posicao < 0.25 ? 0 : posicao < 0.75 ? 1 : posicao < 0.95 ? 2 : 3] ?? '';
  const quando = em ? `${formatarDia(em)} às ${formatarHora(em)}` : '';

  return (
    <section className={estilos.continuar} aria-labelledby="continuar-titulo">
      <h2 id="continuar-titulo">{t.continuarDeOndeParei}</h2>
      <p className={estilos.nome}>{`${tituloDe(historia)}, ${t.capitulo(numero)}`}</p>
      <blockquote>{`“…${fraseEm(texto, posicao)}”`}</blockquote>
      <div className={estilos.rodape}>
        <span className={estilos.situacao}>{quando ? t.lidoAte(trecho, quando) : ''}</span>
        <Botao grande onClick={() => void navegar(`/historia/${historia.id}/capitulo/${numero}`)}>
          {t.continuarLendoBotao}
        </Botao>
      </div>
    </section>
  );
}
