import type { IdDoModelo, Provedor } from './esquemas/comuns.ts';

/** Catálogo das IAs que o app conhece (04_ia.md, seção 2). A tela mostra só o nome. */
export interface ModeloDeIA {
  id: IdDoModelo;
  nome: string;
  provedor: Provedor;
  /** O que vai para o programa (`--model`). Vazio na IA de teste. */
  modelo: string;
  cota: string;
  indicacao: string;
  /** Só aparece no desenvolvimento. */
  soNoDesenvolvimento?: boolean;
}

export const MODELOS: readonly ModeloDeIA[] = [
  {
    id: 'claude-sonnet',
    nome: 'Claude Sonnet',
    provedor: 'claude',
    modelo: 'sonnet',
    cota: 'Plano Pro',
    indicacao: 'Padrão para escrita e planejamento',
  },
  {
    id: 'claude-haiku',
    nome: 'Claude Haiku',
    provedor: 'claude',
    modelo: 'haiku',
    cota: 'Plano Pro',
    indicacao: 'Tarefas leves: sugestões e títulos',
  },
  {
    id: 'claude-opus',
    nome: 'Claude Opus',
    provedor: 'claude',
    modelo: 'opus',
    cota: 'Plano Pro',
    indicacao: 'Opcional para bíblia e revisão. Gasta bem mais cota',
  },
  {
    id: 'agy-claude-sonnet',
    nome: 'Claude Sonnet (Antigravity)',
    provedor: 'agy',
    modelo: 'claude-sonnet-5-5-medium',
    cota: 'Antigravity, cota do Claude',
    indicacao: 'Reserva quando o plano Pro acabar',
  },
  {
    id: 'agy-gemini-carbon',
    nome: 'Gemini Carbon',
    provedor: 'agy',
    modelo: 'gemini-4-carbon-medium',
    cota: 'Antigravity, cota do Gemini',
    indicacao: 'Escrita alternativa',
  },
  {
    id: 'agy-gemini-neon',
    nome: 'Gemini Neon',
    provedor: 'agy',
    modelo: 'gemini-4-neon-medium',
    cota: 'Antigravity, cota do Gemini',
    indicacao: 'A testar: pode ser mais rápido',
  },
  {
    id: 'falso',
    nome: 'IA de teste',
    provedor: 'falso',
    modelo: '',
    cota: 'Nenhuma',
    indicacao: 'Só no desenvolvimento',
    soNoDesenvolvimento: true,
  },
];

export function modeloPorId(id: IdDoModelo): ModeloDeIA | undefined {
  return MODELOS.find((modelo) => modelo.id === id);
}
