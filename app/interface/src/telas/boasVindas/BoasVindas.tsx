import type { DiagnosticoDoProvedor } from '@gc/compartilhado';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { Marca } from '../../componentes/Marca.tsx';
import {
  useBoasVindas,
  useConcluirBoasVindas,
  useEstadoDasIAs,
  useTestarIAs,
} from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import { AjustesDeAparencia } from '../configuracoes/AjustesDeAparencia.tsx';
import { CartaoDoPrograma } from '../configuracoes/AbaDeIAs.tsx';
import estilos from './BoasVindas.module.css';

const t = textos.boasVindas;
const numero = (n: number) => n.toLocaleString('pt-BR');

/** Para cada IA com problema, o que fazer (05_interface.md, seção 9.4). */
function problemasDasIAs(programas: DiagnosticoDoProvedor[]): string[] {
  const reais = programas.filter((programa) => programa.provedor !== 'falso');
  const achou = reais.filter((programa) => programa.encontrado);
  const avisos: string[] = [];
  if (achou.length === 0) return [t.ias.nenhuma];
  for (const programa of reais) {
    if (!programa.encontrado) {
      avisos.push(programa.provedor === 'claude' ? t.ias.semClaude : t.ias.semAgy);
    } else if (programa.login === 'sem_login') {
      avisos.push(t.ias.semLogin(programa.provedor === 'claude' ? 'O Claude' : 'O Antigravity'));
    }
  }
  return avisos;
}

function PassoDasIAs({ pasta }: { pasta: string }) {
  const { data: estado } = useEstadoDasIAs();
  const testar = useTestarIAs();
  const programas = (estado?.programas ?? []).filter((programa) => programa.provedor !== 'falso');
  const avisos = estado ? problemasDasIAs(estado.programas) : [];

  return (
    <>
      <p>{t.ias.explicacao}</p>
      <div className={estilos.cartoes}>
        {programas.map((programa) => (
          <CartaoDoPrograma key={programa.provedor} programa={programa} />
        ))}
      </div>
      {avisos.map((aviso) => (
        <p key={aviso} className={estilos.ajuda}>
          {aviso}
        </p>
      ))}
      <div className={estilos.acoes}>
        <Botao ocupado={testar.isPending} title={t.ias.testarDica} onClick={() => testar.mutate()}>
          {testar.isPending ? t.ias.testando : t.ias.testar}
        </Botao>
      </div>
      <p className={estilos.pasta}>
        <span className={estilos.rotulo}>{t.ias.pasta}</span>
        <code>{pasta}</code>
      </p>
    </>
  );
}

/** Primeira execução: quatro passos curtos e depois a Biblioteca (05_interface.md, seção 6.1). */
export function BoasVindas() {
  const navegar = useNavigate();
  const { data: situacao } = useBoasVindas();
  const concluir = useConcluirBoasVindas();
  const [passo, setPasso] = useState(0);
  const [usarGuia, setUsarGuia] = useState(true);
  // Enquanto o último passo grava, a tela não pode se achar "já concluída" e sair sozinha.
  const [terminando, setTerminando] = useState(false);
  const [terminou, setTerminou] = useState(false);

  if (!situacao) return <div className={estilos.tela} aria-busy="true" />;
  if (situacao.concluida && !terminando && !terminou) return <Navigate to="/" replace />;

  const terminar = () => {
    setTerminando(true);
    concluir.mutate(usarGuia && situacao.guia.inicialDisponivel, {
      onSuccess: () => setTerminou(true),
      onSettled: () => setTerminando(false),
    });
  };

  const guia = situacao.guia;
  const irParaOGuia = (usar: boolean) => {
    setUsarGuia(usar);
    setPasso(2);
  };

  return (
    <main className={estilos.tela} id="conteudo">
      <div className={estilos.cartao}>
        <div className={estilos.marca}>
          <Marca />
        </div>
        <h1 className={estilos.titulo} tabIndex={-1}>
          {terminou ? t.fim.titulo : t.titulo}
        </h1>

        {terminou ? (
          <>
            <p className={estilos.abertura}>{t.fim.texto}</p>
            <div className={`${estilos.acoes} ${estilos.centro}`}>
              <Botao variante="principal" onClick={() => void navegar('/nova/conto')}>
                {t.fim.comecar}
              </Botao>
              <Botao onClick={() => void navegar('/')}>{t.fim.irParaABiblioteca}</Botao>
            </div>
          </>
        ) : (
          <>
            <p className={estilos.abertura}>{t.abertura}</p>

            <ol className={estilos.passos} aria-label={t.passos}>
              {t.passo.map((nome, indice) => (
                <li
                  key={nome}
                  className={estilos.passoDaLista}
                  aria-current={indice === passo ? 'step' : undefined}
                  data-estado={indice < passo ? 'feito' : indice === passo ? 'atual' : 'a-fazer'}
                >
                  {indice < passo ? (
                    <button
                      type="button"
                      className={estilos.passoBotao}
                      onClick={() => setPasso(indice)}
                    >
                      {t.passoNumerado(indice, nome)}
                    </button>
                  ) : (
                    <span>{t.passoNumerado(indice, nome)}</span>
                  )}
                </li>
              ))}
            </ol>

            <section className={estilos.corpo} aria-labelledby="titulo-do-passo">
              <h2 id="titulo-do-passo" className={estilos.subtitulo}>
                {passo === 0
                  ? t.ias.titulo
                  : passo === 1
                    ? t.gosto.titulo
                    : passo === 2
                      ? t.aparencia.titulo
                      : t.privacidade.titulo}
              </h2>

              {passo === 0 ? <PassoDasIAs pasta={situacao.pastaDeDados} /> : null}

              {passo === 1 ? (
                <>
                  <p>
                    {guia.existe
                      ? t.gosto.jaExiste(numero(guia.caracteres))
                      : guia.inicialDisponivel
                        ? t.gosto.encontrado(numero(guia.inicialCaracteres))
                        : t.gosto.naoEncontrado}
                  </p>
                  <p className={estilos.ajuda}>{t.gosto.explicacao}</p>
                </>
              ) : null}

              {passo === 2 ? (
                <>
                  <p className={estilos.ajuda}>{t.aparencia.explicacao}</p>
                  <AjustesDeAparencia completo={false} />
                </>
              ) : null}

              {passo === 3 ? (
                <>
                  {t.privacidade.frases.map((frase) => (
                    <p key={frase}>{frase}</p>
                  ))}
                  {concluir.isError ? <Faixa tom="erro" titulo={t.erroAoConcluir} /> : null}
                </>
              ) : null}
            </section>

            <div className={estilos.rodape}>
              {passo > 0 ? (
                <Botao variante="discreto" onClick={() => setPasso(passo - 1)}>
                  {t.voltar}
                </Botao>
              ) : (
                <span />
              )}
              <div className={estilos.acoes}>
                {passo === 1 ? (
                  guia.existe || !guia.inicialDisponivel ? (
                    <Botao variante="principal" onClick={() => irParaOGuia(true)}>
                      {t.continuar}
                    </Botao>
                  ) : (
                    <>
                      <Botao onClick={() => irParaOGuia(false)}>{t.gosto.semGuia}</Botao>
                      <Botao variante="principal" onClick={() => irParaOGuia(true)}>
                        {t.gosto.usar}
                      </Botao>
                    </>
                  )
                ) : passo < 3 ? (
                  <Botao variante="principal" onClick={() => setPasso(passo + 1)}>
                    {t.continuar}
                  </Botao>
                ) : (
                  <Botao variante="principal" ocupado={terminando} onClick={terminar}>
                    {terminando ? t.privacidade.concluindo : t.privacidade.entendi}
                  </Botao>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
