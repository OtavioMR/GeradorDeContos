import {
  MODELOS,
  TAMANHOS,
  cenasDoTamanho,
  estimarEscrita,
  janelaDeCincoHoras,
  modeloPorId,
  tamanhoDoCapitulo,
  type CapituloPlanejado,
  type Historia,
  type IdDoModelo,
  type PlanoDeCenas,
  type Tamanho,
  type TamanhoPadrao,
} from '@gc/compartilhado';
import { Loader2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { AreaDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { SeletorDeIA } from '../../componentes/SeletorDeIA.tsx';
import { useAcoesDoCapitulo, useCapitulos } from '../../dados/capitulos.ts';
import { useConfig, useEstadoDasIAs } from '../../dados/consultas.ts';
import { useMapa } from '../../dados/mapa.ts';
import { textos } from '../../textos/pt-BR.ts';
import { jaRecusouOsAvisos, permissaoDeAvisos, recusarOsAvisos } from './avisos.ts';
import estilos from './Capitulo.module.css';

const t = textos.capitulo.antes;
const TAMANHOS_PADRAO = Object.keys(TAMANHOS) as TamanhoPadrao[];

function CenaDoPlano({
  plano,
  numero,
  salvar,
}: {
  plano: PlanoDeCenas;
  numero: number;
  salvar: (numero: number, objetivo: string) => void;
}) {
  const cena = plano.cenas.find((item) => item.numero === numero);
  if (!cena) return null;
  return (
    <li className={estilos.cena}>
      {/* A chave recria o campo quando o plano é refeito: o texto novo aparece */}
      <AreaDeTexto
        key={`${plano.geradoEm}-${numero}`}
        rotulo={t.objetivo(numero)}
        defaultValue={cena.objetivo}
        onChange={() => undefined}
        onBlur={(evento) => {
          const texto = evento.target.value.trim();
          if (texto !== '' && texto !== cena.objetivo) salvar(numero, texto);
        }}
        dica={t.localEMomento(cena.local, cena.momento)}
      />
    </li>
  );
}

/** Pergunta uma vez se quero o aviso do Windows quando o capítulo ficar pronto (05, seção 8.4). */
function PerguntaDeAvisos() {
  const [aberta, setAberta] = useState(
    () => permissaoDeAvisos() === 'default' && !jaRecusouOsAvisos(),
  );
  if (!aberta) return null;
  return (
    <div className={estilos.pergunta} role="group" aria-label={t.avisoPergunta}>
      <span>{t.avisoPergunta}</span>
      <Botao
        onClick={() => {
          void Notification.requestPermission().finally(() => setAberta(false));
        }}
      >
        {t.avisoAtivar}
      </Botao>
      <Botao
        variante="discreto"
        onClick={() => {
          recusarOsAvisos();
          setAberta(false);
        }}
      >
        {t.avisoAgoraNao}
      </Botao>
    </div>
  );
}

/**
 * Estado "antes de escrever" (05_interface.md, seção 6.5): o plano de cenas (que dá para ver e
 * ajustar), o pedido pontual, o tamanho, quem escreve e a estimativa.
 */
export function AntesDeEscrever({
  historia,
  numero,
  plano,
  planejando,
  falhaDoPlano,
  aoEscrever,
}: {
  historia: Historia;
  numero: number;
  plano: PlanoDeCenas | null;
  /** Um trabalho está fazendo o plano de cenas agora. */
  planejando: boolean;
  /** O plano não ficou pronto (a mensagem para a tela). */
  falhaDoPlano: string | undefined;
  /** Chamado depois que a escrita começou. */
  aoEscrever: () => void;
}) {
  const config = useConfig();
  const estadoDasIAs = useEstadoDasIAs();
  const acoes = useAcoesDoCapitulo(historia.id, numero);
  const mapaDados = useMapa(historia.tipo === 'serie' ? historia.id : undefined);
  const capitulosDados = useCapitulos(historia.tipo === 'serie' ? historia.id : undefined);
  const idDoGrupo = useId();
  const [pedido, setPedido] = useState('');
  const [tamanho, setTamanho] = useState<Tamanho>(() => tamanhoDoCapitulo(historia, numero));
  const [escolhida, setEscolhida] = useState<IdDoModelo | undefined>(undefined);
  const [erro, setErro] = useState<string | undefined>(undefined);

  const capituloDoMapa: CapituloPlanejado | undefined =
    historia.tipo === 'serie'
      ? mapaDados.data?.mapa?.capitulos.find((item) => item.numero === numero)
      : undefined;
  const anteriorPronto =
    numero <= 1 ||
    historia.tipo !== 'serie' ||
    !capitulosDados.data ||
    capitulosDados.data.some((item) => item.numero === numero - 1 && item.situacao === 'pronto');

  const ia =
    escolhida ?? historia.ia?.escrita ?? config.data?.ia.porGrupo.escrita ?? 'claude-sonnet';
  const modelo = modeloPorId(ia);
  const disponiveis = estadoDasIAs.data?.modelosDisponiveis ?? MODELOS.map((m) => m.id);
  const estimativa = estimarEscrita(tamanho);
  const janela = janelaDeCincoHoras(ia);
  const cota = estadoDasIAs.data?.cotas.find((c) => c.provedor === modelo?.provedor);
  const usado = cota?.janelas.find((j) => j.nome === janela)?.usado;
  const naoCabe =
    modelo?.provedor !== 'falso' &&
    usado !== undefined &&
    usado + estimativa.cotaPorCento / 100 > 1;
  const planoServe = plano !== null && plano.cenas.length === cenasDoTamanho(tamanho);
  const ocupado = acoes.escrever.isPending || acoes.planejar.isPending || planejando;

  const tamanhoDoSeletor = tamanho.tipo === 'personalizado' ? 'personalizado' : tamanho.tipo;

  const escrever = async () => {
    setErro(undefined);
    try {
      await acoes.escrever.mutateAsync({
        tamanho,
        modelo: ia,
        ...(pedido.trim() ? { pedido: pedido.trim() } : {}),
      });
      aoEscrever();
    } catch {
      setErro(t.erroAoEscrever);
    }
  };

  const planejar = async () => {
    setErro(undefined);
    try {
      await acoes.planejar.mutateAsync({ tamanho, modelo: ia });
    } catch {
      setErro(t.erroAoEscrever);
    }
  };

  return (
    <div className={estilos.antes}>
      {falhaDoPlano ? (
        <Faixa tom="erro" titulo={t.erroNoPlano}>
          {falhaDoPlano}
        </Faixa>
      ) : null}
      {erro ? <Faixa tom="erro" titulo={erro} /> : null}

      {!anteriorPronto ? (
        <Faixa tom="alerta" titulo={t.anteriorNaoEscrito(numero - 1)}>
          <Link to={`/historia/${historia.id}/capitulo/${numero - 1}`}>
            {t.irParaAnterior(numero - 1)}
          </Link>
        </Faixa>
      ) : null}

      {capituloDoMapa ? (
        <section className={estilos.resumoDoMapa} aria-label={t.doMapa}>
          <p className={estilos.resumoDoMapaTitulo}>
            {capituloDoMapa.tituloProvisorio
              ? `${t.doMapa}: ${capituloDoMapa.tituloProvisorio}`
              : t.doMapa}
          </p>
          <p className={estilos.resumoDoMapaTexto}>{capituloDoMapa.objetivo}</p>
          <p className={estilos.legenda}>
            {`${textos.mapa.campos.conflito}: ${capituloDoMapa.conflito} · ${textos.mapa.campos.tipoDeFinal}: ${textos.mapa.finais[capituloDoMapa.final.tipo]}`}
          </p>
        </section>
      ) : null}

      <section aria-labelledby={`${idDoGrupo}-plano`} className={estilos.secao}>
        <div className={estilos.cabecalhoDaSecao}>
          <h2 id={`${idDoGrupo}-plano`} className={estilos.subtitulo}>
            {t.planoTitulo}
          </h2>
          {plano || planejando ? (
            <Botao disabled={ocupado} onClick={() => void planejar()}>
              {t.refazerOPlano}
            </Botao>
          ) : null}
        </div>
        {planejando ? (
          <p className={estilos.planejando} role="status">
            <Loader2 size={18} className={estilos.giro} aria-hidden="true" />
            {t.planejando}
          </p>
        ) : plano ? (
          <>
            <ol className={estilos.cenas}>
              {plano.cenas.map((cena) => (
                <CenaDoPlano
                  key={cena.numero}
                  plano={plano}
                  numero={cena.numero}
                  salvar={(n, objetivo) =>
                    acoes.editarPlano.mutate({ cenas: [{ numero: n, objetivo }] })
                  }
                />
              ))}
            </ol>
            {planoServe ? null : <p className={estilos.dica}>{t.planoSeraRefeito}</p>}
          </>
        ) : (
          <div className={estilos.semPlano}>
            <p className={estilos.dica}>{t.semPlano}</p>
            <Botao disabled={ocupado} onClick={() => void planejar()}>
              {t.fazerOPlano}
            </Botao>
          </div>
        )}
      </section>

      <AreaDeTexto
        rotulo={t.pedido}
        dica={t.pedidoDica}
        value={pedido}
        onChange={(evento) => setPedido(evento.target.value)}
      />

      <div className={estilos.opcoes}>
        <div className={estilos.seletor}>
          <label htmlFor={`${idDoGrupo}-tamanho`} className={estilos.rotuloDoSeletor}>
            {t.tamanho}
          </label>
          <select
            id={`${idDoGrupo}-tamanho`}
            className={estilos.caixa}
            value={tamanhoDoSeletor}
            onChange={(evento) => {
              const valor = evento.target.value;
              if (valor !== 'personalizado') setTamanho({ tipo: valor as TamanhoPadrao });
            }}
          >
            {TAMANHOS_PADRAO.map((tipo) => (
              <option key={tipo} value={tipo}>
                {TAMANHOS[tipo].rotulo}
              </option>
            ))}
            {tamanho.tipo === 'personalizado' ? (
              <option value="personalizado">{t.personalizado(tamanho.palavras ?? 0)}</option>
            ) : null}
          </select>
        </div>
        <SeletorDeIA
          rotulo={t.quemEscreve}
          valor={ia}
          disponiveis={disponiveis}
          aoMudar={setEscolhida}
        />
      </div>

      <p className={estilos.estimativa} data-testid="estimativa">
        {modelo?.provedor === 'falso'
          ? t.estimativaSemCota(estimativa.minutos)
          : `${t.estimativa(estimativa.minutos, estimativa.cotaPorCento, modelo?.nome ?? ia)}${
              usado === undefined ? '' : ` ${t.voceEsta(Math.round(usado * 100))}`
            }`}
      </p>
      {naoCabe ? <Faixa titulo={t.naoCabe}>{t.naoCabeDetalhe}</Faixa> : null}

      <PerguntaDeAvisos />

      <div className={estilos.rodape}>
        <Botao variante="principal" ocupado={ocupado} onClick={() => void escrever()}>
          {ocupado ? t.escrevendo : plano && planoServe ? t.aprovarEEscrever : t.escrever}
        </Botao>
      </div>
    </div>
  );
}
