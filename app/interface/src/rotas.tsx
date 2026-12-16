import type { RouteObject } from 'react-router';
import { HistoriaAberta } from './telas/capitulo/HistoriaAberta.tsx';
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
      { path: 'historia/:id', element: <HistoriaAberta /> },
      { path: 'historia/:id/capitulo/:n', element: <Capitulo /> },
      { path: 'historia/:id/capitulo/:n/versoes', element: <Versoes /> },
      { path: 'gosto', element: <Gosto /> },
      { path: 'atividade', element: <Atividade /> },
      { path: 'configuracoes', element: <Configuracoes /> },
      { path: 'configuracoes/:aba', element: <Configuracoes /> },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
];
