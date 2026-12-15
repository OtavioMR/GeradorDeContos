import {
  MODELOS,
  modeloPorId,
  type Config,
  type DiagnosticoDoProvedor,
  type Esforco,
  type GrupoDeTarefa,
  type Provedor,
  type ResultadoDoTesteDeIA,
} from '@gc/compartilhado';
import { CheckCircle2, CircleAlert, CircleHelp } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { BarraDeCota } from '../../componentes/BarraDeCota.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import {
  useAtualizarCotaDoClaude,
  useConfig,
  useEstadoDasIAs,
  useMudarConfig,
  useTestarIAs,
} from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './AbaDeIAs.module.css';

const t = textos.configuracoes.ias;
const GRUPOS: GrupoDeTarefa[] = ['escrita', 'planejamento', 'leves', 'continuidade', 'revisao'];
const ESFORCOS: Esforco[] = ['padrao', 'baixo', 'medio', 'alto'];
const NOME_DO_PROGRAMA: Record<Provedor, string> = { claude: t.claude, agy: t.agy, falso: t.falso };

function Estado({ ok, children }: { ok: boolean | undefined; children: ReactNode }) {
  const Icone = ok === true ? CheckCircle2 : ok === false ? CircleAlert : CircleHelp;
  const classe = ok === true ? estilos.ok : ok === false ? estilos.problema : estilos.neutro;
  return (
    <li className={`${estilos.estado} ${classe}`}>
      <Icone size={16} strokeWidth={1.5} aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

export function CartaoDoPrograma({ programa }: { programa: DiagnosticoDoProvedor }) {
  return (
    <section className={estilos.cartao} aria-label={NOME_DO_PROGRAMA[programa.provedor]}>
      <h3 className={estilos.nomeDoPrograma}>{NOME_DO_PROGRAMA[programa.provedor]}</h3>
      <ul className={estilos.estados}>
        <Estado ok={programa.encontrado}>
          {programa.encontrado
            ? `${t.encontrado}${programa.versao ? `, ${t.versao(programa.versao)}` : ''}`
            : t.naoEncontrado}
        </Estado>
        {programa.encontrado ? (
          <>
            <Estado
              ok={
                programa.login === 'ok' ? true : programa.login === 'sem_login' ? false : undefined
              }
            >
              {programa.login === 'ok'
                ? t.loginOk
                : programa.login === 'sem_login'
                  ? t.loginSemLogin
                  : t.loginDesconhecido}
            </Estado>
            <Estado
              ok={
                programa.usaPlano === 'sim' ? true : programa.usaPlano === 'nao' ? false : undefined
              }
            >
              {programa.usaPlano === 'sim'
                ? t.usaPlano
                : programa.usaPlano === 'nao'
                  ? t.usaChave
                  : t.planoDesconhecido}
            </Estado>
          </>
        ) : null}
      </ul>
      {programa.problema ? <p className={estilos.problemaTexto}>{programa.problema}</p> : null}
    </section>
  );
}

function ResultadoDoTeste({ resultado }: { resultado: ResultadoDoTesteDeIA }) {
  const nome = modeloPorId(resultado.modelo)?.nome ?? resultado.modelo;
  return (
    <li className={estilos.resultado}>
      <strong>{nome}</strong>
      {resultado.ok ? (
        <>
          <p>{t.funcionou((resultado.segundos ?? 0).toFixed(1).replace('.', ','))}</p>
          {resultado.resposta ? (
            <p className={estilos.resposta}>{t.respondeu(resultado.resposta)}</p>
          ) : null}
          {resultado.origemDaChave !== undefined ? (
            <p>
              {resultado.origemDaChave === 'none'
                ? t.origemPlano
                : t.origemOutra(resultado.origemDaChave)}
            </p>
          ) : null}
        </>
      ) : (
        <p className={estilos.problemaTexto}>{`${t.falhou}: ${resultado.erro?.mensagem ?? ''}`}</p>
      )}
    </li>
  );
}

function Seletor({
  rotulo,
  valor,
  opcoes,
  aoMudar,
}: {
  rotulo: string;
  valor: string;
  opcoes: { valor: string; rotulo: string }[];
  aoMudar: (novo: string) => void;
}) {
  const id = useId();
  return (
    <div className={estilos.campo}>
      <label htmlFor={id}>{rotulo}</label>
      <select id={id} value={valor} onChange={(evento) => aoMudar(evento.target.value)}>
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

function IAePorTarefa({ config, disponiveis }: { config: Config; disponiveis: string[] }) {
  const mudar = useMudarConfig();
  const modelos = MODELOS.filter((modelo) => disponiveis.includes(modelo.id));
  const opcoesDeIA = modelos.map((modelo) => ({ valor: modelo.id, rotulo: modelo.nome }));
  const seCotaAcabar = config.ia.seCotaAcabar;

  return (
    <>
      <h2 className={estilos.subtitulo}>{t.tarefas}</h2>
      <p className={estilos.explicacao}>{t.tarefasExplicacao}</p>
      <div className={estilos.grade}>
        {GRUPOS.map((grupo) => (
          <div key={grupo} className={estilos.linhaDeGrupo}>
            <span className={estilos.nomeDoGrupo}>{t.grupos[grupo]}</span>
            <Seletor
              rotulo={`${t.grupos[grupo]}: IA`}
              valor={config.ia.porGrupo[grupo]}
              opcoes={opcoesDeIA}
              aoMudar={(novo) =>
                mudar.mutate({ ia: { porGrupo: { ...config.ia.porGrupo, [grupo]: novo } } })
              }
            />
            <Seletor
              rotulo={`${t.grupos[grupo]}: ${t.esforco}`}
              valor={config.ia.esforco[grupo]}
              opcoes={ESFORCOS.map((esforco) => ({ valor: esforco, rotulo: t.esforcos[esforco] }))}
              aoMudar={(novo) =>
                mudar.mutate({
                  ia: { esforco: { ...config.ia.esforco, [grupo]: novo as Esforco } },
                })
              }
            />
          </div>
        ))}
      </div>

      <div className={estilos.bloco}>
        <Seletor
          rotulo={t.seCotaAcabar}
          valor={seCotaAcabar.acao === 'trocar' ? `trocar:${seCotaAcabar.para}` : 'perguntar'}
          opcoes={[
            { valor: 'perguntar', rotulo: t.perguntar },
            ...modelos
              .filter((modelo) => modelo.provedor !== 'falso')
              .map((modelo) => ({
                valor: `trocar:${modelo.id}`,
                rotulo: t.trocarPara(modelo.nome),
              })),
          ]}
          aoMudar={(novo) =>
            mudar.mutate({
              ia: {
                seCotaAcabar: novo.startsWith('trocar:')
                  ? { acao: 'trocar', para: novo.slice('trocar:'.length) }
                  : { acao: 'perguntar' },
              },
            })
          }
        />
      </div>

      <div className={estilos.bloco}>
        <label className={estilos.alternador}>
          <input
            type="checkbox"
            role="switch"
            checked={config.ia.apagarConversasDoAgy}
            onChange={(evento) =>
              mudar.mutate({ ia: { apagarConversasDoAgy: evento.target.checked } })
            }
          />
          <span>
            {t.apagarConversas}
            <span className={estilos.explicacao}>{t.apagarConversasExplicacao}</span>
          </span>
        </label>
      </div>
    </>
  );
}

/** Configurações › IAs: programas, cotas, Testar IAs e a IA de cada tipo de tarefa. */
export function AbaDeIAs() {
  const { data: estado } = useEstadoDasIAs();
  const { data: config } = useConfig();
  const testar = useTestarIAs();
  const atualizarCota = useAtualizarCotaDoClaude();

  const claudeEncontrado = estado?.programas.some(
    (programa) => programa.provedor === 'claude' && programa.encontrado,
  );

  return (
    <div className={estilos.aba}>
      <h2 className={estilos.subtitulo}>{t.programas}</h2>
      <p className={estilos.explicacao}>{t.programasExplicacao}</p>
      <div className={estilos.cartoes}>
        {(estado?.programas ?? []).map((programa) => (
          <CartaoDoPrograma key={programa.provedor} programa={programa} />
        ))}
      </div>

      <div className={estilos.botoes}>
        <Botao ocupado={testar.isPending} onClick={() => testar.mutate()}>
          {testar.isPending ? t.testando : t.testar}
        </Botao>
        {claudeEncontrado ? (
          <Botao
            ocupado={atualizarCota.isPending}
            title={t.atualizarCotaDica}
            onClick={() => atualizarCota.mutate()}
          >
            {atualizarCota.isPending ? t.atualizandoCota : t.atualizarCota}
          </Botao>
        ) : null}
      </div>

      {testar.data ? (
        <section aria-label={t.resultados} aria-live="polite">
          <ul className={estilos.resultados}>
            {testar.data.map((resultado) => (
              <ResultadoDoTeste key={resultado.modelo} resultado={resultado} />
            ))}
          </ul>
        </section>
      ) : null}

      <h2 className={estilos.subtitulo}>{t.cotas}</h2>
      <p className={estilos.explicacao}>{t.cotasExplicacao}</p>
      {(estado?.cotas.length ?? 0) === 0 ? (
        <p className={estilos.explicacao}>{t.cotasVazio}</p>
      ) : (
        <div className={estilos.cotas}>
          {estado?.cotas.map((cota) => (
            <section
              key={cota.provedor}
              className={estilos.grupoDeCotas}
              aria-label={t.cotasDe(NOME_DO_PROGRAMA[cota.provedor])}
            >
              <h3 className={estilos.nomeDoPrograma}>{NOME_DO_PROGRAMA[cota.provedor]}</h3>
              {cota.janelas.map((janela) => (
                <BarraDeCota
                  key={janela.nome}
                  rotulo={textos.cota.janelas[janela.nome]}
                  usado={janela.usado}
                  renovaEm={janela.renovaEm}
                />
              ))}
            </section>
          ))}
        </div>
      )}

      {config && estado ? (
        <IAePorTarefa config={config} disponiveis={estado.modelosDisponiveis} />
      ) : null}
    </div>
  );
}
