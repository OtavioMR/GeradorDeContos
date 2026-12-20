import {
  TAMANHOS,
  camposDoConto,
  descreverPalavras,
  nomeDoPersonagem,
  escolhaDoCampo,
  marcaDaEscolha,
  modeloPorId,
  type Campo,
} from '@gc/compartilhado';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { useConfig } from '../../dados/consultas.ts';
import { useElenco } from '../../dados/personagens.ts';
import { textos } from '../../textos/pt-BR.ts';
import { iniciarPrimeiroCapitulo, type ModoDeInicioDoCapitulo } from './iniciarCapitulo.ts';
import estilos from './NovoConto.module.css';
import { iaDeEscrita } from './PassoTamanho.tsx';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.resumo;

const minusculo = (texto: string) => texto.toLocaleLowerCase('pt-BR');
/** As opções aparecem em minúsculas no meio da frase; um texto livre fica como foi escrito. */
const valorNoResumo = (campo: Campo, valor: string | undefined) =>
  campo.tipo === 'texto' ? (valor ?? '') : minusculo(valor ?? '');
const lista = (campos: readonly Campo[]) =>
  campos.map((campo) => minusculo(campo.rotulo)).join(', ');

/**
 * Passo 5: o resumo. Ao entrar, o que ainda está em "A IA decide" é decidido de uma vez
 * (05_interface.md, seção 6.3) e o resultado aparece separado do que eu defini.
 */
export function PassoResumo({ controle }: { controle: ControleDoRascunho }) {
  const { rascunho } = controle;
  const config = useConfig();
  const navegar = useNavigate();
  const avisar = useAvisos();
  const { decisao, decidirPendentes } = controle;

  // Ao entrar, decide o que falta. O controlador só faz uma decisão por vez, então remontar a tela
  // em desenvolvimento não pede duas vezes.
  useEffect(() => {
    void decidirPendentes();
  }, [decidirPendentes]);

  const elenco = useElenco(controle.idDaHistoria());
  const nomesDoElenco = (elenco.data ?? []).map(
    (copia) => nomeDoPersonagem(copia) || textos.personagens.semNome,
  );
  const acontecimentos = rascunho.acontecimentos.filter(
    (item) => item.oculto !== true && item.descricao.trim() !== '',
  );
  const totalDeSurpresas = rascunho.acontecimentos.filter((item) => item.oculto === true).length;

  const todos = camposDoConto().map((campo) => {
    const escolha = escolhaDoCampo(rascunho.escolhas, campo);
    return { campo, escolha, marca: marcaDaEscolha(escolha) };
  });
  const definidos = todos.filter((item) => item.marca === 'eu');
  const decididos = todos.filter((item) => item.marca === 'ia_decidiu');
  const livres = todos.filter((item) => item.marca === 'tanto_faz').map((item) => item.campo);
  const emAberto = todos.filter((item) => item.marca === 'aberto').map((item) => item.campo);
  const nomesDePersonagens = rascunho.personagens
    .map((personagem) => personagem.nome.trim())
    .filter((nome) => nome !== '');

  const ia = iaDeEscrita(rascunho, config.data?.ia.porGrupo.escrita);
  const serie = rascunho.tipo === 'serie';
  const tamanho =
    rascunho.tamanho.tipo === 'personalizado'
      ? textos.novoConto.tamanho.personalizado
      : TAMANHOS[rascunho.tamanho.tipo].rotulo;
  const excecoesDeTamanho = Object.entries(rascunho.tamanhoPorCapitulo).sort(
    ([a], [b]) => Number(a) - Number(b),
  );

  const trocar = (campo: Campo) => {
    // No Rápido a pergunta não aparece: troca para o Completo e vai à rodada do campo.
    controle.mudar({ ritmo: 'completo', passo: campo.rodada }, true);
    setTimeout(() => {
      document.getElementById(`campo-${campo.id}`)?.scrollIntoView({ block: 'center' });
    }, 0);
  };

  const [iniciando, setIniciando] = useState<ModoDeInicioDoCapitulo | 'biblia' | undefined>(
    undefined,
  );
  const [erroAoIniciar, setErroAoIniciar] = useState(false);

  /** Escreve já, ou só faz o plano de cenas para eu ver antes; nos dois casos vai para o capítulo. */
  const comecar = async (modo: ModoDeInicioDoCapitulo) => {
    setIniciando(modo);
    setErroAoIniciar(false);
    try {
      const destino = await iniciarPrimeiroCapitulo(controle, modo, {
        tamanho: rascunho.tamanho,
        modelo: ia,
      });
      void navegar(destino);
    } catch {
      setErroAoIniciar(true);
      setIniciando(undefined);
    }
  };

  const irParaBiblia = async () => {
    setIniciando('biblia');
    setErroAoIniciar(false);
    try {
      await controle.garantirSalvo();
      controle.mudar({ passo: 'biblia' }, true);
    } catch {
      setErroAoIniciar(true);
      setIniciando(undefined);
    }
  };

  const guardar = async () => {
    await controle.salvarAgora();
    avisar({ texto: t.guardado });
    void navegar('/');
  };

  return (
    <div className={estilos.passo}>
      <h2 className={estilos.subtitulo}>{serie ? t.tituloSerie : t.titulo}</h2>

      {decisao.estado === 'decidindo' ? (
        <p className={estilos.decidindo} role="status">
          <Loader2 size={18} className={estilos.giro} aria-hidden="true" />
          {t.decidindo(decisao.quantas)}
        </p>
      ) : null}
      {decisao.estado === 'erro' ? (
        <div className={estilos.erroDoResumo}>
          <Faixa tom="erro" titulo={t.erro}>
            {decisao.mensagem}
          </Faixa>
          <Botao onClick={() => void decidirPendentes()}>{t.tentarDeNovo}</Botao>
        </div>
      ) : null}

      <div className={estilos.colunasDoResumo}>
        <section aria-labelledby="resumo-definido" className={estilos.cartao}>
          <h3 id="resumo-definido" className={estilos.tituloDoCartao}>
            {t.voceDefiniu}
          </h3>
          <ul className={estilos.itens}>
            <li>
              <strong>{textos.geral.rotulo(t.premissa)}</strong> {rascunho.premissa}
            </li>
            {serie ? (
              <li>
                <strong>{textos.geral.rotulo(t.formato)}</strong>{' '}
                {t.formatoSerie(rascunho.capitulosPlanejados, tamanho)}{' '}
                <Botao
                  variante="discreto"
                  onClick={() => controle.mudar({ passo: 'formato' }, true)}
                >
                  {t.trocar}
                </Botao>
                {excecoesDeTamanho.length > 0 ? (
                  <p className={estilos.dica}>
                    {textos.geral.rotulo(t.tamanhosDiferentes)}{' '}
                    {excecoesDeTamanho
                      .map(([num, tam]) =>
                        t.tamanhoExcecao(
                          Number(num),
                          tam.tipo === 'personalizado'
                            ? descreverPalavras(tam)
                            : TAMANHOS[tam.tipo].rotulo,
                        ),
                      )
                      .join(', ')}
                  </p>
                ) : null}
              </li>
            ) : null}
            {nomesDoElenco.length > 0 ? (
              <li>
                <strong>{textos.geral.rotulo(t.elenco)}</strong> {nomesDoElenco.join(', ')}
              </li>
            ) : null}
            {totalDeSurpresas > 0 ? (
              <li>
                <strong>
                  {textos.geral.rotulo(textos.novoConto.acontecimentos.surpresa.titulo)}
                </strong>{' '}
                {textos.novoConto.acontecimentos.surpresa.noResumo(totalDeSurpresas)}
              </li>
            ) : null}
            {nomesDePersonagens.length > 0 ? (
              <li>
                <strong>{textos.geral.rotulo(t.personagens)}</strong>{' '}
                {nomesDePersonagens.join(', ')}
              </li>
            ) : null}
            {acontecimentos.length > 0 ? (
              <li>
                <strong>{textos.geral.rotulo(t.acontecimentos)}</strong>
                <ul className={estilos.subitens}>
                  {acontecimentos.map((item) => (
                    <li key={item.id}>
                      {t.acontecimento(
                        item.descricao,
                        typeof item.momento === 'string'
                          ? t.momentos[item.momento]
                          : t.noCapitulo(item.momento.capitulo),
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ) : null}
            {definidos.map(({ campo, escolha }) => (
              <li key={campo.id}>
                <strong>{textos.geral.rotulo(campo.rotulo)}</strong>{' '}
                {valorNoResumo(campo, escolha.valor)}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="resumo-decidido" className={estilos.cartao}>
          <h3 id="resumo-decidido" className={estilos.tituloDoCartao}>
            {t.aIaDecidiu}
          </h3>
          {decididos.length === 0 ? (
            <p className={estilos.dica}>{t.nadaDecidido}</p>
          ) : (
            <ul className={estilos.itens}>
              {decididos.map(({ campo, escolha }) => (
                <li key={campo.id}>
                  <strong>{textos.geral.rotulo(campo.rotulo)}</strong>{' '}
                  {valorNoResumo(campo, escolha.valor)}
                  {escolha.justificativa ? (
                    <p className={estilos.dica}>{escolha.justificativa}</p>
                  ) : null}
                  <Botao variante="discreto" onClick={() => trocar(campo)}>
                    {t.trocar}
                    <span className="soParaLeitorDeTela">
                      {textos.geral.doisPontos(campo.rotulo)}
                    </span>
                  </Botao>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {rascunho.iaCria ? <p>{t.aIaCria}</p> : null}
      {livres.length > 0 ? <p>{t.livres(lista(livres))}</p> : null}
      {emAberto.length > 0 ? <p>{t.emAberto(lista(emAberto))}</p> : null}
      <p>
        {t.tamanhoEIa(tamanho, descreverPalavras(rascunho.tamanho), modeloPorId(ia)?.nome ?? ia)}
      </p>

      <p className={estilos.dica}>{serie ? t.avisoSerie : t.aviso}</p>

      {erroAoIniciar ? <Faixa tom="erro" titulo={t.erroAoEscrever} /> : null}

      <div className={estilos.rodape}>
        <Botao
          onClick={() => controle.irPara(controle.anterior ?? (serie ? 'formato' : 'tamanho'))}
        >
          {textos.novoConto.voltar}
        </Botao>
        <Botao
          variante="discreto"
          disabled={decisao.estado === 'decidindo' || iniciando !== undefined}
          onClick={() => void guardar()}
        >
          {t.guardar}
        </Botao>
        {serie ? null : (
          <>
            <Botao
              disabled={decisao.estado === 'decidindo' || iniciando !== undefined}
              ocupado={iniciando === 'plano'}
              onClick={() => void comecar('plano')}
            >
              {iniciando === 'plano' ? t.iniciando : t.verOPlano}
            </Botao>
            <Botao
              disabled={decisao.estado === 'decidindo' || iniciando !== undefined}
              ocupado={iniciando === 'escrever'}
              onClick={() => void comecar('escrever')}
            >
              {iniciando === 'escrever' ? t.iniciando : t.escrever}
            </Botao>
          </>
        )}
        <Botao
          variante="principal"
          disabled={decisao.estado === 'decidindo' || iniciando !== undefined}
          ocupado={iniciando === 'biblia'}
          onClick={() => void irParaBiblia()}
        >
          {serie ? t.irParaBibliaSerie : t.irParaBiblia}
        </Botao>
      </div>
    </div>
  );
}
