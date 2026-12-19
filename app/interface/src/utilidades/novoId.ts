const LETRAS = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Um id de 8 caracteres (letras minúsculas e números), como os do resto do app. */
export function novoId(): string {
  const sorteio = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(sorteio, (valor) => LETRAS[valor % LETRAS.length]).join('');
}
