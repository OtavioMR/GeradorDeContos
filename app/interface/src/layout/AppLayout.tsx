import { WifiOff } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { Faixa } from '../componentes/Faixa.tsx';
import { useConfig } from '../dados/consultas.ts';
import { useEventos } from '../dados/eventos.tsx';
import { textos } from '../textos/pt-BR.ts';
import estilos from './AppLayout.module.css';
import { AvisoDeSegundoPlano } from './AvisoDeSegundoPlano.tsx';
import { BuscaRapida } from './BuscaRapida.tsx';
import { MenuLateral } from './MenuLateral.tsx';

/** A janela: menu lateral à esquerda e a tela à direita (05_interface.md, seção 3). */
export function AppLayout() {
  const { conectado } = useEventos();
  const { pathname } = useLocation();
  const primeiraVez = useRef(true);
  const config = useConfig();

  // Ao trocar de tela, o foco vai para o título (acessibilidade, 05_interface.md, 8.7).
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    document.querySelector<HTMLElement>('main h1')?.focus();
  }, [pathname]);

  // Pasta de dados nova: tudo começa pelas boas-vindas. Enquanto a configuração carrega, a tela
  // aparece normalmente (só a primeira execução da vida tem esse instante).
  if (config.data && config.data.boasVindasConcluidaEm === undefined) {
    return <Navigate to="/boas-vindas" replace />;
  }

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
        <AvisoDeSegundoPlano />
        <Outlet />
      </main>
      <BuscaRapida />
    </div>
  );
}
