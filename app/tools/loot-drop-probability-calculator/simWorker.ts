// Web Worker for loot simulation counts only
// Receives: { items, trials, seed, picksPerRoll, withoutReplacement, pityMisses, useComposition, poolOrder, composition }
// Returns: { counts, totalDraws }

export interface ItemLite { name: string; weight: number; eligible?: boolean; pool?: string }

self.onmessage = (e: MessageEvent) => {
  const { items, trials, seed, picksPerRoll, withoutReplacement, pityMisses, useComposition, poolOrder, composition } = e.data as {
    items: ItemLite[], trials: number, seed: string, picksPerRoll: number, withoutReplacement: boolean, pityMisses: number,
    useComposition: boolean, poolOrder: string[], composition: Record<string, number>
  };
  const totalWeight = items.reduce((s,i)=> s+i.weight, 0);
  if (totalWeight <= 0 || trials <= 0) { (self as any).postMessage({ counts: new Array(items.length).fill(0), totalDraws: 0 }); return; }
  const weights = items.map(i=> i.weight);
  const cumulative:number[] = []; let acc=0; for(const w of weights){ acc += w; cumulative.push(acc); }

  // Seeded RNG (same LCG and hash as UI)
  let lcgState = 0; const useSeed = (seed||'').trim()!=='';
  if(useSeed){ const s = (seed as string).trim(); let h=2166136261>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=(h*16777619)>>>0; } lcgState = h>>>0; }
  const rnd = useSeed ? (()=> { lcgState = (1664525*lcgState + 1013904223) >>> 0; return lcgState / 4294967296; }) : Math.random;

  // Pools
  const pools = new Map<string, { idx: number[]; total: number }>();
  for(const n of poolOrder){ pools.set(n, { idx: [], total: 0 }); }
  for(let i=0;i<items.length;i++){
    const p = (items[i].pool||poolOrder[0]); if(!pools.has(p)) pools.set(p, { idx: [], total: 0 });
    const entry = pools.get(p)!; entry.idx.push(i); entry.total += items[i].weight;
  }
  const compSum = Object.entries(composition||{}).reduce((s,[,v])=> s + (v||0), 0);
  const picksPerRollEff = useComposition? Math.max(0, compSum) : Math.max(1, picksPerRoll);
  const totalDraws = trials * picksPerRollEff;

  const counts = new Array(items.length).fill(0);
  const eligibleIdx = items.map((it,idx)=> ({it,idx})).filter(x=> x.it.eligible).map(x=> x.idx);
  const sumEligibleWeight = eligibleIdx.reduce((s,idx)=> s + items[idx].weight, 0);

  function pickOne(excluded:Set<number>|null, poolName?:string){
    if(poolName){
      const pool = pools.get(poolName);
      if(!pool || pool.idx.length===0 || pool.total<=0) return -1;
      let tot=0; for(const i of pool.idx){ if(!excluded || !excluded.has(i)) tot += items[i].weight; }
      if(tot<=0) return -1; let r = rnd()*tot; for(const i of pool.idx){ const w = (!excluded || !excluded.has(i))? items[i].weight : 0; if(w<=0) continue; if(r<w) return i; r-=w; }
      return -1;
    }
    if(!excluded || excluded.size===0){ const r = rnd()*acc; let i=0; while(cumulative[i]<r) i++; return i; }
    let tot=0; const wts:number[]=[]; for(let i=0;i<items.length;i++){ const w=excluded.has(i)?0:items[i].weight; wts.push(w); tot+=w; }
    if(tot<=0) return -1; let r=rnd()*tot; for(let i=0;i<wts.length;i++){ if(wts[i]<=0) continue; if(r<wts[i]) return i; r-=wts[i]; } return wts.findIndex(w=> w>0);
  }

  let missStreak = 0;
  for(let t=0;t<trials;t++){
    let hitEligible=false; const excluded = withoutReplacement? new Set<number>() : null; const picksThisRoll:number[] = [];
    if(useComposition && picksPerRollEff>0){
      for(const name of poolOrder){
        const c = (composition||{})[name]||0; if(c<=0) continue;
        for(let k=0;k<c;k++){
          const idx = pickOne(excluded, name);
          if(idx>=0){ counts[idx]++; picksThisRoll.push(idx); if(excluded) excluded.add(idx); if(eligibleIdx.includes(idx)) hitEligible=true; }
        }
      }
    } else {
      for(let k=0;k<Math.max(1,picksPerRoll);k++){
        const idx = pickOne(excluded);
        if(idx>=0){ counts[idx]++; picksThisRoll.push(idx); if(excluded) excluded.add(idx); if(eligibleIdx.includes(idx)) hitEligible=true; }
      }
    }
    if(!hitEligible){
      missStreak++;
      if(pityMisses>0 && missStreak>=pityMisses && eligibleIdx.length>0){
        missStreak = 0;
        let replaceIdx = picksThisRoll.find((pi)=> !eligibleIdx.includes(pi));
        if(replaceIdx===undefined){ replaceIdx = picksThisRoll[0]; }
        if(replaceIdx!==undefined && replaceIdx>=0){ counts[replaceIdx] = Math.max(0, counts[replaceIdx]-1); }
        let forced = eligibleIdx[0];
        if(sumEligibleWeight>0){ let r=rnd()*sumEligibleWeight; for(const ei of eligibleIdx){ const w=items[ei].weight; if(r<w){ forced=ei; break; } r-=w; } }
        counts[forced]++;
      }
    } else {
      missStreak = 0;
    }
  }
  (self as any).postMessage({ counts, totalDraws });
};
