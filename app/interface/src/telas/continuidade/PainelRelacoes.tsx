import type { RelacaoCalculada } from '@gc/compartilhado';
import { useState } from 'react';
import { textos } from '../../textos/pt-BR.ts';
import { GraficoDeRelacao } from './GraficoDeRelacao.tsx';
import estilos from './Continuidade.module.css';

const t = textos.continuidade.relacoes;

function normalizar(texto: string): string {
  return texto.trim().toLocaleLowerCase('pt-BR');
}

function listarPersonagensDasRelacoes(relacoes: readonly RelacaoCalculada[]): string[] {
  const vistos = new Map<string, string>();
  for (const r of relacoes) {
    for (const nome of r.entre) {
      const limpo = nome.trim();
      const chave = normalizar(limpo);
      if (limpo && !vistos.has(chave)) vistos.set(chave, limpo);
    }
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Aba Relações do Painel da história (05_interface.md, 7.5). */
export function PainelRelacoes({ relacoes }: { relacoes: readonly RelacaoCalculada[] }) {
  const [filtroPersonagem, setFiltroPersonagem] = useState('');

  if (relacoes.length === 0) {
    return (
      <div className={estilos.vazio}>
        <h2>{t.vazioTitulo}</h2>
        <p className={estilos.legenda}>{t.vazioTexto}</p>
      </div>
    );
  }

  const personagens = listarPersonagensDasRelacoes(relacoes);
  const filtroChave = normalizar(filtroPersonagem);
  const filtradas = filtroChave
    ? relacoes.filter(
        (r) => normalizar(r.entre[0]) === filtroChave || normalizar(r.entre[1]) === filtroChave,
      )
    : relacoes;

  return (
    <div className={estilos.secaoPainel}>
      {relacoes.length > 1 && personagens.length > 2 ? (
        <div className={estilos.barraFiltro}>
          <label className={estilos.campoInline}>
            <span className={estilos.rotulo}>{t.filtrarPersonagem}</span>
            <select
              className={estilos.select}
              value={filtroPersonagem}
              onChange={(e) => setFiltroPersonagem(e.target.value)}
            >
              <option value="">{t.todosPersonagens}</option>
              {personagens.map((nome) => (
                <option key={nome} value={nome}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      {filtradas.length === 0 ? (
        <p className={estilos.legenda}>{t.nenhumaNoFiltro}</p>
      ) : (
        <div className={estilos.gradeRelacoes}>
          {filtradas.map((relacao) => (
            <GraficoDeRelacao
              key={`${normalizar(relacao.entre[0])}||${normalizar(relacao.entre[1])}`}
              relacao={relacao}
            />
          ))}
        </div>
      )}
    </div>
  );
}
