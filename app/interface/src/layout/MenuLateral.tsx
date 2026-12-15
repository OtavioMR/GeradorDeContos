import { Library, Menu, Moon, Sun, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router';
import { BotaoIcone } from '../componentes/BotaoIcone.tsx';
import { Dica } from '../componentes/Dica.tsx';
import { Marca } from '../componentes/Marca.tsx';
import { useTema } from '../tema/ProvedorDeTema.tsx';
import { textos } from '../textos/pt-BR.ts';
import { useConsultaDeMidia } from '../utilidades/useConsultaDeMidia.ts';
import estilos from './MenuLateral.module.css';

const TAMANHO_DO_ICONE = 17;
const TRACO = 1.5;

/** Entre 640 e 899 px o menu fica só com ícones, e cada item ganha uma dica. */
const CONSULTA_DO_MENU_RECOLHIDO = '(min-width: 640px) and (max-width: 899px)';

function ItemDeMenu({ para, icone, rotulo }: { para: string; icone: ReactNode; rotulo: string }) {
  const recolhido = useConsultaDeMidia(CONSULTA_DO_MENU_RECOLHIDO);
  const item = (
    <NavLink to={para} end className={estilos.item}>
      {icone}
      <span className={estilos.rotulo}>{rotulo}</span>
    </NavLink>
  );
  return recolhido ? <Dica texto={rotulo}>{item}</Dica> : item;
}

function BotaoDeTema() {
  const { aplicado, alternar } = useTema();
  const recolhido = useConsultaDeMidia(CONSULTA_DO_MENU_RECOLHIDO);
  const paraClaro = aplicado === 'escuro';
  const rotulo = paraClaro ? textos.tema.paraOClaro : textos.tema.paraOEscuro;
  const Icone = paraClaro ? Sun : Moon;
  const botao = (
    <button
      type="button"
      className={estilos.item}
      onClick={alternar}
      aria-label={paraClaro ? textos.tema.trocarParaOClaro : textos.tema.trocarParaOEscuro}
      aria-keyshortcuts="Control+Shift+L"
    >
      <Icone size={TAMANHO_DO_ICONE} strokeWidth={TRACO} aria-hidden="true" />
      <span className={estilos.rotulo}>{rotulo}</span>
    </button>
  );
  return recolhido ? <Dica texto={rotulo}>{botao}</Dica> : botao;
}

/** O menu lateral: marca, áreas do app e a troca de tema. Só mostra o que já funciona. */
export function MenuLateral() {
  const [aberto, setAberto] = useState(false);
  const recolhido = useConsultaDeMidia(CONSULTA_DO_MENU_RECOLHIDO);

  return (
    <nav className={estilos.menu} aria-label={textos.menu.rotulo} data-aberto={aberto}>
      <div className={estilos.topo}>
        <Marca compacta={recolhido} />
        <span className={estilos.soNaJanelaEstreita}>
          <BotaoIcone
            rotulo={aberto ? textos.menu.fechar : textos.menu.abrir}
            icone={
              aberto ? <X size={18} strokeWidth={TRACO} /> : <Menu size={18} strokeWidth={TRACO} />
            }
            aria-expanded={aberto}
            aria-controls="itens-do-menu"
            onClick={() => setAberto((anterior) => !anterior)}
          />
        </span>
      </div>
      <div
        id="itens-do-menu"
        className={estilos.itens}
        onClick={() => setAberto(false)}
        role="presentation"
      >
        <ItemDeMenu
          para="/"
          icone={<Library size={TAMANHO_DO_ICONE} strokeWidth={TRACO} aria-hidden="true" />}
          rotulo={textos.menu.biblioteca}
        />
        <div className={estilos.espaco} />
        <BotaoDeTema />
      </div>
    </nav>
  );
}
