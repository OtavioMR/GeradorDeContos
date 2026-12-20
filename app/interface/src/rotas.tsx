import type { RouteObject } from 'react-router';
import { VisaoGeral } from './telas/historia/VisaoGeral.tsx';
import { Biblia } from './telas/biblia/Biblia.tsx';
import { Mapa } from './telas/mapa/Mapa.tsx';
import { Continuidade } from './telas/continuidade/Continuidade.tsx';
import { AppLayout } from './layout/AppLayout.tsx';
import { Atividade } from './telas/atividade/Atividade.tsx';
import { Configuracoes } from './telas/configuracoes/Configuracoes.tsx';
import { Biblioteca } from './telas/biblioteca/Biblioteca.tsx';
import { Capitulo } from './telas/capitulo/Capitulo.tsx';
import { Versoes } from './telas/capitulo/Versoes.tsx';
import { BoasVindas } from './telas/boasVindas/BoasVindas.tsx';
import { Gosto } from './telas/gosto/Gosto.tsx';
import { NaoEncontrada } from './telas/naoEncontrada/NaoEncontrada.tsx';
import { NovoConto } from './telas/novoConto/NovoConto.tsx';
import { Ficha } from './telas/personagens/Ficha.tsx';
import { Galeria } from './telas/personagens/Galeria.tsx';

/** Cada tela tem endereço próprio (05_interface.md, seção 4). As telas das próximas etapas entram aqui. */
export const rotas: RouteObject[] = [
  // A primeira execução ocupa a janela inteira, sem o menu lateral.
  { path: '/boas-vindas', element: <BoasVindas /> },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Biblioteca /> },
      { path: 'nova/conto/:id?', element: <NovoConto /> },
      { path: 'nova/serie/:id?', element: <NovoConto tipo="serie" /> },
      { path: 'historia/:id', element: <VisaoGeral /> },
      { path: 'historia/:id/biblia', element: <Biblia /> },
      { path: 'historia/:id/mapa', element: <Mapa /> },
      { path: 'historia/:id/continuidade', element: <Continuidade /> },
      { path: 'historia/:id/capitulo/:n', element: <Capitulo /> },
      { path: 'historia/:id/capitulo/:n/versoes', element: <Versoes /> },
      { path: 'historia/:id/elenco/:personagemId', element: <Ficha /> },
      { path: 'personagens', element: <Galeria /> },
      { path: 'personagens/:personagemId', element: <Ficha /> },
      { path: 'gosto', element: <Gosto /> },
      { path: 'atividade', element: <Atividade /> },
      { path: 'configuracoes', element: <Configuracoes /> },
      { path: 'configuracoes/:aba', element: <Configuracoes /> },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
];
