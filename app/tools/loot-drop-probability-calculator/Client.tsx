"use client";
import { useState, useRef, useEffect, useCallback } from 'react';
import InfoPopover from '@/components/InfoPopover';
import useXpAwarder from '@/hooks/useXpAwarder';
import { encodeCfgToHash, decodeCfgFromHash } from '@/lib/hashcfg';
import useHashConfig from '@/hooks/useHashConfig';
import useCopy from '@/hooks/useCopy';
import Button from '@/components/ui/Button';
import Panel from '@/components/ui/Panel';
import Toggle from '@/components/ui/Toggle';
import { Table, THead, TR, TH, TD } from '@/components/ui/Table';

interface Item { name: string; weight: number; locked?: boolean; eligible?: boolean; target?: boolean; pool?: string; }

export default function Client() {
  const award = useXpAwarder('loot-drop-probability-calculator');
  const { setHash } = useHashConfig<any>(applyConfig);
  const loadedRef = useRef(false);
  const [items, setItems] = useState<Item[]>([
    { name: 'Common', weight: 70 },
    { name: 'Rare', weight: 25 },
    { name: 'Epic', weight: 5 },
  ]);
  const [trials, setTrials] = useState(1000);
  const [triesN, setTriesN] = useState(10);
  const [seed, setSeed] = useState<string>('');
  const [targetOddsPct, setTargetOddsPct] = useState<number>(90);
  const [picksPerRoll, setPicksPerRoll] = useState(1);
  const [withoutReplacement, setWithoutReplacement] = useState(false);
  const [pityMisses, setPityMisses] = useState(0);
  const [sortKey, setSortKey] = useState<'index'|'name'|'weight'|'chance'>('index');
  const [sortDir, setSortDir] = useState<'asc'|'desc'>('asc');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string|null>(null);
  const [poolOrder, setPoolOrder] = useState<string[]>(['A','B']);
  const [useComposition, setUseComposition] = useState(false);
  const [composition, setComposition] = useState<Record<string, number>>({ A: 1 });
  const [importMode, setImportMode] = useState<'items'|'config'>('items');
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<null | { counts: number[]; chiSquare:number; maxDiff:number; expected:number[]; observed:number[]; pValue:number; totalDraws:number; ciLow:number[]; ciHigh:number[]; kl:number; hell:number }>(null);
  const [ciMethod, setCiMethod] = useState<'normal'|'wilson'>('wilson');
  const [ciLevel, setCiLevel] = useState<90|95|99>(95);
  const [moePct, setMoePct] = useState(1);
  const [scenarioA, setScenarioA] = useState<{ nameMap: Record<string, number> }|null>(null);
  const [useWorker, setUseWorker] = useState(true);
  const [groupFilter, setGroupFilter] = useState('');
  const [groupOnlyEligible, setGroupOnlyEligible] = useState(false);
  const [groupOnlyTarget, setGroupOnlyTarget] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const chartRef = useRef<HTMLCanvasElement|null>(null);
  const total = items.reduce((a,b)=> a + b.weight, 0);
  const { copied: copiedJson, copy: copyJson } = useCopy(900);
  // Helpers to create/apply full config object
  function makeConfig(){
    return {
      version: 1,
      items,
      settings: {
        trials, triesN, seed, picksPerRoll, withoutReplacement, pityMisses,
        sortKey, sortDir, targetOddsPct, useComposition, poolOrder, composition
      }
    };
  }
  function applyConfig(cfg: any){
    if(!cfg || typeof cfg!=='object') return;
    if(Array.isArray(cfg.items)){
      const parsedItems: Item[] = cfg.items.map((o:any)=> ({ name: String(o.name||''), weight: Number(o.weight)||0, eligible: !!o.eligible, locked: !!o.locked, target: !!o.target, pool: o.pool? String(o.pool): undefined }));
      if(parsedItems.every(p=> !!p.name)) setItems(parsedItems);
    }
    const s = cfg.settings||{};
    if(typeof s.trials==='number') setTrials(Math.max(10, Math.min(200000, Math.floor(s.trials))));
    if(typeof s.triesN==='number') setTriesN(Math.max(1, Math.floor(s.triesN)));
    if(typeof s.seed==='string') setSeed(s.seed);
    if(typeof s.picksPerRoll==='number') setPicksPerRoll(Math.max(1, Math.floor(s.picksPerRoll)));
    if(typeof s.withoutReplacement==='boolean') setWithoutReplacement(!!s.withoutReplacement);
    if(typeof s.pityMisses==='number') setPityMisses(Math.max(0, Math.floor(s.pityMisses)));
    if(typeof s.sortKey==='string' && ['index','name','weight','chance'].includes(s.sortKey)) setSortKey(s.sortKey);
    if(typeof s.sortDir==='string' && ['asc','desc'].includes(s.sortDir)) setSortDir(s.sortDir);
    if(typeof s.targetOddsPct==='number') setTargetOddsPct(Math.max(0.01, Math.min(99.999, s.targetOddsPct)));
    if(Array.isArray(s.poolOrder)) setPoolOrder(s.poolOrder.map((x:any)=> String(x)));
    if(typeof s.useComposition==='boolean') setUseComposition(!!s.useComposition);
    if(s.composition && typeof s.composition==='object'){
      const next: Record<string, number> = {}; for(const [k,v] of Object.entries(s.composition)) next[String(k)] = Number(v)||0; setComposition(next);
    }
  }
  // Using shared hash helpers
  function updateItem(i: number, patch: Partial<Item>) { setItems(items.map((it, idx)=> idx===i ? { ...it, ...patch } : it)); }
  function addItem() { setItems([...items, { name: 'New', weight: 1, pool: poolOrder[0] }]); award('add_item', 1, 15000); }
  function removeItem(i:number){ setItems(items.filter((_,idx)=> idx!==i)); }
  function normalizeWeights(){ if(total<=0) return; const scaled = items.map(it=> ({ ...it, weight: +(it.weight * 100 / total).toFixed(4) })); setItems(scaled); }
  function applyTemplate(t:string){
    if(t==='classic'){ setItems([{name:'Common',weight:70},{name:'Rare',weight:20},{name:'Epic',weight:8},{name:'Legendary',weight:2}]); }
    else if(t==='uniform4'){ setItems([{name:'A',weight:25},{name:'B',weight:25},{name:'C',weight:25},{name:'D',weight:25}]); }
    else if(t==='gacha'){ setItems([{name:'R',weight:80},{name:'SR',weight:15},{name:'SSR',weight:4},{name:'UR',weight:1}]); }
    else if(t==='arpg'){ setItems([{name:'Common',weight:75},{name:'Rare',weight:20},{name:'Epic',weight:4},{name:'Legendary',weight:1}]); }
    else if(t==='tcg'){ setItems([{name:'Common',weight:70},{name:'Rare',weight:25},{name:'Epic',weight:5}]); }
    else if(t==='banner9x1'){
      setItems([
        {name:'Common',weight:70,pool:'A'},
        {name:'Rare',weight:25,pool:'A'},
        {name:'Epic',weight:5,pool:'B'},
      ]);
      setUseComposition(true);
      setPoolOrder(['A','B']);
      setComposition({ A: 9, B: 1 });
      setPicksPerRoll(10);
    }
  }
  function exportJSON(){
    // Includes flags: eligible, locked, target
    const withChance = items.map(it=> ({ ...it, chance: +(it.weight / total * 100).toFixed(2) }));
    const blob = new Blob([JSON.stringify(withChance, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='loot-table.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  award('export_json', 3, 30000);
  }
  function copyJSON(){
    // Includes flags: eligible, locked, target
    const withChance = items.map(it=> ({ ...it, chance: +(it.weight / total * 100).toFixed(2) }));
    copyJson(JSON.stringify(withChance));
  award('copy_json', 2, 20000);
  }
  function exportItemsJSON(){
    const itemsOnly = items.map(({ name, weight, eligible, locked, target, pool })=> ({ name, weight, eligible: !!eligible, locked: !!locked, target: !!target, pool }));
    const blob = new Blob([JSON.stringify(itemsOnly, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='loot-items.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  award('export_items', 3, 30000);
  }
  function copyItemsJSON(){
    const itemsOnly = items.map(({ name, weight, eligible, locked, target, pool })=> ({ name, weight, eligible: !!eligible, locked: !!locked, target: !!target, pool }));
    copyJson(JSON.stringify(itemsOnly));
  award('copy_items', 2, 20000);
  }
  function exportConfig(){
    const config = {
      version: 1,
      timestamp: new Date().toISOString(),
      items,
      settings: {
        trials,
        triesN,
        seed,
        picksPerRoll,
        withoutReplacement,
        pityMisses,
        sortKey,
        sortDir,
        targetOddsPct,
        useComposition,
        poolOrder,
        composition,
      }
    };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='loot-config.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  award('export_config', 3, 30000);
  }
  function copyConfig(){
    const config = {
      version: 1,
      timestamp: new Date().toISOString(),
      items,
      settings: {
        trials,
        triesN,
        seed,
        picksPerRoll,
        withoutReplacement,
        pityMisses,
        sortKey,
        sortDir,
        targetOddsPct,
        useComposition,
        poolOrder,
        composition,
      }
    };
    copyJson(JSON.stringify(config));
  award('copy_config', 2, 20000);
  }
  function resetDefaults(){
    setItems([{ name: 'Common', weight: 70 }, { name: 'Rare', weight: 25 }, { name: 'Epic', weight: 5 }]);
    setTrials(1000);
    setTriesN(10);
    setSeed('');
    setPicksPerRoll(1);
    setWithoutReplacement(false);
    setPityMisses(0);
    setSortKey('index');
    setSortDir('asc');
    setShowImport(false);
    setImportText('');
    setImportError(null);
    setResults(null);
    setTargetOddsPct(90);
  setPoolOrder(['A','B']);
  setUseComposition(false);
  setComposition({ A: 1 });
  award('reset', 2, 30000);
  }
  // Load persisted preferences (client-only)
  useEffect(()=>{
    try{
      const w = typeof window!== 'undefined' ? localStorage.getItem('lootcalc_useWorker') : null;
      if(w!==null) setUseWorker(w==='1');
      const h = typeof window!== 'undefined' ? localStorage.getItem('lootcalc_showHelp') : null;
      if(h!==null) setShowHelp(h==='1');
    }catch{}
  },[]);
  // Load full state from URL hash (if present), else from localStorage snapshot
  useEffect(()=>{
    try{
      if(typeof window==='undefined' || loadedRef.current) return;
  const fromHash = decodeCfgFromHash(window.location.hash||'');
      if(fromHash){ applyConfig(fromHash); loadedRef.current = true; return; }
      const snap = localStorage.getItem('lootcalc_state');
      if(snap){ const cfg = JSON.parse(snap); applyConfig(cfg); loadedRef.current = true; }
    }catch{}
  },[]);
  useEffect(()=>{ try{ if(typeof window!=='undefined') localStorage.setItem('lootcalc_useWorker', useWorker? '1':'0'); }catch{} }, [useWorker]);
  useEffect(()=>{ try{ if(typeof window!=='undefined') localStorage.setItem('lootcalc_showHelp', showHelp? '1':'0'); }catch{} }, [showHelp]);
  // Persist snapshot of full state (excluding derived results)
  useEffect(()=>{
    try{
      const cfg = {
        version: 1,
        items,
        settings: {
          trials, triesN, seed, picksPerRoll, withoutReplacement, pityMisses,
          sortKey, sortDir, targetOddsPct, useComposition, poolOrder, composition
        }
      };
      localStorage.setItem('lootcalc_state', JSON.stringify(cfg));
    }catch{}
  }, [items, trials, triesN, seed, picksPerRoll, withoutReplacement, pityMisses, sortKey, sortDir, targetOddsPct, useComposition, poolOrder, composition]);
  const simulate = useCallback(async function(){
    if(total<=0 || trials<=0) return;
    setRunning(true);
    // Use worker when available, else fall back to inline path
    if(useWorker && typeof window !== 'undefined' && typeof Worker !== 'undefined'){
      try{
  const worker = new Worker(new URL('./simWorker.ts', import.meta.url), { type:'module' as any });
        await new Promise<void>((resolve, reject)=>{
          const timer = setTimeout(()=> { try{ worker.terminate(); }catch{} reject(new Error('Worker timeout')); }, 20000);
          worker.onmessage = (ev: MessageEvent)=>{
            clearTimeout(timer);
            const { counts, totalDraws } = ev.data as { counts:number[]; totalDraws:number };
            // Compute expected/observed/CI/metrics using worker counts
            const expectedProb = ((): number[]=>{
              if(useComposition){
                const pools = new Map<string, { total: number }>();
                for(const name of poolOrder){ pools.set(name, { total: 0 }); }
                for(const it of items){ const n = it.pool||poolOrder[0]; if(!pools.has(n)) pools.set(n,{ total:0}); const e=pools.get(n)!; e.total += it.weight; }
                const compTotal = Object.values(composition).reduce((s,v)=> s+(v||0), 0) || 1;
                return items.map((it)=>{ const pn=it.pool||poolOrder[0]; const pt=pools.get(pn)?.total||0; const q=(composition[pn]||0)/compTotal; return pt>0? q*(it.weight/pt):0; });
              } else { return items.map(i=> i.weight/Math.max(1,total)); }
            })();
            const observedProb = counts.map(c=> c/Math.max(1,totalDraws));
            const ciLow:number[] = []; const ciHigh:number[] = []; const z = ciLevel===90? 1.645 : ciLevel===99? 2.576 : 1.96;
            for(let i=0;i<counts.length;i++){
              const p=observedProb[i]; const n=Math.max(1,totalDraws);
              if(ciMethod==='normal'){ const se=Math.sqrt(Math.max(0,p*(1-p))/n); const d=z*se; ciLow.push(Math.max(0,p-d)); ciHigh.push(Math.min(1,p+d)); }
              else { const denom=1+(z*z)/n; const center=p+(z*z)/(2*n); const rad=z*Math.sqrt((p*(1-p))/n+(z*z)/(4*n*n)); ciLow.push(Math.max(0,(center-rad)/denom)); ciHigh.push(Math.min(1,(center+rad)/denom)); }
            }
            let chi=0, maxDiff=0; for(let i=0;i<counts.length;i++){ const expCount = expectedProb[i]*totalDraws; if(expCount>0) chi += ((counts[i]-expCount)**2)/expCount; const d=Math.abs(observedProb[i]-expectedProb[i]); if(d>maxDiff) maxDiff=d; }
            let kl=0, hell2=0; for(let i=0;i<observedProb.length;i++){ const p=observedProb[i], q=expectedProb[i]; if(p>0&&q>0) kl += p*Math.log(p/q); const sr=Math.sqrt(p)-Math.sqrt(q); hell2 += sr*sr; }
            const df = counts.length-1; const pValue = chiSquareCDFComplement(chi, df);
            setResults({ counts, chiSquare:chi, maxDiff, expected: expectedProb, observed: observedProb, pValue, totalDraws, ciLow, ciHigh, kl, hell: Math.min(1, Math.sqrt(hell2)/Math.SQRT2) });
            resolve();
          };
          worker.onerror = (err)=>{ clearTimeout(timer); reject(err); };
          worker.postMessage({ items, trials, seed, picksPerRoll, withoutReplacement, pityMisses, useComposition, poolOrder, composition });
        });
  setRunning(false);
  award('simulate', Math.min(6, Math.max(2, Math.round(trials/1000))), 30000);
        return;
      }catch(err){ /* fall through to inline */ }
    }
    // Inline fallback
    // Use single loop for performance
    const weights = items.map(i=> i.weight);
    const cumulative:number[] = []; let acc=0; for(const w of weights){ acc += w; cumulative.push(acc); }
    // Pools setup
    const pools = new Map<string, { idx: number[]; total: number }>();
    for(const name of poolOrder){ pools.set(name, { idx: [], total: 0 }); }
    for(let i=0;i<items.length;i++){
      const p = (items[i].pool||poolOrder[0]);
      if(!pools.has(p)) pools.set(p, { idx: [], total: 0 });
      const entry = pools.get(p)!; entry.idx.push(i); entry.total += items[i].weight;
    }
    const compSum = Object.entries(composition).reduce((s,[k,v])=> s + (v||0), 0);
    const picksPerRollEff = useComposition? Math.max(0, compSum) : Math.max(1,picksPerRoll);
    const counts = new Array(items.length).fill(0);
    // RNG: seeded LCG when seed provided, else Math.random
    let lcgState = 0;
    const useSeed = seed.trim()!=='';
    if(useSeed){ const s = seed.trim(); let h=2166136261>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=(h*16777619)>>>0; } lcgState = h>>>0; }
    const rnd = useSeed ? (()=> { lcgState = (1664525*lcgState + 1013904223) >>> 0; return lcgState / 4294967296; }) : Math.random;
    const eligibleIdx = items.map((it,idx)=> ({it,idx})).filter(x=> x.it.eligible).map(x=> x.idx);
    const sumEligibleWeight = eligibleIdx.reduce((s,idx)=> s + items[idx].weight, 0);
    const totalDraws = trials * picksPerRollEff;
    function pickOne(excluded:Set<number>|null, poolName?:string){
      if(poolName){
        // Pool-filtered weighted pick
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
          const c = composition[name]||0; if(c<=0) continue;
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
    let expectedProb: number[];
    if(useComposition && picksPerRollEff>0){
      const compTotal = Object.values(composition).reduce((s,v)=> s+(v||0), 0) || 1;
      expectedProb = items.map((it)=>{
        const pName = it.pool || poolOrder[0];
        const pool = pools.get(pName); const poolTotal = pool?.total || 0;
        const qPool = (composition[pName]||0) / compTotal;
        if(poolTotal<=0 || qPool<=0) return 0;
        return qPool * (it.weight / poolTotal);
      });
    } else {
      expectedProb = items.map(i=> i.weight / Math.max(1,total));
    }
    const observedProb = counts.map(c=> c / Math.max(1,totalDraws));
    const ciLow:number[] = []; const ciHigh:number[] = [];
    const z = ciLevel===90? 1.645 : ciLevel===99? 2.576 : 1.96;
    for(let i=0;i<counts.length;i++){
      const p=observedProb[i]; const n=Math.max(1,totalDraws);
      if(ciMethod==='normal'){
        const se=Math.sqrt(Math.max(0,p*(1-p))/n); const d=z*se; ciLow.push(Math.max(0,p-d)); ciHigh.push(Math.min(1,p+d));
      } else {
        const denom = 1 + (z*z)/n; const center = p + (z*z)/(2*n); const rad = z * Math.sqrt( (p*(1-p))/n + (z*z)/(4*n*n) );
        ciLow.push(Math.max(0, (center - rad)/denom)); ciHigh.push(Math.min(1, (center + rad)/denom));
      }
    }
    let chi = 0; let maxDiff = 0;
    for(let i=0;i<counts.length;i++){
      const expCount = expectedProb[i]*totalDraws;
      if(expCount>0) chi += ( (counts[i]-expCount)**2 ) / expCount;
      const diff = Math.abs(observedProb[i]-expectedProb[i]);
      if(diff>maxDiff) maxDiff = diff;
    }
    // Distances
    let kl=0, hell2=0;
    for(let i=0;i<observedProb.length;i++){
      const p=observedProb[i]; const q=expectedProb[i];
      if(p>0 && q>0) kl += p * Math.log(p/q);
      const sr = Math.sqrt(p) - Math.sqrt(q); hell2 += sr*sr;
    }
  // Degrees of freedom k-1
  const df = counts.length - 1;
  const pValue = chiSquareCDFComplement(chi, df);
  setResults({ counts, chiSquare: chi, maxDiff, expected: expectedProb, observed: observedProb, pValue, totalDraws, ciLow, ciHigh, kl, hell: Math.min(1, Math.sqrt(hell2)/Math.SQRT2) });
  award('simulate', Math.min(6, Math.max(2, Math.round(trials/1000))), 30000);
    setRunning(false);
  }, [
    total,
    trials,
    seed,
    picksPerRoll,
    withoutReplacement,
    pityMisses,
    useWorker,
    useComposition,
    // object/array deps that affect simulate
    items,
    poolOrder,
    composition,
    ciLevel,
  ciMethod,
  award,
  ]);
  function exportChart(){
    if(!chartRef.current) return;
    const url = chartRef.current.toDataURL('image/png');
    const a = document.createElement('a'); a.href=url; a.download='loot-distribution.png'; document.body.appendChild(a); a.click(); a.remove();
  award('export_chart', 3, 30000);
  }
  function copyResults(){
    if(!results) return;
    const payload = items.map((it,i)=> ({
      item: it.name,
      weight: it.weight,
      expected: +(results.expected[i]*100).toFixed(3),
      observed: +(results.observed[i]*100).toFixed(3),
      diff: +((results.observed[i]-results.expected[i])*100).toFixed(3),
      count: results.counts[i]
    }));
    copyJson(JSON.stringify({ trials, chiSquare: +results.chiSquare.toFixed(3), maxDiffPercent: +(results.maxDiff*100).toFixed(3), distribution: payload }));
    award('copy_results', 2, 20000);
  }
  function copyLink(){
    try{
      const cfg = makeConfig();
      const u = new URL(window.location.href);
      u.hash = encodeCfgToHash(cfg);
      copyJson(u.toString());
      award('copy_link', 2, 20000);
    }catch{}
  }
  function chiSquareCDFComplement(x:number, k:number){
    // Regularized upper incomplete gamma Q(k/2, x/2)
  function gammaIncompleteUpper(s:number, z:number):number{
      // Series for lower + reflection: use continued fraction for stability (simplified)
      const EPS=1e-8; let sum=1/s; let term=sum; for(let n=1;n<200;n++){ term *= z/(s+n); sum += term; if(term<sum*EPS) break; }
      const lower = Math.pow(z,s)*Math.exp(-z)*sum;
      const gamma = Math.exp(logGamma(s));
      return Math.max(0, Math.min(1, 1 - lower/gamma));
    }
  function logGamma(z:number):number{
      const g=7; const C=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
      if(z<0.5) return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z)) - logGamma(1-z);
      z-=1; let x=C[0]; for(let i=1;i<g+2;i++){ x+=C[i]/(z+i); }
      const t=z+g+0.5; return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(x)-Math.log(z+1);
    }
    return gammaIncompleteUpper(k/2, x/2);
  }

  // Keyboard shortcuts: Cmd+Enter simulate, Cmd+I open import
  useEffect(()=>{
    const handler = (e: KeyboardEvent)=>{
      const target = e.target as HTMLElement | null;
      const tag = (target?.tagName || '').toLowerCase();
      const editing = target?.isContentEditable || tag==='input' || tag==='textarea' || tag==='select';
      if(editing) return;
      if(e.metaKey && e.key === 'Enter'){
        e.preventDefault();
        if(!running) simulate();
      } else if(e.metaKey && (e.key==='i' || e.key==='I')){
        e.preventDefault();
        setShowImport(true);
      } else if(e.metaKey && e.shiftKey && (e.key==='y' || e.key==='Y')){
        e.preventDefault();
        setUseWorker(v=> !v);
      }
    };
    window.addEventListener('keydown', handler);
    return ()=> window.removeEventListener('keydown', handler);
  }, [running, simulate]);

  useEffect(()=>{
    if(!results || !chartRef.current) return;
    const canvas = chartRef.current; const ctx = canvas.getContext('2d'); if(!ctx) return;
  // DPR-aware sizing: use CSS size for layout, scale backing store for crispness
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
  const cssW = canvas.clientWidth || 360;
  const cssH = canvas.clientHeight || 140;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = cssW; const h = cssH;
  const pad = 24; const barW = (w - pad*2) / results.counts.length * 0.6;
    const maxCount = Math.max(...results.counts, 1);
    ctx.font = '10px monospace'; ctx.textBaseline = 'bottom';
    results.counts.forEach((c,i)=>{
      const xCenter = pad + (i+0.5) * ( (w - pad*2) / results.counts.length );
      const barH = (c / maxCount) * (h - pad*2);
      // expected line height
  const expH = (results.expected[i]*results.totalDraws / maxCount) * (h - pad*2);
      // bar
      ctx.fillStyle = '#f5d742';
      ctx.fillRect(xCenter - barW/2, h - pad - barH, barW, barH);
      // expected marker
      ctx.strokeStyle = '#ff7bf2'; ctx.beginPath();
      ctx.moveTo(xCenter - barW/2, h - pad - expH); ctx.lineTo(xCenter + barW/2, h - pad - expH); ctx.stroke();
  // 95% CI whisker
  const p=results.observed[i]; const lo=results.ciLow[i]; const hi=results.ciHigh[i];
  const yLo = h - pad - (lo*results.totalDraws / maxCount) * (h - pad*2);
  const yHi = h - pad - (hi*results.totalDraws / maxCount) * (h - pad*2);
  ctx.strokeStyle = '#a1a1aa'; ctx.beginPath(); ctx.moveTo(xCenter, yLo); ctx.lineTo(xCenter, yHi); ctx.stroke(); ctx.beginPath(); ctx.moveTo(xCenter-4, yLo); ctx.lineTo(xCenter+4, yLo); ctx.stroke(); ctx.beginPath(); ctx.moveTo(xCenter-4, yHi); ctx.lineTo(xCenter+4, yHi); ctx.stroke();
  // label
      ctx.fillStyle = '#ffffff';
      ctx.fillText(items[i].name.slice(0,6), xCenter - barW/2, h - 4);
    });
    // axes
    ctx.strokeStyle = '#888'; ctx.beginPath(); ctx.moveTo(pad, h-pad); ctx.lineTo(w-pad, h-pad); ctx.stroke();
  },[results, items, trials]);
  return (
    <div className="flex flex-col gap-4 hud-panel p-4">
      <h1 className="font-pixel text-retro-accent text-sm">Loot Drop Probability Calculator</h1>
      {/* How-To panel */}
      <Panel
        title={<div className="font-pixel text-[11px] text-white">How to Use</div>}
        actions={<Button size="xs" onClick={()=> setShowHelp(v=> !v)}>{showHelp? 'Hide' : 'Show'}</Button>}
      >
        {showHelp && (
          <div className="mt-2 text-[10px] text-gray-300 space-y-2">
            <div className="text-gray-200">Quick start</div>
            <ul className="list-disc ml-4 space-y-1">
              <li>Add or edit items and their weights (relative odds).</li>
              <li>Optional: assign items to pools and set a composition (picks per pool per roll).</li>
              <li>Set Picks/roll, Without replacement, and Pity as needed.</li>
              <li>Mark some items Eligible (for pity) and Target (for Target Odds/Group odds).</li>
              <li>Click Simulate. Review observed vs expected, CI whiskers, and stats.</li>
              <li>Import/Export items or full config to share setups with your team.</li>
            </ul>
            <div className="text-gray-200">Key terms</div>
            <ul className="list-disc ml-4 space-y-1">
              <li><span className="text-white">Trials</span>: number of rolls. <span className="text-white">Draws</span>: total picks (trials × picks per roll).</li>
              <li><span className="text-white">Picks/roll</span>: independent picks each roll. With composition on, it is the sum of composition values.</li>
              <li><span className="text-white">Composition</span>: per-roll picks split across pools, e.g. 9 from A, 1 from B.</li>
              <li><span className="text-white">Eligible</span>: included in pity guarantee after X miss streaks.</li>
              <li><span className="text-white">Target</span>: shown in Target Odds and Group Odds helper.</li>
              <li><span className="text-white">Lock</span>: only affects sorting (pins row to the top), not odds.</li>
            </ul>
            <div className="text-gray-200">Shortcuts</div>
            <ul className="list-disc ml-4 space-y-1">
              <li>Cmd+Enter: Simulate</li>
              <li>Cmd+I: Import JSON</li>
              <li>Cmd+Shift+Y: Toggle worker</li>
            </ul>
          </div>
        )}
      </Panel>
      <div className="flex flex-wrap items-center gap-2 text-[10px]">
        <label className="flex items-center gap-1 bg-retro-panel border border-gray-700 px-2 py-1" title="Number of independent picks per roll">
          Picks/roll <InfoPopover label="Picks per roll"><div className="space-y-1"><div>How many picks happen each roll.</div><div>If <span className="text-white">composition</span> is on, the sum of pool picks overrides this.</div><div><span className="text-white">Without replacement</span> makes picks in the same roll unique.</div></div></InfoPopover>
          <input type="number" min={1} max={20} value={picksPerRoll} onChange={(e)=> setPicksPerRoll(Math.max(1, parseInt(e.target.value)||1))} className="w-16 bg-retro-panel border border-gray-700 px-1" />
        </label>
        <Toggle
          checked={withoutReplacement}
          onChange={setWithoutReplacement}
          className="bg-retro-panel border border-gray-700 px-2 py-1"
          title="When on, the K picks per roll are unique categories"
          label={<><span>Without replacement</span> <InfoPopover label="Without replacement"><div className="space-y-1"><div>Picks within the same roll cannot select the same item twice.</div><div>Resets on the next roll; does not change per-draw weights.</div></div></InfoPopover></>}
        />
        <label className="flex items-center gap-1 bg-retro-panel border border-gray-700 px-2 py-1" title="Guarantee one eligible item after this many rolls without any eligible hit (0 disables)">
          Pity after <InfoPopover label="Pity">
            <div className="space-y-1">
              <div>Guarantees one <span className="text-white">Eligible</span> item when you miss for this many rolls in a row.</div>
              <div>On trigger, one pick in that roll is replaced by an eligible item (weighted by their weights). Streak resets.</div>
            </div>
          </InfoPopover>
          <input type="number" min={0} max={9999} value={pityMisses} onChange={(e)=> setPityMisses(Math.max(0, parseInt(e.target.value)||0))} className="w-16 bg-retro-panel border border-gray-700 px-1" />
          misses
        </label>
        <label className="flex items-center gap-1 bg-retro-panel border border-gray-700 px-2 py-1" title="Sort displayed rows">
          Sort
          <select value={sortKey} onChange={(e)=> setSortKey(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-1">
            <option value="index">Index</option>
            <option value="name">Name</option>
            <option value="weight">Weight</option>
            <option value="chance">Chance</option>
          </select>
          <select value={sortDir} onChange={(e)=> setSortDir(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-1">
            <option value="asc">Asc</option>
            <option value="desc">Desc</option>
          </select>
        </label>
      </div>
      <table className="text-[10px] w-full max-w-3xl">
        <caption className="text-left mb-1 text-gray-400">Define weighted loot tiers. Weights are relative per pool or overall.</caption>
        <thead>
          <tr>
            <th scope="col" className="text-left" title="Name of loot item or tier">Item</th>
            <th scope="col" className="text-left" title="Optional pool tag; used with composition picks per pool">Pool</th>
            <th scope="col" className="text-left" title="Relative weight within its pool (or global if no pools)">Weight</th>
            <th scope="col" className="text-left" title="Per-draw expected probability based on weights">Chance %</th>
            <th scope="col" className="text-left" title="Probability of getting at least one copy in N independent draws">
              P≥1 in
              <input type="number" min={1} max={100000} value={triesN} onChange={(e)=> setTriesN(Math.max(1, parseInt(e.target.value)||1))} className="w-14 ml-1 bg-retro-panel border border-gray-700 px-1" />
              tries
            </th>
            <th className="text-left" title="Counts toward pity guarantee when you miss for this many rolls">Eligible</th>
            <th className="text-left" title="Pins this row to the top in the table (sorting aid only)">Lock</th>
            <th className="text-left" title="Marks this item for Target Odds and Group Odds helpers">Target</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items
            .map((it,i)=> ({ it, i, chance: (it.weight/Math.max(1,total))*100 }))
            .sort((a,b)=>{ const la=!!a.it.locked; const lb=!!b.it.locked; if(la!==lb) return la? -1:1; const dir=sortDir==='asc'?1:-1; if(sortKey==='index') return (a.i-b.i)*dir; if(sortKey==='name') return a.it.name.localeCompare(b.it.name)*dir; if(sortKey==='weight') return (a.it.weight-b.it.weight)*dir; if(sortKey==='chance') return (a.chance-b.chance)*dir; return 0; })
            .map(({it,i,chance})=>{
            const pDraw = (()=>{
              if(useComposition){
                const poolName = it.pool || poolOrder[0];
                const pool = items.filter(x=> (x.pool||poolOrder[0])===poolName);
                const poolTotal = pool.reduce((s,x)=> s + x.weight, 0);
                const compTotal = Object.values(composition).reduce((s,v)=> s+(v||0), 0) || 1;
                const qPool = (composition[poolName]||0) / compTotal;
                if(poolTotal<=0 || qPool<=0) return 0;
                return qPool * (it.weight / poolTotal);
              } else {
                return (it.weight/Math.max(1,total));
              }
            })();
            const pAny = 1 - Math.pow(1 - pDraw, triesN);
            return (
              <tr key={i} className="odd:bg-gray-800 even:bg-gray-900">
                <td>
                  <input value={it.name} onChange={(e)=> updateItem(i,{ name: e.target.value })} className="bg-retro-panel border border-gray-700 px-2 py-1" />
                </td>
                <td>
                  <input value={it.pool || poolOrder[0]} onChange={(e)=> updateItem(i,{ pool: e.target.value.trim() })} className="bg-retro-panel border border-gray-700 px-2 py-1 w-20" />
                </td>
                <td>
                  <input type="number" min={0} value={it.weight} onChange={(e)=> updateItem(i,{ weight: Math.max(0, parseFloat(e.target.value)||0) })} className={`bg-retro-panel border px-2 py-1 w-20 ${it.weight<0? 'border-red-600' : 'border-gray-700'}`} />
                </td>
                <td>{chance.toFixed(2)}</td>
                <td>{(pAny*100).toFixed(2)}</td>
                
                <td><input type="checkbox" checked={!!it.eligible} onChange={(e)=> updateItem(i,{ eligible: e.target.checked })} /></td>
                <td><input type="checkbox" checked={!!it.locked} onChange={(e)=> updateItem(i,{ locked: e.target.checked })} /></td>
                <td><input type="checkbox" checked={!!it.target} onChange={(e)=> updateItem(i,{ target: e.target.checked })} /></td>
                <td>
                  <Button onClick={()=> removeItem(i)} size="xs" variant="danger">Remove</Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex gap-2 flex-wrap items-center">
        <label className="flex items-center gap-1 text-[10px] font-pixel bg-retro-panel px-2 py-1 border border-gray-700" title="Quick presets to populate items, weights, and sometimes pool composition">
          <span>Template</span> <InfoPopover label="Templates"><div className="space-y-1"><div>Loads example items and weights.</div><div>Some presets also set pools and composition (e.g., 9+1 banner).</div></div></InfoPopover>
          <select className="bg-retro-panel border border-gray-700 px-1" defaultValue="" onChange={(e)=> { applyTemplate(e.target.value); e.currentTarget.value=''; }}>
            <option value="" disabled>Choose…</option>
            <option value="classic">Classic (70/20/8/2)</option>
            <option value="uniform4">Uniform x4</option>
            <option value="gacha">Gacha (80/15/4/1)</option>
            <option value="arpg">ARPG (75/20/4/1)</option>
            <option value="tcg">TCG (70/25/5)</option>
            <option value="banner9x1">Banner 9+1 (Pools A:9, B:1, picks/roll=10)</option>
          </select>
        </label>
  <Button onClick={addItem} variant="primary">Add Item + XP</Button>
  <Button onClick={normalizeWeights} title="Scale weights so total equals 100">Normalize</Button>
  <Button onClick={exportJSON} variant="primary" title="Loot items with flags and derived chance%">Download JSON</Button>
  <Button onClick={copyJSON} variant="primary" title="Loot items with flags and derived chance%">{copiedJson? 'Copied!' : 'Copy JSON'}</Button>
  <Button onClick={exportItemsJSON} title="Items only: name, weight, flags (no chances)">Download Items</Button>
  <Button onClick={copyItemsJSON} title="Items only: name, weight, flags (no chances)">Copy Items</Button>
  <Button onClick={exportConfig} title="Full settings + items (trials, picks/roll, pity, pools, composition, etc)">Download Config</Button>
  <Button onClick={copyConfig} title="Full settings + items (trials, picks/roll, pity, pools, composition, etc)">Copy Config</Button>
  <Button onClick={copyLink} title="Copy a permalink with full config encoded in the URL hash">Copy Link</Button>
        <div className="flex items-center gap-1 text-[10px] font-pixel bg-retro-panel px-2 py-1 border border-gray-700">
          <span>Trials</span> <InfoPopover label="Trials"><div className="space-y-1"><div>Number of rolls to simulate.</div><div>Total <span className="text-white">draws</span> = trials × picks/roll (or composition sum).</div><div>Higher trials reduce variance but take longer.</div></div></InfoPopover>
          <input type="number" min={10} max={200000} step={100} value={trials} onChange={e=> setTrials(parseInt(e.target.value)||1000)} className="w-20 bg-retro-panel border border-gray-700 px-1" />
        </div>
        <div className="flex items-center gap-1 text-[10px] font-pixel bg-retro-panel px-2 py-1 border border-gray-700" title="Use a string to make runs reproducible (seeded RNG)">
          <span>Seed</span> <InfoPopover label="Seed"><div className="space-y-1"><div>Use any string to make results reproducible.</div><div>Clearing the seed uses non-deterministic randomness.</div></div></InfoPopover>
          <input type="text" value={seed} onChange={(e)=> setSeed(e.target.value)} className="w-28 bg-retro-panel border border-gray-700 px-1" placeholder="(optional)" />
        </div>
        <Toggle
          checked={useWorker}
          onChange={setUseWorker}
          className="text-[10px] font-pixel bg-retro-panel px-2 py-1 border border-gray-700"
          title="Run simulation off the main thread for smoother UI while typing/scrolling"
          label="Use worker"
        />
        <Button onClick={()=> setShowImport(true)} title="Paste items or a full config to load settings">Import JSON</Button>
        <Button disabled={running} onClick={simulate} variant="accent2">{running? 'Running...' : 'Simulate'}</Button>
        <Button onClick={resetDefaults}>Reset</Button>
  {results && (
    <>
  <Button onClick={exportChart} variant="primary">Export Chart</Button>
      <InfoPopover label="Chart export">
        <div className="space-y-1">
          <div>Downloads a PNG of the current chart (canvas snapshot).</div>
          <div>Tip: for slides, export and place the PNG. To increase sharpness, scale the canvas CSS size before export.</div>
          <div>SVG export is not available for canvas-based charts.</div>
        </div>
      </InfoPopover>
    </>
  )}
  {results && <Button onClick={copyResults} variant="primary">Copy Results</Button>}
  <Button onClick={()=> setScenarioA({ nameMap: items.reduce((m,it)=> { m[it.name] = (m[it.name]||0) + (total>0? it.weight/total : 0); return m; }, {} as Record<string,number>) })} title="Save current expected distribution as Scenario A">Save A</Button>
  <InfoPopover label="Scenario A">
    <div className="space-y-1">
      <div>Saves the current <span className="text-white">expected</span> distribution by item <span className="text-white">name</span>.</div>
      <div>The Compare panel matches items by name; missing names show 0%. Useful for A/B tweaks.</div>
    </div>
  </InfoPopover>
      </div>
      <div className="text-xs text-gray-400">Total Weight: {total}</div>
      {/* Pools & Composition */}
      <Panel
        title={<div className="font-pixel text-retro-accent">Pools & Composition</div>}
        actions={<InfoPopover label="Composition"><div className="space-y-1"><div>Split each roll into a fixed number of picks per pool (e.g. A:9, B:1).</div><div>Items can be tagged with a pool. Per-draw p for an item is q(pool) × weight / poolTotal.</div><div>The sum of composition values defines <span className="text-white">picks/roll</span>.</div></div></InfoPopover>}
        className="mt-2"
      >
        <div className="flex items-center gap-2">
          <Toggle checked={useComposition} onChange={setUseComposition} className="text-[10px]" title="Turn on to split each roll into picks from specific pools (e.g. 9 from A, 1 from B)" label="Use composition" />
          <div className="text-[10px] text-gray-400">When on, the sum of composition values defines picks/roll and per-draw odds are pool-weighted.</div>
        </div>
        <div className="mt-2 flex items-center gap-2 text-[10px]">
          <label className="flex items-center gap-1" title="Order pools appear in composition and summaries, e.g. A,B,C">
            Pool order
            <input type="text" value={poolOrder.join(',')} onChange={(e)=> {
              const arr = e.target.value.split(',').map(s=> s.trim()).filter(Boolean);
              setPoolOrder(arr.length? arr : ['A']);
              setComposition(c=>{
                const next: Record<string, number> = {}; arr.forEach(k=> { next[k] = c[k]||0; }); return next;
              });
            }} className="w-40 bg-retro-panel border border-gray-700 px-1" />
          </label>
          <div className="flex items-center gap-2">
            {poolOrder.map(name=> (
              <label key={name} className="flex items-center gap-1" title={`Picks from pool ${name} per roll`}>
                {name}
                <input type="number" min={0} value={composition[name]||0} onChange={(e)=> setComposition({ ...composition, [name]: Math.max(0, parseInt(e.target.value)||0) })} className="w-16 bg-retro-panel border border-gray-700 px-1" />
              </label>
            ))}
          </div>
        </div>
        <div className="mt-2 text-[10px]">
          <Table className="max-w-xl">
            <THead>
              <tr><TH>Pool</TH><TH align="right">Weight</TH><TH align="right">Share%</TH><TH align="right">Picks/roll</TH></tr>
            </THead>
            <tbody>
              {poolOrder.map((name)=>{
                const w = items.filter(i=> (i.pool||poolOrder[0])===name).reduce((s,i)=> s+i.weight, 0);
                const share = total>0? (w/total)*100 : 0;
                const picks = useComposition? (composition[name]||0) : 0;
                return (
                  <TR zebra key={name}>
                    <TD>{name}</TD>
                    <TD align="right">{w}</TD>
                    <TD align="right">{share.toFixed(2)}</TD>
                    <TD align="right">{picks}</TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        </div>
      </Panel>
      {results && (
        <div className="flex flex-col gap-3 text-[10px] font-pixel">
          <div className="flex flex-wrap gap-4 items-center">
            <div title="Chi-square goodness-of-fit statistic vs expected distribution">Chi²: {results.chiSquare.toFixed(2)}</div>
            <div title="Probability of observing a Chi² this large or larger if expected is true">p-value: {results.pValue.toExponential(2)}</div>
            <div title="Largest absolute difference between observed and expected per-draw probabilities">Max Diff: {(results.maxDiff*100).toFixed(2)}%</div>
            <div title="Heuristic based on Max Diff">Fairness: {results.maxDiff < 0.03 ? 'Excellent' : results.maxDiff < 0.06 ? 'OK' : 'Needs More Trials'}</div>
            <div title="Total number of picks simulated">Total draws: {results.totalDraws}{picksPerRoll>1 ? ` (${trials}×${picksPerRoll})` : ''}</div>
            <div className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 bg-retro-accent" /> Observed
              <span className="inline-block w-3 h-3 bg-retro-accent2" /> Expected
              <span className="inline-block w-3 h-3 bg-gray-400" /> 95% CI
              <InfoPopover label="Legend">
                <div className="space-y-1">
                  <div><span className="text-retro-accent">Observed</span>: simulated share (bar height).</div>
                  <div><span className="text-retro-accent2">Expected</span>: theoretical share from weights/pools (horizontal line).</div>
                  <div><span className="text-gray-300">95% CI</span>: confidence interval around observed share (whisker).</div>
                </div>
              </InfoPopover>
            </div>
            <div title="Kullback–Leibler divergence D_KL(observed || expected)">KL: {results.kl.toFixed(4)}</div>
            <div title="Hellinger distance between distributions">Hellinger: {results.hell.toFixed(4)}</div>
            <label className="flex items-center gap-1">CI
              <select value={ciMethod} onChange={(e)=> setCiMethod(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-1">
                <option value="wilson">Wilson</option>
                <option value="normal">Normal</option>
              </select>
            </label>
            <label className="flex items-center gap-1">Level
              <select value={ciLevel} onChange={(e)=> setCiLevel(parseInt(e.target.value) as any)} className="bg-retro-panel border border-gray-700 px-1">
                <option value={90}>90%</option>
                <option value={95}>95%</option>
                <option value={99}>99%</option>
              </select>
            </label>
          </div>
          <canvas ref={chartRef} className="bg-black/40 border border-gray-700 w-[360px] h-[140px]" />
          <table className="text-[9px] w-full max-w-lg">
            <thead>
              <tr className="text-gray-400"><th className="text-left">Item</th><th className="text-right">Exp%</th><th className="text-right">Obs%</th><th className="text-right">Diff%</th><th className="text-right">Count</th></tr>
            </thead>
            <tbody>
              {items.map((it,i)=> (
                <tr key={i} className="odd:bg-gray-800 even:bg-gray-900">
                  <td>{it.name}</td>
                  <td className="text-right">{(results.expected[i]*100).toFixed(2)}</td>
                  <td className="text-right">{(results.observed[i]*100).toFixed(2)}</td>
                  <td className="text-right">{((results.observed[i]-results.expected[i])*100).toFixed(2)}</td>
                  <td className="text-right">{results.counts[i]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Panel
        title={<div className="font-pixel text-retro-accent">Precision</div>}
        actions={<InfoPopover label="Precision"><div className="space-y-1"><div>Estimates the draws and rolls needed so each item’s observed share is within ±e% of its expected share, at the chosen confidence level.</div><div>Uses n ≥ z²·p·(1−p)/e² with p from the expected distribution and z from CI level. Approximate; composition affects rolls via picks/roll.</div></div></InfoPopover>}
        className="mt-2"
      >
        <div className="mt-2 flex items-center gap-2 text-[10px]">
          <label className="flex items-center gap-1">e% <InfoPopover label="Margin of error">
              <div className="space-y-1">
                <div>Target half-width of the confidence interval (e.g., 1% means ±1 percentage point).</div>
                <div>Smaller e% requires more trials; typical values: 0.5–2%.</div>
              </div>
            </InfoPopover>
            <input type="number" min={0.01} max={20} step={0.01} value={moePct} onChange={(e)=> setMoePct(Math.max(0.01, Math.min(20, parseFloat(e.target.value)||0)))} className="w-20 bg-retro-panel border border-gray-700 px-1" />
          </label>
          <div className="text-gray-400">n ≥ z²·p·(1−p)/e², where p is each item’s expected per-draw probability.</div>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-[10px]">
          {items.map((it,idx)=>{
            const p = total>0? it.weight/total : 0; const e = Math.max(1e-6, moePct/100); const z = ciLevel===90? 1.645 : ciLevel===99? 2.576 : 1.96;
            const n = Math.ceil((z*z*p*(1-p))/(e*e));
            const rolls = Math.ceil(n/Math.max(1,picksPerRoll));
            return (
              <div key={idx} className="bg-black/40 border border-gray-700 p-2">
                <div className="text-gray-300">{it.name}</div>
                <div><span className="text-gray-400">Draws</span>: <span className="text-white">{isFinite(n)? n: '—'}</span></div>
                <div><span className="text-gray-400">Rolls</span>: <span className="text-white">{isFinite(rolls)? rolls: '—'}</span></div>
              </div>
            );
          })}
        </div>
      </Panel>
      {scenarioA && (
        <Panel
          title={<div className="font-pixel text-retro-accent">Compare vs A</div>}
          actions={<InfoPopover label="Compare vs A"><div className="space-y-1"><div>Compares current expected probabilities vs saved Scenario A <span className="text-white">by item name</span>.</div><div>Items present in only one side are shown with 0% on the missing side.</div><div>Great for evaluating balance changes or composition tweaks.</div></div></InfoPopover>}
          className="mt-2"
        >
          <div className="text-[10px] text-gray-300">Delta in expected probabilities (by name).</div>
          <table className="text-[10px] w-full max-w-xl mt-2">
            <thead><tr className="text-gray-400"><th className="text-left">Item</th><th className="text-right">pA%</th><th className="text-right">pB%</th><th className="text-right">Δ%</th></tr></thead>
            <tbody>
              {Array.from(new Set([...Object.keys(scenarioA.nameMap), ...items.map(i=> i.name)])).map((name)=>{
                const pA = scenarioA.nameMap[name] || 0;
                const pB = total>0? items.filter(i=> i.name===name).reduce((s,i)=> s + i.weight/total, 0) : 0;
                const d = (pB - pA)*100;
                return (
                  <tr key={name} className="odd:bg-gray-800 even:bg-gray-900"><td>{name}</td><td className="text-right">{(pA*100).toFixed(3)}</td><td className="text-right">{(pB*100).toFixed(3)}</td><td className="text-right">{d.toFixed(3)}</td></tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      )}
      <Panel
        title={<div className="font-pixel text-retro-accent">Group Odds</div>}
        actions={<InfoPopover label="Group Odds"><div className="space-y-1"><div>Choose a set of items and see their combined chance.</div><div>Per-draw p sums item probabilities; per-roll p is 1 − (1 − p)^K, using composition if enabled.</div><div>Filters match substrings (case-insensitive). Eligible/Target toggles restrict the set.</div></div></InfoPopover>}
        className="mt-2"
      >
        <div className="text-[10px] text-gray-300">Compute probability for a set of items.</div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
          <label className="flex items-center gap-1">Name filters
            <input type="text" value={groupFilter} onChange={(e)=> setGroupFilter(e.target.value)} className="w-60 bg-retro-panel border border-gray-700 px-1" placeholder="comma separated substrings" />
          </label>
          <Toggle checked={groupOnlyEligible} onChange={setGroupOnlyEligible} className="text-[10px]" label="Eligible only" />
          <Toggle checked={groupOnlyTarget} onChange={setGroupOnlyTarget} className="text-[10px]" label="Target only" />
        </div>
        <div className="text-[10px] text-gray-400 mt-1">Hint: filters match substrings case-insensitively; leave blank to include all.</div>
        <div className="mt-2 text-[10px]">
          {(()=>{
            const needles = groupFilter.split(',').map(s=> s.trim().toLowerCase()).filter(Boolean);
            const poolTotals = new Map<string, number>();
            for(const name of poolOrder){ poolTotals.set(name, 0); }
            for(const it of items){ const pn=it.pool||poolOrder[0]; poolTotals.set(pn, (poolTotals.get(pn)||0) + it.weight); }
            const compTotal = Object.values(composition).reduce((s,v)=> s+(v||0), 0) || 1;
            const matches = items.filter(it=> {
              if(groupOnlyEligible && !it.eligible) return false;
              if(groupOnlyTarget && !it.target) return false;
              if(needles.length===0) return true;
              const name = it.name.toLowerCase();
              return needles.some(n=> name.includes(n));
            });
            const pDraw = matches.reduce((s,it)=>{
              if(useComposition){
                const pn = it.pool || poolOrder[0];
                const pt = poolTotals.get(pn)||0; if(pt<=0) return s;
                const q = (composition[pn]||0)/compTotal; if(q<=0) return s;
                return s + q * (it.weight/pt);
              } else {
                return s + (total>0? it.weight/total : 0);
              }
            }, 0);
            const K = useComposition ? Object.values(composition).reduce((a,b)=> a+(b||0), 0) : Math.max(1, picksPerRoll);
            const pRoll = 1 - Math.pow(1 - Math.max(0, Math.min(1, pDraw)), Math.max(1, K));
            return (
              <div className="bg-black/40 border border-gray-700 p-2">
                <div className="text-gray-300">Matches: <span className="text-white">{matches.length}</span></div>
                <div><span className="text-gray-400">Per-draw p</span>: {(pDraw*100).toFixed(3)}%</div>
                <div><span className="text-gray-400">Per-roll p</span>: {(pRoll*100).toFixed(3)}%</div>
                <div><span className="text-gray-400">Rolls for {targetOddsPct}%</span>: <span className="text-white">{pRoll>0? Math.ceil(Math.log(1 - Math.min(0.999999, Math.max(0.000001, targetOddsPct/100))) / Math.log(1 - pRoll)) : '—'}</span></div>
              </div>
            );
          })()}
        </div>
      </Panel>
      <div className="mt-2 bg-retro-panel border border-gray-700 p-2">
        <div className="flex items-center gap-2">
          <div className="font-pixel text-retro-accent">Target Odds</div>
          <div className="text-[10px] text-gray-300">Approximate rolls needed to reach a desired chance for items marked Target.</div>
        </div>
        <div className="mt-2 flex items-center gap-2 text-[10px]">
          <label className="flex items-center gap-1">Desired chance %
            <input type="number" min={0.01} max={99.999} step={0.01} value={targetOddsPct} onChange={(e)=> setTargetOddsPct(Math.max(0.01, Math.min(99.999, parseFloat(e.target.value)||0)))} className="w-20 bg-retro-panel border border-gray-700 px-1" />
          </label>
          <div className="text-gray-400" title="Per-roll chance assuming independent draws and K picks per roll">Uses p_roll = 1 - (1 - p)^K{withoutReplacement? ' (approx for without replacement)' : ''}</div>
        </div>
        <div className="mt-2 text-[10px] grid grid-cols-3 gap-2">
          {items.filter(it=> it.target).map((it,idx)=>{
            const p = total>0? it.weight/total : 0;
            const K = Math.max(1, picksPerRoll);
            const pRoll = 1 - Math.pow(1 - p, K);
            const desired = Math.min(0.999999, Math.max(0.000001, targetOddsPct/100));
            let rollsNeeded = '—';
            if(pRoll>0){ const n = Math.log(1 - desired) / Math.log(1 - pRoll); rollsNeeded = String(Math.ceil(n)); }
            return (
              <div key={idx} className="bg-black/40 border border-gray-700 p-2">
                <div className="text-gray-300">{it.name}</div>
                <div><span className="text-gray-400">Per-roll p</span>: {(pRoll*100).toFixed(3)}%</div>
                <div><span className="text-gray-400">Rolls for {targetOddsPct}%</span>: <span className="text-white">{rollsNeeded}</span></div>
              </div>
            );
          })}
          {items.filter(it=> it.target).length===0 && (
            <div className="text-gray-400">Mark one or more items as Target to see calculations.</div>
          )}
        </div>
      </div>
      {showImport && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center" onClick={()=> setShowImport(false)}>
          <div className="bg-retro-panel border border-gray-700 p-3 w-[520px]" onClick={(e)=> e.stopPropagation()}>
            <div className="flex items-center justify-between mb-2"><div className="font-pixel text-retro-accent">Import</div><Button size="xs" variant="primary" onClick={()=> setShowImport(false)}>Close</Button></div>
            <div className="flex items-center gap-3 text-[10px] text-gray-300 mb-2">
              <label className="flex items-center gap-1"><input type="radio" name="importMode" checked={importMode==='items'} onChange={()=> setImportMode('items')} /> Items only</label>
              <label className="flex items-center gap-1"><input type="radio" name="importMode" checked={importMode==='config'} onChange={()=> setImportMode('config')} /> Full config (items + settings)</label>
            </div>
            <div className="text-[10px] text-gray-300 mb-1">
              {importMode==='items' ? 'Paste an array of objects with at least name and weight. Optional: eligible, locked, target.' : 'Paste a config with { items: [...], settings: {...} } to restore everything.'}
            </div>
            <textarea value={importText} onChange={(e)=> setImportText(e.target.value)} className="w-full h-40 bg-black/40 border border-gray-700 p-2 text-[10px] font-mono" placeholder='[
  {"name":"Common","weight":70},
  {"name":"Rare","weight":25,"eligible":true},
  {"name":"Epic","weight":5,"eligible":true}
]'></textarea>
            {importError && <div className="text-[10px] text-red-400 mt-1">{importError}</div>}
            <div className="mt-2 flex justify-end gap-2">
              <Button size="xs" onClick={()=> { setImportText(''); setImportError(null); }}>Clear</Button>
              <Button size="xs" variant="primary" onClick={()=> {
                try{
                  const obj = JSON.parse(importText);
                  // Auto-detect if config even when items mode chosen
                  const looksConfig = obj && typeof obj==='object' && Array.isArray(obj.items) && typeof obj.settings==='object';
                  if(importMode==='config' || looksConfig){
                    const cfg = obj;
                    if(!Array.isArray(cfg.items)) throw new Error('config.items must be an array');
                    const parsedItems: Item[] = cfg.items.map((o:any)=> ({ name: String(o.name||''), weight: Number(o.weight)||0, eligible: !!o.eligible, locked: !!o.locked, target: !!o.target, pool: o.pool? String(o.pool): undefined }));
                    if(parsedItems.some(p=> !p.name)) throw new Error('Every item needs a name');
                    setItems(parsedItems);
                    const s = cfg.settings||{};
                    if(typeof s.trials==='number') setTrials(Math.max(10, Math.min(200000, Math.floor(s.trials))));
                    if(typeof s.triesN==='number') setTriesN(Math.max(1, Math.floor(s.triesN)));
                    if(typeof s.seed==='string') setSeed(s.seed);
                    if(typeof s.picksPerRoll==='number') setPicksPerRoll(Math.max(1, Math.floor(s.picksPerRoll)));
                    if(typeof s.withoutReplacement==='boolean') setWithoutReplacement(s.withoutReplacement);
                    if(typeof s.pityMisses==='number') setPityMisses(Math.max(0, Math.floor(s.pityMisses)));
                    if(typeof s.sortKey==='string' && ['index','name','weight','chance'].includes(s.sortKey)) setSortKey(s.sortKey);
                    if(typeof s.sortDir==='string' && ['asc','desc'].includes(s.sortDir)) setSortDir(s.sortDir);
                    if(typeof s.targetOddsPct==='number') setTargetOddsPct(Math.max(0.01, Math.min(99.999, s.targetOddsPct)));
                    if(Array.isArray(s.poolOrder)) setPoolOrder(s.poolOrder.map((x:any)=> String(x)));
                    if(typeof s.useComposition==='boolean') setUseComposition(!!s.useComposition);
                    if(s.composition && typeof s.composition==='object'){
                      const next: Record<string, number> = {};
                      for(const [k,v] of Object.entries(s.composition)) next[String(k)] = Number(v)||0;
                      setComposition(next);
                    }
                    setResults(null);
                    setImportError(null); setShowImport(false);
                  } else {
                    if(!Array.isArray(obj)) throw new Error('Expected an array of items or a full config');
                    const parsed: Item[] = obj.map((o:any)=> ({ name: String(o.name||''), weight: Number(o.weight)||0, eligible: !!o.eligible, locked: !!o.locked, target: !!o.target, pool: o.pool? String(o.pool): undefined }));
                    if(parsed.some(p=> !p.name)) throw new Error('Every item needs a name');
                    setItems(parsed); setImportError(null); setShowImport(false); setResults(null);
                  }
                }catch(err:any){ setImportError(err?.message || 'Invalid JSON'); }
              }}>Import</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
