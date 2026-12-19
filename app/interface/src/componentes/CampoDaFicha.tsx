import {
  SEPARADOR_DE_VALORES,
  valoresDe,
  type CampoDaFicha as CampoDoCatalogo,
  type Escolha,
  type OpcaoSugerida,
} from '@gc/compartilhado';
import { useId, useState } from 'react';
import { textos } from '../textos/pt-BR.ts';
import { Botao } from './Botao.tsx';
import { AreaDeTexto, CampoDeTexto } from './CampoDeTexto.tsx';
import type { DecisaoDeCampo } from './CampoDaHistoria.tsx';
import estilos from './CampoDaFicha.module.css';
import { Dica } from './Dica.tsx';
import { Escala } from './Escala.tsx';
import { MarcaDeOrigem } from './MarcaDeOrigem.tsx';
import { Opcoes } from './Opcoes.tsx';
import { Sugestoes } from './Sugestoes.tsx';

/**
 * A moldura de um campo da ficha do personagem, desenhada a partir do catálogo (`ficha.ts`):
 * rótulo, dica, marca de origem, o controle certo para o tipo e as ações **Sugerir** e
 * **Decide por mim**. Campo vazio não tem marca. Diferente do planejamento, aqui não há
 * "Tanto faz" nem "Em aberto". Sem `sugerir` e `decidir` (personagem "inspirado em mim"), os botões
 * de IA não existem.
 */
export function CampoDaFicha({
  campo,
  escolha,
  nomeDaIA,
  aoMudar,
  aoSair,
  sugerir,
  decidir,
}: {
  campo: CampoDoCatalogo;
  escolha: Escolha | undefined;
  /** O nome da IA das tarefas leves, para a dica dos botões ("Usa Claude Haiku"). */
  nomeDaIA: string;
  /** `null` esvazia o campo. `naHora`: grava já (cliques); sem ele, espera parar de digitar. */
  aoMudar: (nova: Escolha | null, naHora: boolean) => void;
  /** O foco saiu do campo de texto: grava o que ficou pendente. */
  aoSair?: () => void;
  sugerir?: (evitar: string[]) => Promise<OpcaoSugerida[] | undefined>;
  decidir?: () => Promise<DecisaoDeCampo | undefined>;
}) {
  const idDoTitulo = useId();
  const [fazendo, setFazendo] = useState<'sugerir' | 'decidir' | 'outras' | null>(null);
  const [erro, setErro] = useState<string | undefined>(undefined);
  const [sugestoes, setSugestoes] = useState<OpcaoSugerida[] | null>(null);
  const [jaSugeridas, setJaSugeridas] = useState<string[]>([]);

  const valor = escolha?.valor ?? '';
  const temValor = valor.trim() !== '';
  const marca = !temValor ? undefined : escolha?.origem === 'ia' ? 'ia_decidiu' : 'eu';

  const definir = (novo: string, naHora: boolean) =>
    aoMudar(novo.trim() === '' ? null : { valor: novo, origem: 'eu' }, naHora);

  const escolherOpcoes = (valores: string[]) => definir(valores.join(SEPARADOR_DE_VALORES), true);

  const pedirSugestoes = async (outras: boolean) => {
    if (!sugerir) return;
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
    if (!decidir) return;
    setFazendo('decidir');
    setErro(undefined);
    setSugestoes(null);
    const decisao = await decidir().catch((falha: unknown) => {
      setErro(falha instanceof Error ? falha.message : textos.erros.ia.generico);
      return undefined;
    });
    setFazendo(null);
    if (decisao) {
      aoMudar(
        {
          valor: decisao.valor,
          origem: 'ia',
          ...(decisao.justificativa ? { justificativa: decisao.justificativa } : {}),
        },
        true,
      );
    }
  };

  const ocupado = fazendo !== null;
  const dicaDaIA = textos.campo.usaIa(nomeDaIA);
  const comIa = sugerir !== undefined && decidir !== undefined;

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
        {marca === 'ia_decidiu' ? (
          <MarcaDeOrigem
            marca="ia_decidiu"
            rotuloDoBotao={textos.personagens.ficha.marcarRevisado(campo.rotulo)}
            aoClicar={() => aoMudar({ valor, origem: 'eu' }, true)}
          />
        ) : marca === 'eu' ? (
          <MarcaDeOrigem marca="eu" />
        ) : null}
      </header>
      <p className={estilos.dica}>{campo.dica}</p>

      {campo.tipo === 'opcoes' || campo.tipo === 'multipla' ? (
        <Opcoes
          rotulo={campo.rotulo}
          opcoes={campo.opcoes ?? []}
          valores={valoresDe(valor)}
          multipla={campo.tipo === 'multipla'}
          aoMudar={escolherOpcoes}
        />
      ) : campo.tipo === 'escala' && campo.extremos ? (
        <Escala
          rotulo={campo.rotulo}
          opcoes={campo.opcoes ?? []}
          extremos={campo.extremos}
          valor={temValor ? valor : undefined}
          aoMudar={(novo) => definir(novo, true)}
        />
      ) : campo.curto ? (
        <CampoDeTexto
          rotulo={campo.rotulo}
          rotuloInvisivel
          value={valor}
          onChange={(evento) => definir(evento.target.value, false)}
          onBlur={aoSair}
        />
      ) : (
        <AreaDeTexto
          rotulo={campo.rotulo}
          rotuloInvisivel
          value={valor}
          onChange={(evento) => definir(evento.target.value, false)}
          onBlur={aoSair}
        />
      )}

      {campo.aviso ? <p className={estilos.aviso}>{campo.aviso}</p> : null}
      {marca === 'ia_decidiu' && escolha?.justificativa ? (
        <p className={estilos.motivo}>{textos.campo.motivo(escolha.justificativa)}</p>
      ) : null}

      {comIa ? (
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
          {ocupado && fazendo !== 'outras' ? (
            <span className={estilos.pensando} role="status">
              {textos.campo.pensando}
            </span>
          ) : null}
        </div>
      ) : null}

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
            definir(item.titulo, true);
            setSugestoes(null);
          }}
          aoPedirOutras={() => void pedirSugestoes(true)}
          aoFechar={() => setSugestoes(null)}
        />
      ) : null}
    </section>
  );
}
