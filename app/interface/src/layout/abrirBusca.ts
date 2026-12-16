export const EVENTO_DE_BUSCA = 'gc:buscar';

/** Abre a busca rápida de qualquer tela. */
export const abrirBusca = () => window.dispatchEvent(new Event(EVENTO_DE_BUSCA));
