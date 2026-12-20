import {
  ATALHOS_DE_CAPITULOS,
  MAX_CAPITULOS_DA_SERIE,
  MIN_CAPITULOS_DA_SERIE,
  MODELOS,
  NumeroDeCapitulosSugerido,
  TAMANHOS,
  descreverPalavras,
  estimarEscrita,
  janelaDeCincoHoras,
  modeloPorId,
  type Tamanho,
  type TamanhoPadrao,
} from '@gc/compartilhado';
import { Lightbulb, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { BotaoIcone } from '../../componentes/BotaoIcone.tsx';
import { Dica } from '../../componentes/Dica.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { SeletorDeIA } from '../../componentes/SeletorDeIA.tsx';
import { useConfig, useEstadoDasIAs } from '../../dados/consultas.ts';
import { useTarefaRapida } from '../../dados/tarefas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import { iaDeEscrita } from './PassoTamanho.tsx';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.formato;
const tTamanho = textos.novoConto.tamanho;
const TAMANHOS_PADRAO = Object.keys(TAMANHOS) as TamanhoPadrao[];
const PALAVRAS_INICIAIS_DO_PERSONALIZADO = 4000;

function rotuloDoTamanho(tamanho: Tamanho): string {
  return tamanho.tipo === 'personalizado' ? tTamanho.personalizado : TAMANHOS[tamanho.tipo].rotulo;
}

/**
 * Passo Formato da Nova série: número de capítulos (com atalhos e "A IA sugere"), tamanho padrão,
 * tamanho diferente por capítulo e IA de escrita (01_produto.md, seção 5.1).
 */
export function PassoFormato({
  controle,
  nomeDaIAleve,
}: {
  controle: ControleDoRascunho;
  nomeDaIAleve: string;
}) {
  const { rascunho, mudar, garantirSalvo } = controle;
  const config = useConfig();
  const estadoDasIAs = useEstadoDasIAs();
  const idDoGrupo = useId();
  const sugestao = useTarefaRapida(NumeroDeCapitulosSugerido);

  const [sugestaoAtual, setSugestaoAtual] = useState<NumeroDeCapitulosSugerido | null>(null);
  const [capituloSelecionado, setCapituloSelecionado] = useState(
    Math.min(
      Math.max(1, Math.ceil(rascunho.capitulosPlanejados / 2)),
      rascunho.capitulosPlanejados,
    ),
  );
  const [tipoDaExcecao, setTipoDaExcecao] = useState<Tamanho['tipo']>('gigante');
  const [palavrasDaExcecao, setPalavrasDaExcecao] = useState(PALAVRAS_INICIAIS_DO_PERSONALIZADO);

  const ia = iaDeEscrita(rascunho, config.data?.ia.porGrupo.escrita);
  const modelo = modeloPorId(ia);
  const disponiveis = estadoDasIAs.data?.modelosDisponiveis ?? MODELOS.map((m) => m.id);
  const estimativa = estimarEscrita(rascunho.tamanho);

  const janela = janelaDeCincoHoras(ia);
  const cota = estadoDasIAs.data?.cotas.find((c) => c.provedor === modelo?.provedor);
  const usado = cota?.janelas.find((j) => j.nome === janela)?.usado;
  const naoCabe = usado !== undefined && usado + estimativa.cotaPorCento / 100 > 1;

  const personalizado = rascunho.tamanho.tipo === 'personalizado';
  const palavrasDoPersonalizado =
    rascunho.tamanho.tipo === 'personalizado' ? (rascunho.tamanho.palavras ?? '') : '';

  const definirCapitulos = (quantidade: number) => {
    const validado = Math.max(
      MIN_CAPITULOS_DA_SERIE,
      Math.min(MAX_CAPITULOS_DA_SERIE, Math.round(quantidade)),
    );
    const excecoesFiltradas = Object.fromEntries(
      Object.entries(rascunho.tamanhoPorCapitulo).filter(([numero]) => Number(numero) <= validado),
    );
    mudar({ capitulosPlanejados: validado, tamanhoPorCapitulo: excecoesFiltradas }, true);
    if (capituloSelecionado > validado) setCapituloSelecionado(validado);
  };

  const pedirSugestao = async () => {
    let id: string;
    try {
      id = await garantirSalvo();
    } catch {
      return;
    }
    const resultado = await sugestao.executar({
      tarefa: 'sugerir_numero_de_capitulos',
      historiaId: id,
    });
    if (resultado) setSugestaoAtual(resultado);
  };

  const adicionarExcecao = () => {
    const tamanho: Tamanho =
      tipoDaExcecao === 'personalizado'
        ? { tipo: 'personalizado', palavras: Math.max(500, palavrasDaExcecao) }
        : { tipo: tipoDaExcecao };
    mudar(
      {
        tamanhoPorCapitulo: {
          ...rascunho.tamanhoPorCapitulo,
          [String(capituloSelecionado)]: tamanho,
        },
      },
      true,
    );
  };

  const removerExcecao = (numero: string) => {
    const proximo = { ...rascunho.tamanhoPorCapitulo };
    delete proximo[numero];
    mudar({ tamanhoPorCapitulo: proximo }, true);
  };

  const excecoesOrdenadas = Object.entries(rascunho.tamanhoPorCapitulo).sort(
    ([a], [b]) => Number(a) - Number(b),
  );

  const pensando = sugestao.estado === 'pensando';
  const capituloSeguro = Math.min(capituloSelecionado, rascunho.capitulosPlanejados);

  return (
    <div className={estilos.passo}>
      <section className={estilos.bloco} aria-labelledby={`${idDoGrupo}-capitulos`}>
        <h2 id={`${idDoGrupo}-capitulos`} className={estilos.subtitulo}>
          {t.quantosCapitulos}
        </h2>
        <div className={estilos.atalhosDeCapitulos} role="group" aria-label={t.quantosCapitulos}>
          {ATALHOS_DE_CAPITULOS.map((numero) => (
            <Botao
              key={numero}
              variante={rascunho.capitulosPlanejados === numero ? 'principal' : 'normal'}
              aria-pressed={rascunho.capitulosPlanejados === numero}
              onClick={() => definirCapitulos(numero)}
            >
              {t.atalho(numero)}
            </Botao>
          ))}
        </div>

        <div className={estilos.linhaDoTitulo}>
          <label className={estilos.campoNumeroInline}>
            <span className={estilos.rotuloInline}>{t.personalizadoCapitulos}</span>
            <input
              type="number"
              min={MIN_CAPITULOS_DA_SERIE}
              max={MAX_CAPITULOS_DA_SERIE}
              className={estilos.numero}
              aria-label={t.personalizadoRotulo}
              value={rascunho.capitulosPlanejados}
              onChange={(evento) => {
                const valor = Number(evento.target.value);
                if (
                  Number.isInteger(valor) &&
                  valor >= MIN_CAPITULOS_DA_SERIE &&
                  valor <= MAX_CAPITULOS_DA_SERIE
                ) {
                  definirCapitulos(valor);
                }
              }}
            />
          </label>
          <Dica texto={textos.campo.usaIa(nomeDaIAleve)}>
            <Botao
              icone={<Lightbulb size={16} strokeWidth={1.5} aria-hidden="true" />}
              ocupado={pensando}
              disabled={pensando}
              onClick={() => void pedirSugestao()}
            >
              {pensando ? textos.campo.pensando : t.iaSugere}
            </Botao>
          </Dica>
        </div>

        {sugestao.erro ? (
          <p className={estilos.erro} role="alert">
            {sugestao.erro}
          </p>
        ) : null}

        {sugestaoAtual ? (
          <div className={estilos.sugestoes} role="status">
            <strong>{`${t.sugestaoTitulo}: ${t.sugestaoNumero(sugestaoAtual.capitulos)}`}</strong>
            <p className={estilos.dica}>{sugestaoAtual.motivo}</p>
            <div className={estilos.linha}>
              <Botao
                onClick={() => {
                  definirCapitulos(sugestaoAtual.capitulos);
                  setSugestaoAtual(null);
                  sugestao.limpar();
                }}
              >
                {t.usarNumero}
              </Botao>
              <Botao
                variante="discreto"
                onClick={() => {
                  setSugestaoAtual(null);
                  sugestao.limpar();
                }}
              >
                {t.fecharSugestao}
              </Botao>
            </div>
          </div>
        ) : null}
      </section>

      <fieldset className={estilos.tamanhos}>
        <legend className={estilos.subtitulo}>{t.tamanhoPadrao}</legend>
        {TAMANHOS_PADRAO.map((tipo) => (
          <label key={tipo} className={estilos.tamanho}>
            <input
              type="radio"
              name={idDoGrupo}
              checked={rascunho.tamanho.tipo === tipo}
              onChange={() => mudar({ tamanho: { tipo } }, true)}
            />
            <span className={estilos.tamanhoNome}>{TAMANHOS[tipo].rotulo}</span>
            <span>{descreverPalavras({ tipo })}</span>
            <span className={estilos.dica}>{tTamanho.minutos(TAMANHOS[tipo].minutos)}</span>
          </label>
        ))}
        <label className={estilos.tamanho}>
          <input
            type="radio"
            name={idDoGrupo}
            checked={personalizado}
            onChange={() =>
              mudar(
                {
                  tamanho: { tipo: 'personalizado', palavras: PALAVRAS_INICIAIS_DO_PERSONALIZADO },
                },
                true,
              )
            }
          />
          <span className={estilos.tamanhoNome}>{tTamanho.personalizado}</span>
          <span className={estilos.palavras}>
            <input
              type="number"
              min={500}
              step={100}
              className={estilos.numero}
              aria-label={tTamanho.palavrasRotulo}
              disabled={!personalizado}
              value={palavrasDoPersonalizado}
              onChange={(evento) => {
                const palavras = Number(evento.target.value);
                if (Number.isInteger(palavras) && palavras > 0) {
                  mudar({ tamanho: { tipo: 'personalizado', palavras } }, true);
                }
              }}
            />{' '}
            {tTamanho.palavras}
          </span>
          <span className={estilos.dica}>{tTamanho.minutos(estimativa.minutos)}</span>
        </label>
      </fieldset>

      <section className={estilos.bloco} aria-labelledby={`${idDoGrupo}-excecoes`}>
        <h2 id={`${idDoGrupo}-excecoes`} className={estilos.subtitulo}>
          {t.excecoesTitulo}
        </h2>
        <p className={estilos.dica}>{t.excecoesDica}</p>

        <div className={estilos.excecaoForm}>
          <div className={estilos.campoNumeroInline}>
            <label htmlFor={`${idDoGrupo}-excecao-cap`} className={estilos.rotuloInline}>
              {t.escolherCapitulo}
            </label>
            <select
              id={`${idDoGrupo}-excecao-cap`}
              className={estilos.seletorSimples}
              value={capituloSeguro}
              onChange={(evento) => setCapituloSelecionado(Number(evento.target.value))}
            >
              {Array.from({ length: rascunho.capitulosPlanejados }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {`${t.escolherCapitulo} ${n}`}
                </option>
              ))}
            </select>
          </div>
          <div className={estilos.campoNumeroInline}>
            <label htmlFor={`${idDoGrupo}-excecao-tam`} className={estilos.rotuloInline}>
              {t.escolherTamanho}
            </label>
            <select
              id={`${idDoGrupo}-excecao-tam`}
              className={estilos.seletorSimples}
              value={tipoDaExcecao}
              onChange={(evento) => setTipoDaExcecao(evento.target.value as Tamanho['tipo'])}
            >
              {TAMANHOS_PADRAO.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {TAMANHOS[tipo].rotulo}
                </option>
              ))}
              <option value="personalizado">{tTamanho.personalizado}</option>
            </select>
          </div>
          {tipoDaExcecao === 'personalizado' ? (
            <label className={estilos.campoNumeroInline}>
              <span className={estilos.rotuloInline}>{tTamanho.palavras}</span>
              <input
                type="number"
                min={500}
                step={100}
                className={estilos.numero}
                aria-label={tTamanho.palavrasRotulo}
                value={palavrasDaExcecao}
                onChange={(evento) => {
                  const valor = Number(evento.target.value);
                  if (Number.isInteger(valor) && valor > 0) setPalavrasDaExcecao(valor);
                }}
              />
            </label>
          ) : null}
          <Botao onClick={adicionarExcecao}>{t.definirTamanho}</Botao>
        </div>

        {excecoesOrdenadas.length === 0 ? (
          <p className={estilos.dica}>{t.nenhumaExcecao}</p>
        ) : (
          <ul className={estilos.listaDeExcecoes}>
            {excecoesOrdenadas.map(([numero, tamanho]) => (
              <li key={numero} className={estilos.membro}>
                <span>
                  {t.itemExcecao(
                    Number(numero),
                    rotuloDoTamanho(tamanho),
                    descreverPalavras(tamanho),
                  )}
                </span>
                <BotaoIcone
                  rotulo={t.removerExcecao(Number(numero))}
                  icone={<Trash2 size={18} strokeWidth={1.5} aria-hidden="true" />}
                  onClick={() => removerExcecao(numero)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={estilos.quemEscreve} aria-labelledby={`${idDoGrupo}-ia`}>
        <h2 id={`${idDoGrupo}-ia`} className={estilos.subtitulo}>
          {t.quemEscreve}
        </h2>
        <SeletorDeIA
          rotulo={t.quemEscreve}
          valor={ia}
          disponiveis={disponiveis}
          aoMudar={(id) => mudar({ ia: { ...rascunho.ia, escrita: id } }, true)}
        />
        <p className={estilos.estimativa} data-testid="estimativa">
          {modelo?.provedor === 'falso'
            ? t.semCota
            : `${t.estimativaPorCapitulo(estimativa.cotaPorCento, modelo?.nome ?? ia)}${
                usado === undefined ? '' : ` ${t.voceEsta(Math.round(usado * 100))}`
              }`}
        </p>
        {naoCabe ? <Faixa titulo={t.naoCabe}>{t.naoCabeDetalhe}</Faixa> : null}
      </section>

      <div className={estilos.rodape}>
        <Botao onClick={() => controle.irPara(controle.anterior ?? 'premissa')}>
          {textos.novoConto.voltar}
        </Botao>
        <Botao variante="principal" onClick={() => controle.irPara(controle.proximo ?? 'resumo')}>
          {textos.novoConto.passos[controle.proximo ?? 'resumo']}
        </Botao>
      </div>
    </div>
  );
}
