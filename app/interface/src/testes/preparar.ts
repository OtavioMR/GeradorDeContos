import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.innerHTML = '';
  document.documentElement.setAttribute('data-tema', 'escuro');
});

// O jsdom não tem matchMedia. Os testes podem trocar o resultado com `definirMidia`.
const consultasLigadas = new Set<string>();
const ouvintes = new Map<string, Set<() => void>>();

export function definirMidia(consulta: string, ligada: boolean): void {
  if (ligada) consultasLigadas.add(consulta);
  else consultasLigadas.delete(consulta);
  ouvintes.get(consulta)?.forEach((ouvinte) => ouvinte());
}

window.matchMedia = ((consulta: string) => ({
  get matches() {
    return consultasLigadas.has(consulta);
  },
  media: consulta,
  addEventListener: (_tipo: string, ouvinte: () => void) => {
    const conjunto = ouvintes.get(consulta) ?? new Set();
    conjunto.add(ouvinte);
    ouvintes.set(consulta, conjunto);
  },
  removeEventListener: (_tipo: string, ouvinte: () => void) =>
    ouvintes.get(consulta)?.delete(ouvinte),
})) as unknown as typeof window.matchMedia;

// O Radix usa isto para medir elementos.
class ObservadorFalso {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ObservadorFalso);
window.HTMLElement.prototype.scrollIntoView = () => {};
// O jsdom não abre <dialog>.
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
