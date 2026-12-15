// Fontes locais (sem Google Fonts): só os pesos usados, e só o alfabeto latino (cobre o português)
import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/im-fell-english/latin-400-italic.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-400-italic.css';
import '@fontsource/alegreya/latin-500.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';

import './estilo/tokens.css';
import './estilo/temas.css';
import './estilo/tipografia.css';
import './estilo/base.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Não achei o elemento #raiz da página.');

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
