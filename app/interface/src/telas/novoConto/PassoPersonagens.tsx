import { Plus, Trash2 } from 'lucide-react';
import { Alternador } from '../../componentes/Alternador.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { BotaoIcone } from '../../componentes/BotaoIcone.tsx';
import { CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './NovoConto.module.css';
import type { ControleDoRascunho } from './useRascunho.ts';

const t = textos.novoConto.personagens;

/** Passo 2: personagens simples, antes da galeria da Etapa 2 (05_interface.md, seção 6.3). */
export function PassoPersonagens({ controle }: { controle: ControleDoRascunho }) {
  const { rascunho, mudar } = controle;
  const { personagens } = rascunho;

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

      {personagens.length === 0 ? (
        <p className={estilos.dica}>{t.vazio}</p>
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

      <Alternador
        rotulo={t.iaCria}
        checked={rascunho.iaCria}
        onChange={(evento) => mudar({ iaCria: evento.target.checked }, true)}
      />

      <div className={estilos.rodape}>
        <Botao onClick={() => mudar({ passo: 'premissa' }, true)}>{textos.novoConto.voltar}</Botao>
        <Botao variante="principal" onClick={() => mudar({ passo: 'escolhas' }, true)}>
          {t.continuar}
        </Botao>
      </div>
    </div>
  );
}
