import {
  TIPOS_DE_RELACAO,
  nomeDoPersonagem,
  type PersonagemDaGaleria,
  type Relacao,
} from '@gc/compartilhado';
import { Plus, X } from 'lucide-react';
import { useId } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './Personagens.module.css';

const t = textos.personagens.ficha;
const LETRAS = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Um id de 8 caracteres (letras minúsculas e números), como os do resto do app. */
function novoId(): string {
  const sorteio = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(sorteio, (valor) => LETRAS[valor % LETRAS.length]).join('');
}

const semAcento = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/**
 * A parte **Relações** da ficha: cada linha tem com quem (alguém da galeria, ou um nome escrito
 * à mão), o tipo e uma frase sobre como está a relação. Não tem IA.
 */
export function Relacoes({
  relacoes,
  outros,
  aoMudar,
  aoSair,
}: {
  relacoes: readonly Relacao[];
  /** Os outros personagens da galeria, para sugerir nomes. */
  outros: readonly PersonagemDaGaleria[];
  aoMudar: (relacoes: Relacao[], naHora: boolean) => void;
  aoSair: () => void;
}) {
  const idDaLista = useId();
  const conhecidos = outros
    .map((personagem) => ({ id: personagem.id, nome: nomeDoPersonagem(personagem) }))
    .filter((personagem) => personagem.nome !== '');

  const mudarLinhaInteira = (id: string, nova: Relacao, naHora: boolean) =>
    aoMudar(
      relacoes.map((relacao) => (relacao.id === id ? nova : relacao)),
      naHora,
    );
  const mudarLinha = (linha: Relacao, parcial: Partial<Relacao>, naHora: boolean) =>
    mudarLinhaInteira(linha.id, { ...linha, ...parcial }, naHora);

  const escreverNome = (linha: Relacao, nome: string) => {
    const achado = conhecidos.find((conhecido) => semAcento(conhecido.nome) === semAcento(nome));
    const base = { id: linha.id, nome, tipo: linha.tipo, frase: linha.frase };
    mudarLinhaInteira(linha.id, achado ? { ...base, personagemId: achado.id } : base, false);
  };

  const adicionar = () =>
    aoMudar([...relacoes, { id: novoId(), nome: '', tipo: '', frase: '' }], true);

  return (
    <div className={estilos.relacoes}>
      <datalist id={idDaLista}>
        {conhecidos.map((conhecido) => (
          <option key={conhecido.id} value={conhecido.nome} />
        ))}
      </datalist>

      {relacoes.length === 0 ? <p className={estilos.dicaDaParte}>{t.semRelacoes}</p> : null}

      <ul className={estilos.linhasDeRelacao}>
        {relacoes.map((linha, indice) => (
          <li key={linha.id}>
            <div role="group" aria-label={t.relacao(indice + 1)} className={estilos.relacao}>
              <CampoDeTexto
                rotulo={t.nomeDaRelacao}
                dica={t.nomeDaRelacaoDica}
                list={idDaLista}
                autoComplete="off"
                maxLength={200}
                value={linha.nome}
                onChange={(evento) => escreverNome(linha, evento.target.value)}
                onBlur={aoSair}
              />
              <label className={estilos.tipo}>
                {t.tipoDaRelacao}
                <select
                  value={linha.tipo}
                  onChange={(evento) => mudarLinha(linha, { tipo: evento.target.value }, true)}
                >
                  <option value="">{t.escolherTipo}</option>
                  {TIPOS_DE_RELACAO.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </label>
              <CampoDeTexto
                rotulo={t.fraseDaRelacao}
                maxLength={1000}
                value={linha.frase}
                onChange={(evento) => mudarLinha(linha, { frase: evento.target.value }, false)}
                onBlur={aoSair}
              />
              <Botao
                variante="discreto"
                className={estilos.tirar}
                icone={<X size={16} strokeWidth={1.5} aria-hidden="true" />}
                onClick={() =>
                  aoMudar(
                    relacoes.filter((relacao) => relacao.id !== linha.id),
                    true,
                  )
                }
              >
                {t.tirar}
                <span className="soParaLeitorDeTela">
                  {textos.geral.doisPontos(t.relacao(indice + 1))}
                </span>
              </Botao>
            </div>
          </li>
        ))}
      </ul>

      <div>
        <Botao icone={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />} onClick={adicionar}>
          {t.adicionarRelacao}
        </Botao>
      </div>
    </div>
  );
}
