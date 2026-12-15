import type { RegraRapida } from '@gc/compartilhado';
import { Trash2 } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Alternador } from '../../componentes/Alternador.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { BotaoIcone } from '../../componentes/BotaoIcone.tsx';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Faixa } from '../../componentes/Faixa.tsx';
import { Vazio } from '../../componentes/Vazio.tsx';
import { useAcoesDeRegras, useRegras } from '../../dados/consultas.ts';
import { textos } from '../../textos/pt-BR.ts';
import estilos from './AbaDeRegras.module.css';

const t = textos.gosto;
type Filtro = 'todas' | RegraRapida['tipo'];

function Linha({ regra }: { regra: RegraRapida }) {
  const { mudar, remover, restaurar } = useAcoesDeRegras();
  const avisar = useAvisos();
  const mostrarErro = () => avisar({ texto: t.naoConsegui });

  const apagar = () =>
    remover.mutate(regra.id, {
      onSuccess: () =>
        avisar({
          texto: t.regraMovida,
          acao: {
            rotulo: t.desfazer,
            aoClicar: () =>
              restaurar.mutate(regra.id, {
                onSuccess: () => avisar({ texto: t.regraDeVolta }),
                onError: mostrarErro,
              }),
          },
        }),
      onError: mostrarErro,
    });

  return (
    <li className={estilos.regra} data-ativa={regra.ativa}>
      <Alternador
        rotulo={t.ativa}
        aria-label={t.ativaDa(regra.texto)}
        checked={regra.ativa}
        onChange={(evento) =>
          mudar.mutate({ id: regra.id, ativa: evento.target.checked }, { onError: mostrarErro })
        }
      />
      <select
        className={estilos.tipo}
        aria-label={t.tipoDa(regra.texto)}
        value={regra.tipo}
        onChange={(evento) =>
          mudar.mutate(
            { id: regra.id, tipo: evento.target.value as RegraRapida['tipo'] },
            { onError: mostrarErro },
          )
        }
      >
        <option value="fazer">{t.tipos.fazer}</option>
        <option value="evitar">{t.tipos.evitar}</option>
      </select>
      <textarea
        key={regra.texto}
        className={estilos.texto}
        aria-label={t.textoDe(regra.texto)}
        defaultValue={regra.texto}
        rows={1}
        maxLength={400}
        onBlur={(evento) => {
          const novo = evento.target.value.trim();
          if (novo === '') evento.target.value = regra.texto;
          else if (novo !== regra.texto) {
            mudar.mutate({ id: regra.id, texto: novo }, { onError: mostrarErro });
          }
        }}
        onKeyDown={(evento) => {
          // Enter termina a edição (a regra é uma frase só, sem quebra de linha).
          if (evento.key === 'Enter') {
            evento.preventDefault();
            evento.currentTarget.blur();
          }
        }}
      />
      <span className={estilos.origem}>{t.origens[regra.origem]}</span>
      <BotaoIcone
        rotulo={t.moverParaALixeira}
        icone={<Trash2 size={17} strokeWidth={1.5} />}
        onClick={apagar}
      />
    </li>
  );
}

function NovaRegra() {
  const { criar } = useAcoesDeRegras();
  const avisar = useAvisos();
  const idDoTexto = useId();
  const idDoTipo = useId();
  const [texto, setTexto] = useState('');
  const [tipo, setTipo] = useState<RegraRapida['tipo']>('evitar');

  const adicionar = (evento: FormEvent) => {
    evento.preventDefault();
    if (texto.trim() === '') return;
    criar.mutate(
      { texto: texto.trim(), tipo },
      {
        onSuccess: () => setTexto(''),
        onError: () => avisar({ texto: t.naoConsegui }),
      },
    );
  };

  return (
    <form className={estilos.nova} onSubmit={adicionar} aria-label={t.novaRegra}>
      <div className={estilos.campo}>
        <label htmlFor={idDoTipo}>{t.tipo}</label>
        <select
          id={idDoTipo}
          value={tipo}
          onChange={(evento) => setTipo(evento.target.value as RegraRapida['tipo'])}
        >
          <option value="fazer">{t.tipos.fazer}</option>
          <option value="evitar">{t.tipos.evitar}</option>
        </select>
      </div>
      <div className={`${estilos.campo} ${estilos.cresce}`}>
        <label htmlFor={idDoTexto}>{t.textoDaRegra}</label>
        <input
          id={idDoTexto}
          value={texto}
          maxLength={400}
          onChange={(evento) => setTexto(evento.target.value)}
        />
      </div>
      <Botao type="submit" variante="principal" ocupado={criar.isPending}>
        {t.adicionar}
      </Botao>
    </form>
  );
}

/** Regras rápidas: lembretes curtos que vão junto em toda escrita (05_interface.md, seção 6.7). */
export function AbaDeRegras() {
  const { data: regras, isError } = useRegras();
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const idDoFiltro = useId();

  if (isError && !regras) return <Faixa tom="erro" titulo={textos.erros.generico} />;
  if (!regras) return <p aria-busy="true">{t.carregando}</p>;

  const visiveis = regras.filter((regra) => filtro === 'todas' || regra.tipo === filtro);

  return (
    <div className={estilos.aba}>
      <p className={estilos.explicacao}>{t.regrasExplicacao}</p>
      <NovaRegra />
      {regras.length === 0 ? (
        <Vazio>{t.regrasVazio}</Vazio>
      ) : (
        <>
          <div className={estilos.filtro}>
            <label htmlFor={idDoFiltro}>{t.filtro}</label>
            <select
              id={idDoFiltro}
              value={filtro}
              onChange={(evento) => setFiltro(evento.target.value as Filtro)}
            >
              <option value="todas">{t.filtros.todas}</option>
              <option value="fazer">{t.filtros.fazer}</option>
              <option value="evitar">{t.filtros.evitar}</option>
            </select>
          </div>
          {visiveis.length === 0 ? (
            <p className={estilos.explicacao}>{t.regrasFiltroVazio}</p>
          ) : (
            <ul className={estilos.lista} aria-label={t.regras}>
              {visiveis.map((regra) => (
                <Linha key={regra.id} regra={regra} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
