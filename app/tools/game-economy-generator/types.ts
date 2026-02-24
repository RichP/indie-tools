export type EconNodeType = 'income' | 'expense' | 'modifier' | 'stock' | 'process';
export type EconNode = {
  id: string;
  type: EconNodeType;
  name: string;
  value: number;
  freq?: number;
  desc?: string;
  modKind?: 'percent' | 'diminish';
  k?: number;
  inNeed?: number; // units needed from each input per trigger
  outGive?: number; // units produced to each output per trigger
  x: number; y: number;
  color?: string;
};
export type EconEdge = { id: string; from: string; to: string; weight: number; label?: string };
export type BadgeId = 'first-run' | 'balanced-100' | 'surplus-500' | 'deficit-500' | 'loop-30s';

export const NODE_W = 120;
export const NODE_H = 48;
