import {
  SEPARADOR_DE_VALORES,
  marcaDaEscolha,
  opcoesValidas,
  valoresDe,
  type Campo,
  type Escolha,
  type OpcaoSugerida,
} from '@gc/compartilhado';
import { useId, useState } from 'react';
import { textos } from '../textos/pt-BR.ts';
import { Botao } from './Botao.tsx';
import { AreaDeTexto } from './CampoDeTexto.tsx';
import { Dica } from './Dica.tsx';
import { Escala } from './Escala.tsx';
import estilos from './CampoDaHistoria.module.css';
import { MarcaDeOrigem } from './MarcaDeOrigem.tsx';
import { Opcoes } from './Opcoes.tsx';
import { Sugestoes } from './Sugestoes.tsx';

export interface DecisaoDeCampo {
  valor: string;
  justificativa: string;
}

/**
 * A moldura de uma pergunta do planejamento, desenhada a partir do catálogo de campos: rótulo,
 * dica, marca de origem e as ações **Sugerir**, **Decide por mim** e **Tanto faz**
 * (05_interface.md, seções 5 e 6.3). Quem usa diz o que fazer com cada ação.
 */
export function CampoDaHistoria({
  campo,
  escolha,
  nomeDaIA,
  aoMudar,
  sugerir,
  decidir,
}: {
  campo: Campo;
  escolha: Escolha;
  /** O nome da IA das tarefas leves, para a dica dos botões ("Usa Claude Haiku"). */
  nomeDaIA: string;
  aoMudar: (nova: Escolha) => void;
  /** Pede 3 sugestões. `evitar`: as que já apareceram. Devolve `undefined` se deu erro. */
  sugerir: (evitar: string[]) => Promise<OpcaoSugerida[] | undefined>;
  decidir: () => Promise<DecisaoDeCampo | undefined>;
}) {
  const idDoTitulo = useId();
  const [fazendo, setFazendo] = useState<'sugerir' | 'decidir' | 'outras' | null>(null);
  const [erro, setErro] = useState<string | undefined>(undefined);
  const [sugestoes, setSugestoes] = useState<OpcaoSugerida[] | null>(null);
  const [jaSugeridas, setJaSugeridas] = useState<string[]>([]);

  const marca = marcaDaEscolha(escolha);
  const valoresEscolhidos = marca === 'tanto_faz' ? [] : valoresDe(escolha.valor);

  const usar = (valor: string, origem: 'eu' | 'ia', justificativa?: string) =>
    aoMudar({
      valor,
      origem,
      ...(justificativa ? { justificativa } : {}),
    });

  const escolherOpcoes = (valores: string[]) => {
    if (valores.length === 0) aoMudar({ origem: 'ia' });
    else usar(valores.join(SEPARADOR_DE_VALORES), 'eu');
  };

  const pedirSugestoes = async (outras: boolean) => {
    setFazendo(outras ? 'outras' : 'sugerir');
    setErro(undefined);
    const evitar = outras ? jaSugeridas : [];
    const resposta = await sugerir(evitar).catch((falha: unknown) => {
      setErro(falha instanceof Error ? falha.message : textos.erros.ia.generico);
      return undefined;
    });
    setFazendo(null);
    if (!resposta) return;
    setSugestoes(resposta);
    setJaSugeridas([...evitar, ...resposta.map((opcao) => opcao.valor)]);
  };

  const decidirAgora = async () => {
    setFazendo('decidir');
    setErro(undefined);
    setSugestoes(null);
    const decisao = await decidir().catch((falha: unknown) => {
      setErro(falha instanceof Error ? falha.message : textos.erros.ia.generico);
      return undefined;
    });
    setFazendo(null);
    if (decisao) usar(decisao.valor, 'ia', decisao.justificativa);
  };

  const ocupado = fazendo !== null;
  const dicaDaIA = textos.campo.usaIa(nomeDaIA);

  return (
    <section
      id={`campo-${campo.id}`}
      className={estilos.campo}
      aria-labelledby={idDoTitulo}
      aria-busy={ocupado || undefined}
    >
      <header className={estilos.cabecalho}>
        <h3 id={idDoTitulo} className={estilos.titulo}>
          {campo.rotulo}
        </h3>
        <MarcaDeOrigem
          marca={marca}
          {...(marca === 'ia_decide'
            ? {}
            : {
                aoClicar: () => aoMudar({ origem: 'ia' }),
                rotuloDoBotao: textos.marcas.deixarComAIa(campo.rotulo),
              })}
        />
      </header>
      <p className={estilos.dica}>{campo.dica}</p>

      {campo.tipo === 'opcoes' || campo.tipo === 'multipla' ? (
        <Opcoes
          rotulo={campo.rotulo}
          opcoes={opcoesValidas(campo)}
          valores={valoresEscolhidos}
          multipla={campo.tipo === 'multipla'}
          aoMudar={escolherOpcoes}
        />
      ) : campo.tipo === 'escala' && campo.extremos ? (
        <Escala
          rotulo={campo.rotulo}
          opcoes={campo.opcoes ?? []}
          extremos={campo.extremos}
          valor={marca === 'tanto_faz' ? undefined : escolha.valor}
          aoMudar={(novo) => usar(novo, 'eu')}
        />
      ) : (
        <AreaDeTexto
          rotulo={campo.rotulo}
          rotuloInvisivel
          value={marca === 'tanto_faz' ? '' : (escolha.valor ?? '')}
          onChange={(evento) =>
            evento.target.value === '' ? aoMudar({ origem: 'ia' }) : usar(evento.target.value, 'eu')
          }
        />
      )}

      {marca === 'ia_decidiu' && escolha.justificativa ? (
        <p className={estilos.motivo}>{textos.campo.motivo(escolha.justificativa)}</p>
      ) : null}
      {marca === 'tanto_faz' ? (
        <p className={estilos.motivo}>{textos.campo.tantoFazExplicacao}</p>
      ) : null}
      {marca === 'aberto' ? (
        <p className={estilos.motivo}>{textos.campo.abertoExplicacao}</p>
      ) : null}

      <div className={estilos.acoes}>
        <Dica texto={dicaDaIA}>
          <Botao
            variante="discreto"
            disabled={ocupado}
            onClick={() => void pedirSugestoes(false)}
            aria-expanded={sugestoes !== null}
          >
            {textos.campo.sugerir}
            <span className="soParaLeitorDeTela">{textos.geral.doisPontos(campo.rotulo)}</span>
          </Botao>
        </Dica>
        <Dica texto={dicaDaIA}>
          <Botao variante="discreto" disabled={ocupado} onClick={() => void decidirAgora()}>
            {textos.campo.decidePorMim}
            <span className="soParaLeitorDeTela">{textos.geral.doisPontos(campo.rotulo)}</span>
          </Botao>
        </Dica>
        <Botao
          variante="discreto"
          disabled={ocupado}
          onClick={() => {
            setSugestoes(null);
            aoMudar({ origem: 'ia', livre: true });
          }}
        >
          {textos.campo.tantoFaz}
          <span className="soParaLeitorDeTela">{textos.geral.doisPontos(campo.rotulo)}</span>
        </Botao>
        {campo.permiteEmAberto && marca !== 'aberto' ? (
          <Botao
            variante="discreto"
            disabled={ocupado}
            onClick={() => {
              setSugestoes(null);
              aoMudar({ origem: 'aberto' });
            }}
          >
            {textos.campo.deixarEmAberto}
            <span className="soParaLeitorDeTela">{textos.geral.doisPontos(campo.rotulo)}</span>
          </Botao>
        ) : null}
        {ocupado && fazendo !== 'outras' ? (
          <span className={estilos.pensando} role="status">
            {textos.campo.pensando}
          </span>
        ) : null}
      </div>

      {erro ? (
        <p className={estilos.erro} role="alert">
          {erro}
        </p>
      ) : null}

      {sugestoes ? (
        <Sugestoes
          itens={sugestoes.map((opcao) => ({
            id: opcao.valor,
            titulo: opcao.valor,
            detalhe: opcao.motivo,
          }))}
          ocupado={fazendo === 'outras'}
          aoUsar={(item) => {
            usar(item.titulo, 'eu');
            setSugestoes(null);
          }}
          aoPedirOutras={() => void pedirSugestoes(true)}
          aoFechar={() => setSugestoes(null)}
        />
      ) : null}
    </section>
  );
}
