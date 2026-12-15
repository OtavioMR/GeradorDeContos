/** "18h40": a hora de uma data ISO, no relógio do PC. */
export function formatarHora(iso: string | undefined): string {
  if (!iso) return '';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  const hora = String(data.getHours()).padStart(2, '0');
  const minuto = String(data.getMinutes()).padStart(2, '0');
  return `${hora}h${minuto}`;
}

/** "42%": de 0 a 1 para porcentagem inteira, sem passar de 100. */
export function formatarPorcentagem(usado: number): string {
  return `${Math.min(100, Math.max(0, Math.round(usado * 100)))}%`;
}

/** "3 s", "2 min", "1 h 05 min": quanto tempo passou entre duas datas. */
export function formatarDuracao(desde: string | undefined, ate: Date = new Date()): string {
  if (!desde) return '';
  const inicio = new Date(desde).getTime();
  if (Number.isNaN(inicio)) return '';
  const segundos = Math.max(0, Math.round((ate.getTime() - inicio) / 1000));
  if (segundos < 60) return `${segundos} s`;
  const minutos = Math.round(segundos / 60);
  if (minutos < 60) return `${minutos} min`;
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')} min`;
}

/** "hoje", "ontem" ou a data: para a lista de trabalhos recentes. */
export function formatarDia(iso: string | undefined, agora: Date = new Date()): string {
  if (!iso) return '';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const ontem = new Date(agora);
  ontem.setDate(agora.getDate() - 1);
  if (mesmoDia(data, agora)) return 'hoje';
  if (mesmoDia(data, ontem)) return 'ontem';
  return data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
}
