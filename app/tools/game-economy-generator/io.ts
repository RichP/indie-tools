import { LS_KEYS } from './constants';
import { exportJSON, exportCSV } from './exporters';
import type { EconNode, EconEdge } from './types';

export type Scenario = { nodes: EconNode[]; edges: EconEdge[] };

export function saveScenario(data: Scenario){
  try { localStorage.setItem(LS_KEYS.model, JSON.stringify(data)); } catch(_){}
}

export function loadScenario(): Scenario | null {
  try { const raw = localStorage.getItem(LS_KEYS.model); if(!raw) return null; const s = JSON.parse(raw); if(s?.nodes && s?.edges) return s as Scenario; } catch(_){}
  return null;
}

export function exportScenarioJSON(data: Scenario){
  exportJSON(data);
}

export function exportHistoryCSV(history: Array<{t:number; stocks: Record<string,number>}> , stockIds: string[], filename='economy.csv'){
  const header = ['t', ...stockIds].join(',');
  const rows = history.map(h=> [h.t, ...stockIds.map(id=> h.stocks[id]??0)].join(','));
  exportCSV([header, ...rows], filename);
}

// Share link helpers (hash-based)
export function buildShareHash(data: Scenario): string {
  try{
    const json = JSON.stringify(data);
    const enc = btoa(unescape(encodeURIComponent(json)));
    return `#econ=${enc}`;
  }catch{ return ''; }
}

export function parseShareHash(hash: string): Scenario | null {
  try{
    if(!hash || !hash.startsWith('#econ=')) return null;
    const enc = hash.slice(6);
    const json = decodeURIComponent(escape(atob(enc)));
    const data = JSON.parse(json);
    if(data?.nodes && data?.edges) return data as Scenario;
  }catch{}
  return null;
}
