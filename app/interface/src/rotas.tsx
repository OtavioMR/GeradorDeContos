import type { RouteObject } from 'react-router';
import { AppLayout } from './layout/AppLayout.tsx';
import { Biblioteca } from './telas/biblioteca/Biblioteca.tsx';
import { NaoEncontrada } from './telas/naoEncontrada/NaoEncontrada.tsx';

/** Cada tela tem endereço próprio (05_interface.md, seção 4). As telas das próximas etapas entram aqui. */
export const rotas: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Biblioteca /> },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
];
