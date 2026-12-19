import {
  nomeDoPersonagem,
  papelDoPersonagem,
  type Personagem,
  type PersonagemDaGaleria,
} from '@gc/compartilhado';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alternador } from '../../componentes/Alternador.tsx';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { BotaoIcone } from '../../componentes/BotaoIcone.tsx';
import { CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Menu } from '../../componentes/Menu.tsx';
import { useAcoesDePersonagem, useElenco, usePersonagens } from '../../dados/personagens.ts';
import { textos } from '../../textos/pt-BR.ts';
import { NovoPersonagem } from '../personagens/NovoPersonagem.tsx';
import estilos from './NovoConto.module.css';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.elenco;
const semNome = textos.personagens.semNome;

/**
 * Rodada 2: o elenco. Personagens da galeria (cópias nesta história), um personagem novo criado
 * ali mesmo, ou só um nome e uma descrição para quem não quer ficha (01_produto.md, seção 5.3).
 */
export function PassoElenco({ controle }: { controle: ControleDoRascunho }) {
  const { rascunho, mudar } = controle;
  const { personagens } = rascunho;
  const historiaId = controle.idDaHistoria();
  const avisar = useAvisos();
  const elenco = useElenco(historiaId);
  const galeria = usePersonagens();
  const acoes = useAcoesDePersonagem();
  const [menu, setMenu] = useState(false);
  const [criando, setCriando] = useState<string | undefined>(undefined);

  const copias: Personagem[] = elenco.data ?? [];
  const noElenco = new Set(copias.map((copia) => copia.id));
  const disponiveis = (galeria.data ?? []).filter((personagem) => !noElenco.has(personagem.id));

  const adicionar = async (personagem: PersonagemDaGaleria) => {
    const nome = nomeDoPersonagem(personagem) || semNome;
    try {
      const id = await controle.garantirSalvo();
      await acoes.copiarParaAHistoria.mutateAsync({ historiaId: id, personagemId: personagem.id });
      avisar({ texto: t.entrou(nome) });
    } catch (erro) {
      avisar({ texto: erro instanceof Error ? erro.message : textos.personagens.erro });
    }
  };

  const tirar = async (copia: Personagem) => {
    if (!historiaId) return;
    const nome = nomeDoPersonagem(copia) || semNome;
    try {
      await acoes.tirarDaHistoria.mutateAsync({ historiaId, personagemId: copia.id });
      avisar({ texto: t.saiu(nome) });
    } catch (erro) {
      avisar({ texto: erro instanceof Error ? erro.message : textos.personagens.erro });
    }
  };

  const abrirNovo = async () => {
    try {
      setCriando(await controle.garantirSalvo());
    } catch (erro) {
      avisar({ texto: erro instanceof Error ? erro.message : textos.personagens.erro });
    }
  };

  const trocar = (indice: number, parte: Partial<(typeof personagens)[number]>) =>
    mudar({
      personagens: personagens.map((personagem, i) =>
        i === indice ? { ...personagem, ...parte } : personagem,
      ),
    });

  return (
    <div className={estilos.passo}>
      <header>
        <h2 className={estilos.subtitulo}>{t.titulo}</h2>
        <p className={estilos.dica}>{t.dica}</p>
      </header>

      <section className={estilos.bloco} aria-labelledby="elenco-da-galeria">
        <h3 id="elenco-da-galeria" className={estilos.tituloDoBloco}>
          {t.daGaleria}
        </h3>
        {copias.length === 0 ? (
          <p className={estilos.dica}>{t.vazio}</p>
        ) : (
          <ul className={estilos.elenco}>
            {copias.map((copia) => {
              const nome = nomeDoPersonagem(copia) || semNome;
              const papel = papelDoPersonagem(copia);
              const resumo = copia.resumo?.trim() ?? '';
              return (
                <li key={copia.id} className={estilos.membro}>
                  <div className={estilos.dadosDoMembro}>
                    <Link
                      className={estilos.ligacao}
                      to={`/historia/${historiaId}/elenco/${copia.id}`}
                      aria-label={t.abrirFicha(nome)}
                    >
                      {nome}
                    </Link>
                    {papel ? <span className={estilos.dica}>{papel}</span> : null}
                    {resumo ? <span className={estilos.dica}>{resumo}</span> : null}
                  </div>
                  <Botao
                    variante="discreto"
                    disabled={acoes.tirarDaHistoria.isPending}
                    onClick={() => void tirar(copia)}
                  >
                    {t.tirar}
                    <span className="soParaLeitorDeTela">{textos.geral.doisPontos(nome)}</span>
                  </Botao>
                </li>
              );
            })}
          </ul>
        )}
        <div className={estilos.linha}>
          {disponiveis.length > 0 ? (
            <Menu
              rotulo={t.menuDaGaleria}
              aberto={menu}
              aoMudar={setMenu}
              gatilho={t.escolherDaGaleria}
              itens={disponiveis.map((personagem) => ({
                rotulo: nomeDoPersonagem(personagem) || semNome,
                aoEscolher: () => void adicionar(personagem),
              }))}
            />
          ) : (
            <span className={estilos.dica}>{t.galeriaVazia}</span>
          )}
          <Botao
            icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
            onClick={() => void abrirNovo()}
          >
            {t.criarNovo}
          </Botao>
        </div>
      </section>

      <section className={estilos.bloco} aria-labelledby="elenco-simples">
        <h3 id="elenco-simples" className={estilos.tituloDoBloco}>
          {t.simples}
        </h3>
        <p className={estilos.dica}>{t.simplesDica}</p>
        {personagens.length === 0 ? (
          <p className={estilos.dica}>{t.vazioSimples}</p>
        ) : (
          <ul className={estilos.personagens}>
            {personagens.map((personagem, indice) => (
              <li key={indice} className={estilos.personagem}>
                <CampoDeTexto
                  rotulo={`${t.nome} (${t.numero(indice + 1)})`}
                  value={personagem.nome}
                  onChange={(evento) => trocar(indice, { nome: evento.target.value })}
                  onBlur={() => void controle.salvarAgora()}
                />
                <CampoDeTexto
                  rotulo={`${t.descricao} (${t.numero(indice + 1)})`}
                  value={personagem.descricao}
                  onChange={(evento) => trocar(indice, { descricao: evento.target.value })}
                  onBlur={() => void controle.salvarAgora()}
                />
                <BotaoIcone
                  rotulo={t.remover(personagem.nome)}
                  icone={<Trash2 size={18} strokeWidth={1.5} aria-hidden="true" />}
                  onClick={() =>
                    mudar({ personagens: personagens.filter((_, i) => i !== indice) }, true)
                  }
                />
              </li>
            ))}
          </ul>
        )}
        <div className={estilos.linha}>
          <Botao
            icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />}
            onClick={() =>
              mudar({ personagens: [...personagens, { nome: '', descricao: '' }] }, true)
            }
          >
            {t.adicionar}
          </Botao>
        </div>
      </section>

      <Alternador
        rotulo={t.iaCria}
        checked={rascunho.iaCria}
        onChange={(evento) => mudar({ iaCria: evento.target.checked }, true)}
      />

      <div className={estilos.rodape}>
        <Botao onClick={() => controle.irPara(controle.anterior ?? 'premissa')}>
          {textos.novoConto.voltar}
        </Botao>
        <Botao variante="principal" onClick={() => controle.irPara(controle.proximo ?? 'resumo')}>
          {textos.novoConto.passos[controle.proximo ?? 'resumo']}
        </Botao>
      </div>

      {criando ? (
        <NovoPersonagem historiaId={criando} aoFechar={() => setCriando(undefined)} />
      ) : null}
    </div>
  );
}
