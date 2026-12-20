import type {
  EstadoDaHistoria,
  EstadoDePersonagemCalculado,
  FatoEscondidoCalculado,
} from '@gc/compartilhado';
import { Check, HelpCircle, Minus, X } from 'lucide-react';
import { useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Continuidade.module.css';

const t = textos.continuidade.quemSabe;
const tf = textos.continuidade.fatosManuais;

function normalizar(texto: string): string {
  return texto.trim().toLocaleLowerCase('pt-BR');
}

function listarNomesParaTabela(estado: EstadoDaHistoria): string[] {
  const vistos = new Map<string, string>();
  const registrar = (nome: string) => {
    const limpo = nome.trim();
    if (!limpo) return;
    const chave = normalizar(limpo);
    if (!vistos.has(chave)) vistos.set(chave, limpo);
  };

  for (const p of estado.personagens) registrar(p.nome);
  for (const f of estado.escondido) {
    for (const q of f.quemSabe) registrar(q);
    for (const q of f.quemSuspeita) registrar(q);
    for (const c of f.quemAcreditaErrado) registrar(c.quem);
  }
  return [...vistos.values()];
}

type SituacaoNoFato =
  | { tipo: 'sabe' }
  | { tipo: 'suspeita' }
  | { tipo: 'acreditaErrado'; acredita: string }
  | { tipo: 'naoSabe' };

function situacaoDoPersonagem(fato: FatoEscondidoCalculado, nome: string): SituacaoNoFato {
  const alvo = normalizar(nome);
  if (fato.quemSabe.some((q) => normalizar(q) === alvo)) return { tipo: 'sabe' };
  if (fato.quemSuspeita.some((q) => normalizar(q) === alvo)) return { tipo: 'suspeita' };
  const errada = fato.quemAcreditaErrado.find((c) => normalizar(c.quem) === alvo);
  if (errada) return { tipo: 'acreditaErrado', acredita: errada.acredita };
  return { tipo: 'naoSabe' };
}

const LIMITE_SABERES = 5;

function CartaoPersonagem({ personagem: p }: { personagem: EstadoDePersonagemCalculado }) {
  const [expandido, setExpandido] = useState(false);
  const saberesVisiveis =
    expandido || p.sabeAgora.length <= LIMITE_SABERES
      ? p.sabeAgora
      : p.sabeAgora.slice(-LIMITE_SABERES);

  return (
    <article className={estilos.cartaoPersonagem}>
      <header className={estilos.cabecalhoPersonagem}>
        <h3>{p.nome}</h3>
        <span className={estilos.selo}>{tf.capituloOrigem(p.ultimoCapitulo)}</span>
      </header>
      <p className={estilos.linhaInfo}>
        <strong>{`${t.estadoEmocional}: `}</strong>
        {p.estadoEmocional}
      </p>
      {p.ultimaMudanca ? (
        <p className={estilos.linhaInfo}>
          <strong>{`${t.ultimaMudanca}: `}</strong>
          {p.ultimaMudanca}
        </p>
      ) : null}
      {p.sabeAgora.length > 0 ? (
        <div className={estilos.itemCorpo}>
          <strong className={estilos.rotulo}>{t.sabeAgora}</strong>
          <ul className={estilos.listaSabePersonagem}>
            {saberesVisiveis.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {p.sabeAgora.length > LIMITE_SABERES ? (
            <div>
              <Botao variante="discreto" onClick={() => setExpandido((atual) => !atual)}>
                {expandido ? t.ocultarSaberes : t.verTodosSaberes(p.sabeAgora.length)}
              </Botao>
            </div>
          ) : null}
        </div>
      ) : null}
      {p.esconde.length > 0 ? (
        <p className={estilos.legenda}>
          <strong>{`${t.esconde}: `}</strong>
          {p.esconde.join('; ')}
        </p>
      ) : null}
    </article>
  );
}

/** Aba Quem sabe o quê do Painel da história (05_interface.md, 7.5). */
export function PainelQuemSabe({ estado }: { estado: EstadoDaHistoria }) {
  const personagensTabela = listarNomesParaTabela(estado);

  if (estado.escondido.length === 0 && estado.personagens.length === 0) {
    return (
      <div className={estilos.vazio}>
        <h2>{t.vazioTitulo}</h2>
        <p className={estilos.legenda}>{t.vazioTexto}</p>
      </div>
    );
  }

  return (
    <div className={estilos.secaoPainel}>
      {estado.escondido.length === 0 ? (
        <div className={estilos.vazio}>
          <h2>{t.vazioTitulo}</h2>
          <p className={estilos.legenda}>{t.vazioTexto}</p>
        </div>
      ) : (
        <>
          <div className={estilos.legendaConhecimento} aria-label={t.legendaRotulo}>
            <span className={`${estilos.celulaTag} ${estilos.celulaSabe}`}>
              <Check size={14} strokeWidth={2} aria-hidden="true" />
              {t.estados.sabe}
            </span>
            <span className={`${estilos.celulaTag} ${estilos.celulaSuspeita}`}>
              <HelpCircle size={14} strokeWidth={2} aria-hidden="true" />
              {t.estados.suspeita}
            </span>
            <span className={`${estilos.celulaTag} ${estilos.celulaErrado}`}>
              <X size={14} strokeWidth={2} aria-hidden="true" />
              {t.estados.acreditaErrado}
            </span>
            <span className={`${estilos.celulaTag} ${estilos.celulaNaoSabe}`}>
              <Minus size={14} strokeWidth={2} aria-hidden="true" />
              {t.estados.naoSabe}
            </span>
          </div>

          <div className={estilos.tabelaEnvoltorio}>
            <table className={estilos.tabelaConhecimento} aria-label={t.tabelaRotulo}>
              <thead>
                <tr>
                  <th scope="col" className={estilos.colunaFato}>
                    {t.colunaFato}
                  </th>
                  {personagensTabela.map((nome) => (
                    <th key={nome} scope="col">
                      {nome}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {estado.escondido.map((fato) => (
                  <tr key={normalizar(fato.fato)}>
                    <th scope="row" className={estilos.colunaFato}>
                      <span className={estilos.textoFatoMatriz}>{fato.fato}</span>
                      <span className={estilos.legenda}>
                        {tf.capituloOrigem(fato.ultimoCapitulo)}
                      </span>
                    </th>
                    {personagensTabela.map((nome) => {
                      const situacao = situacaoDoPersonagem(fato, nome);
                      return (
                        <td key={nome}>
                          {situacao.tipo === 'sabe' ? (
                            <span className={`${estilos.celulaTag} ${estilos.celulaSabe}`}>
                              <Check size={14} strokeWidth={2} aria-hidden="true" />
                              {t.estados.sabe}
                            </span>
                          ) : situacao.tipo === 'suspeita' ? (
                            <span className={`${estilos.celulaTag} ${estilos.celulaSuspeita}`}>
                              <HelpCircle size={14} strokeWidth={2} aria-hidden="true" />
                              {t.estados.suspeita}
                            </span>
                          ) : situacao.tipo === 'acreditaErrado' ? (
                            <div className={estilos.celulaErradoBloco}>
                              <span className={`${estilos.celulaTag} ${estilos.celulaErrado}`}>
                                <X size={14} strokeWidth={2} aria-hidden="true" />
                                {t.estados.acreditaErrado}
                              </span>
                              <span className={estilos.crencaTexto}>
                                {t.acreditaEm(situacao.acredita)}
                              </span>
                            </div>
                          ) : (
                            <span className={`${estilos.celulaTag} ${estilos.celulaNaoSabe}`}>
                              <Minus size={14} strokeWidth={2} aria-hidden="true" />
                              {t.estados.naoSabe}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {estado.personagens.length > 0 ? (
        <section className={estilos.blocoSecao}>
          <h2 className={estilos.subtituloSecao}>{t.personagensTitulo}</h2>
          <div className={estilos.gradePersonagens}>
            {estado.personagens.map((p) => (
              <CartaoPersonagem key={normalizar(p.nome)} personagem={p} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
