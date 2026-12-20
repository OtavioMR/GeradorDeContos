import { useEffect, useState, type KeyboardEvent } from 'react';
import { nomeDoPersonagem } from '@gc/compartilhado';
import { useNavigate } from 'react-router';
import { CampoDeTexto } from '../componentes/CampoDeTexto.tsx';
import { Dialogo } from '../componentes/Dialogo.tsx';
import { useHistorias } from '../dados/historias.ts';
import { usePersonagens } from '../dados/personagens.ts';
import { useTema } from '../tema/ProvedorDeTema.tsx';
import { tituloDe } from '../telas/historia/situacao.ts';
import { textos } from '../textos/pt-BR.ts';
import { EVENTO_DE_BUSCA } from './abrirBusca.ts';
import estilos from './BuscaRapida.module.css';

const t = textos.busca;

const semAcento = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** `Ctrl+K` procura histórias, capítulos e ações. Também liga `Ctrl+N` e `Ctrl+,`. */
export function BuscaRapida() {
  const [aberta, setAberta] = useState(false);
  const navegar = useNavigate();

  useEffect(() => {
    const abrir = () => setAberta(true);
    const teclado = (evento: globalThis.KeyboardEvent) => {
      if (!evento.ctrlKey || evento.altKey || evento.shiftKey) return;
      const tecla = evento.key.toLowerCase();
      if (tecla === 'k') setAberta((antes) => !antes);
      else if (tecla === 'n') void navegar('/nova/conto');
      else if (tecla === ',') void navegar('/configuracoes');
      else return;
      evento.preventDefault();
    };
    window.addEventListener(EVENTO_DE_BUSCA, abrir);
    window.addEventListener('keydown', teclado);
    return () => {
      window.removeEventListener(EVENTO_DE_BUSCA, abrir);
      window.removeEventListener('keydown', teclado);
    };
  }, [navegar]);

  return aberta ? <Painel aoFechar={() => setAberta(false)} /> : null;
}

function Painel({ aoFechar }: { aoFechar: () => void }) {
  const [termo, setTermo] = useState('');
  const [marcado, setMarcado] = useState(0);
  const { data: historias = [] } = useHistorias();
  const { data: personagens = [] } = usePersonagens();
  const { alternar } = useTema();
  const navegar = useNavigate();
  const ir = (para: string) => () => void navegar(para);

  const itens = [
    ...historias.map((h) => ({ rotulo: tituloDe(h), fazer: ir(`/historia/${h.id}`) })),
    ...historias
      .filter((h) => h.tipo === 'serie')
      .map((h) => ({ rotulo: t.mapa(tituloDe(h)), fazer: ir(`/historia/${h.id}/mapa`) })),
    ...historias
      .filter((h) => h.tipo === 'serie')
      .map((h) => ({ rotulo: t.painel(tituloDe(h)), fazer: ir(`/historia/${h.id}/continuidade`) })),
    ...historias
      .filter((h) => h.progresso.capitulosEscritos > 0)
      .map((h) => ({ rotulo: t.ler(tituloDe(h)), fazer: ir(`/historia/${h.id}/capitulo/1`) })),
    ...personagens
      .filter((p) => nomeDoPersonagem(p) !== '')
      .map((p) => ({
        rotulo: t.personagem(nomeDoPersonagem(p)),
        fazer: ir(`/personagens/${p.id}`),
      })),
    { rotulo: t.acoes.novo, fazer: ir('/nova/conto') },
    { rotulo: t.acoes.novaSerie, fazer: ir('/nova/serie') },
    { rotulo: t.acoes.novoPersonagem, fazer: ir('/personagens?novo=1') },
    { rotulo: t.acoes.tema, fazer: alternar },
    { rotulo: t.acoes.biblioteca, fazer: ir('/') },
    { rotulo: t.acoes.gosto, fazer: ir('/gosto') },
    { rotulo: t.acoes.configuracoes, fazer: ir('/configuracoes') },
    { rotulo: t.acoes.dados, fazer: ir('/configuracoes/dados') },
  ].filter((item) => semAcento(item.rotulo).includes(semAcento(termo.trim())));
  const atual = Math.min(marcado, itens.length - 1);

  const escolher = (indice: number) => {
    const item = itens[indice];
    if (!item) return;
    aoFechar();
    item.fazer();
  };
  const aoTeclar = (evento: KeyboardEvent) => {
    if (evento.key === 'ArrowDown') setMarcado(Math.min(atual + 1, itens.length - 1));
    else if (evento.key === 'ArrowUp') setMarcado(Math.max(atual - 1, 0));
    else if (evento.key === 'Enter') escolher(atual);
    else return;
    evento.preventDefault();
  };

  return (
    <Dialogo titulo={t.titulo} aoFechar={aoFechar}>
      <CampoDeTexto
        rotulo={t.campo}
        role="combobox"
        aria-expanded="true"
        aria-controls="resultados-da-busca"
        aria-activedescendant={atual >= 0 ? `resultado-${atual}` : undefined}
        autoComplete="off"
        value={termo}
        onChange={(evento) => {
          setTermo(evento.target.value);
          setMarcado(0);
        }}
        onKeyDown={aoTeclar}
      />
      <ul id="resultados-da-busca" role="listbox" aria-label={t.titulo} className={estilos.lista}>
        {itens.map((item, indice) => (
          // O teclado é tratado no campo (padrão "combobox"): o foco não sai dele.
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events
          <li
            key={item.rotulo + indice}
            id={`resultado-${indice}`}
            role="option"
            aria-selected={indice === atual}
            className={estilos.opcao}
            onClick={() => escolher(indice)}
            onMouseMove={() => setMarcado(indice)}
          >
            {item.rotulo}
          </li>
        ))}
      </ul>
      {itens.length === 0 ? <p role="status">{t.nada(termo)}</p> : null}
    </Dialogo>
  );
}
