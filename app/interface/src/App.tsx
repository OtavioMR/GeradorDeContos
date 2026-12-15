import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { ProvedorDeAvisos } from './componentes/Aviso.tsx';
import { ProvedorDeDicas } from './componentes/Dica.tsx';
import { ProvedorDeEventos } from './dados/eventos.tsx';
import { rotas } from './rotas.tsx';
import { ProvedorDeTema } from './tema/ProvedorDeTema.tsx';

const roteador = createBrowserRouter(rotas);

export function App() {
  const [cliente] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 } },
      }),
  );

  return (
    <QueryClientProvider client={cliente}>
      <ProvedorDeEventos>
        <ProvedorDeTema>
          <ProvedorDeDicas delayDuration={300}>
            <ProvedorDeAvisos>
              <RouterProvider router={roteador} />
            </ProvedorDeAvisos>
          </ProvedorDeDicas>
        </ProvedorDeTema>
      </ProvedorDeEventos>
    </QueryClientProvider>
  );
}
