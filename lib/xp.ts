export type XPEvent = {
  tool: string;
  amount?: number;
};

const STORAGE_KEY = 'igdth_xp';
let memoryXP = 0; // fallback when localStorage unusable
let storageBlocked = false;
// Queue to defer synchronous storage + event work (helps Safari stability)
let xpQueue: XPEvent[] = [];
let queueScheduled = false;

function processQueue(){
  queueScheduled = false;
  if(!xpQueue.length) return;
  const batch = xpQueue.splice(0, xpQueue.length);
  // process sequentially but collapse storage writes until end
  let totalAdded = 0;
  for(const ev of batch){
    totalAdded += (ev.amount ?? 10);
  }
  // Apply combined XP once
  _applyXP({ tool: batch[batch.length-1].tool, amount: totalAdded });
  // Emit individual deltas after combined write for UI granularity except first already emitted inside _applyXP
  if(batch.length>1){
    for(let i=0;i<batch.length-1;i++){
      // Extra events with original per-event delta but same final xp value already stored
      events.emit('xp-update', { xp: getXP(), delta: (batch[i].amount ?? 10) });
    }
  }
}

function scheduleQueue(){
  if(queueScheduled) return; queueScheduled = true;
  // Use setTimeout to yield; requestIdleCallback may not be available everywhere.
  setTimeout(processQueue, 0);
}

export function getXP(): number {
  if (typeof window === 'undefined') return 0;
  if (storageBlocked) return memoryXP;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseInt(raw, 10) : 0;
  } catch {
    storageBlocked = true;
    return memoryXP;
  }
}

import { events } from './events';

function _applyXP(event: XPEvent): number {
  if (typeof window === 'undefined') return 0;
  const current = getXP();
  const amount = event.amount ?? 10;
  const next = current + amount;
  if (storageBlocked) {
    memoryXP = next;
  } else {
    try { localStorage.setItem(STORAGE_KEY, String(next)); }
    catch {
      storageBlocked = true; memoryXP = next;
    }
    try {
      const useKey='igdth_tool_uses';
      const raw=localStorage.getItem(useKey);
      const map = raw? JSON.parse(raw):{};
      map['/tools/'+event.tool.replace(/^[\/]+/,'')] = (map['/tools/'+event.tool.replace(/^[\/]+/,'')]||0)+1;
      localStorage.setItem(useKey, JSON.stringify(map));
    } catch {}
  }
  events.emit('xp-update', { xp: next, delta: amount });
  return next;
}

export function addXP(event: XPEvent): number {
  if (typeof window === 'undefined') return 0;
  xpQueue.push(event);
  scheduleQueue();
  // Return projected xp (approx) without guaranteeing flush yet
  return getXP() + (event.amount ?? 10);
}

export function resetXP() {
  if (typeof window === 'undefined') return;
  if (storageBlocked) { memoryXP = 0; }
  else {
    try { localStorage.setItem(STORAGE_KEY, '0'); }
    catch { storageBlocked = true; memoryXP = 0; }
  }
  events.emit('xp-update', { xp: 0, delta: 0 });
}
