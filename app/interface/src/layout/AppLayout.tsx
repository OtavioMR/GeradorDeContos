import { WifiOff } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Faixa } from '../componentes/Faixa.tsx';
import { useEventos } from '../dados/eventos.tsx';
import { textos } from '../textos/pt-BR.ts';
import estilos from './AppLayout.module.css';
import { MenuLateral } from './MenuLateral.tsx';

/** A janela: menu lateral à esquerda e a tela à direita (05_interface.md, seção 3). */
export function AppLayout() {
  const { conectado } = useEventos();
  const { pathname } = useLocation();
  const primeiraVez = useRef(true);

  // Ao trocar de tela, o foco vai para o título (acessibilidade, 05_interface.md, 8.7).
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    document.querySelector<HTMLElement>('main h1')?.focus();
  }, [pathname]);

  return (
    <div className={estilos.janela}>
      <a className={estilos.pular} href="#conteudo">
        {textos.menu.pularParaOConteudo}
      </a>
      <MenuLateral />
      <main id="conteudo" className={estilos.conteudo}>
        {conectado ? null : (
          <Faixa
            tom="alerta"
            titulo={textos.conexao.perdida}
            icone={<WifiOff size={18} strokeWidth={1.5} aria-hidden="true" />}
          >
            {textos.conexao.ajuda}
          </Faixa>
        )}
        <Outlet />
      </main>
    </div>
  );
}
