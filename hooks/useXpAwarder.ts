import { useRef } from 'react';
import { addXP } from '@/lib/xp';

type AwardFn = (key: string, amount?: number, cooldownMs?: number) => boolean;

export default function useXpAwarder(tool: string): AwardFn {
  const lastRef = useRef<Record<string, number>>({});

  const persist = () => {
    try { sessionStorage.setItem('xp_award_times', JSON.stringify(lastRef.current)); } catch {}
  };

  // Load once
  if (Object.keys(lastRef.current).length === 0) {
    try {
      const raw = sessionStorage.getItem('xp_award_times');
      lastRef.current = raw ? (JSON.parse(raw) || {}) : {};
    } catch {}
  }

  return (key: string, amount = 1, cooldownMs = 30000) => {
    const now = Date.now();
    const namespaced = `${tool}:${key}`;
    const last = lastRef.current[namespaced] || 0;
    if (now - last < cooldownMs) return false;
    lastRef.current[namespaced] = now;
    persist();
    try { addXP({ tool, amount }); } catch {}
    return true;
  };
}
