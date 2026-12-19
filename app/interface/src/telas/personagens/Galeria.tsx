import {
  PAPEIS,
  iniciaisDoPersonagem,
  idadeDoPersonagem,
  nomeDoPersonagem,
  papelDoPersonagem,
  type PersonagemDaGaleria,
} from '@gc/compartilhado';
import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { Opcoes } from '../../componentes/Opcoes.tsx';
import { TituloDeTela } from '../../componentes/TituloDeTela.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import { usePersonagens } from '../../dados/personagens.ts';
import { textos } from '../../textos/pt-BR.ts';
import { NovoPersonagem } from './NovoPersonagem.tsx';
import estilos from './Personagens.module.css';
import { Selo } from './Selo.tsx';

const t = textos.personagens;

/** Uma frase curta da ficha para quando o personagem ainda não tem resumo. */
function frasePara(personagem: PersonagemDaGaleria): string {
  const resumo = personagem.resumo?.trim();
  if (resumo) return resumo;
  const ocupacao = personagem.campos.ocupacao?.valor?.trim();
  if (ocupacao) return ocupacao;
  return personagem.campos.estetica?.valor?.trim() ?? '';
}

function Ficha({ personagem }: { personagem: PersonagemDaGaleria }) {
  const nome = nomeDoPersonagem(personagem) || t.semNome;
  const papel = papelDoPersonagem(personagem);
  const idade = idadeDoPersonagem(personagem);
  const meta = [papel, idade ? t.anos(idade) : ''].filter(Boolean).join(', ');
  const frase = frasePara(personagem);
  const [primeira] = personagem.historias;

  return (
    <li className={estilos.ficha}>
      <Selo iniciais={iniciaisDoPersonagem(personagem)} cor={primeira?.cor} />
      <div className={estilos.corpo}>
        <h2 className={estilos.nome}>
          <Link className={estilos.ligacaoDoNome} to={`/personagens/${personagem.id}`}>
            {nome}
          </Link>
        </h2>
        {meta ? <p className={estilos.meta}>{meta}</p> : null}
        {frase ? <p className={estilos.resumo}>{frase}</p> : null}
        {personagem.historias.length > 0 ? (
          <p className={estilos.apareceEm}>
            {`${t.apareceEm}: ${personagem.historias.map((historia) => historia.titulo).join(', ')}`}
          </p>
        ) : null}
        {personagem.inspiradoEmMim ? <p className={estilos.inspirado}>{t.inspirado}</p> : null}
      </div>
    </li>
  );
}

/** A galeria: as fichas como cartões de catálogo de biblioteca (05_interface.md, seção 7.1). */
export function Galeria() {
  const { data, isError, isPending } = usePersonagens();
  const [parametros, setParametros] = useSearchParams();
  const [papel, setPapel] = useState<string>(t.todos);

  const todos = data ?? [];
  const lista = papel === t.todos ? todos : todos.filter((p) => papelDoPersonagem(p) === papel);
  const criando = parametros.get('novo') === '1';

  const abrirNovo = () => setParametros({ novo: '1' }, { replace: true });
  const fecharNovo = () => setParametros({}, { replace: true });

  const botaoNovo = (
    <Botao
      variante="principal"
      icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
      onClick={abrirNovo}
    >
      {t.novo}
    </Botao>
  );

  return (
    <div className={estilos.galeria}>
      <header className={estilos.topo}>
        <TituloDeTela>{t.titulo}</TituloDeTela>
        {todos.length > 0 ? botaoNovo : null}
      </header>

      {isError ? <Faixa tom="erro" titulo={t.erroAoCarregar} /> : null}
      {isPending ? <p aria-busy="true">{t.carregando}</p> : null}
      {data && todos.length === 0 ? <Vazio acao={botaoNovo}>{t.vazio}</Vazio> : null}

      {todos.length > 0 ? (
        <>
          <div className={estilos.filtros}>
            <Opcoes
              rotulo={t.filtroDePapel}
              opcoes={[t.todos, ...PAPEIS]}
              valores={[papel]}
              permiteOutra={false}
              aoMudar={([escolhido]) => setPapel(escolhido ?? t.todos)}
            />
            <span className={estilos.contagem}>{t.contagem(lista.length)}</span>
          </div>
          {lista.length === 0 ? (
            <div className={estilos.nadaNoFiltro}>
              <p>{t.nadaNoFiltro(papel)}</p>
              <Botao onClick={() => setPapel(t.todos)}>{t.mostrarTodos}</Botao>
            </div>
          ) : (
            <ul className={estilos.fichas}>
              {lista.map((personagem) => (
                <Ficha key={personagem.id} personagem={personagem} />
              ))}
            </ul>
          )}
        </>
      ) : null}

      {criando ? <NovoPersonagem aoFechar={fecharNovo} /> : null}
    </div>
  );
}
