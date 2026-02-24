"use client";
import { exportCSV as exportCSVHelper, exportJSON as exportJSONLocal, buildItemsCSV, buildTiersCSV, buildStationsCSV, buildRecipesCSV, buildRecipeInputsCSV, buildRecipeOutputsCSV, buildStationUsageCSV, buildFlowsCSV, buildCSVPackZip, zipFiles, buildMaterialsCSV } from './exporters';
import { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import Tabs from '@/components/ui/Tabs';
import Accordion, { AccordionSection } from '@/components/ui/Accordion';
import Menu, { MenuItem, MenuSeparator } from '@/components/ui/Menu';
import InfoPopover from '@/components/InfoPopover';
import { PRESETS_META, getPreset } from './presets';
import { solveScenario } from './solver';
import { buildShareHash, parseShareHash } from './io';
import { LS_ACTIVE_TAB, LS_ALT_EXCLUDE, LS_ALT_INCLUDE, LS_ALT_OBJECTIVE, LS_RATE_UNIT, LS_DENSITY } from './constants';
import type { Item, Recipe, Station, Tier, ScenarioV2, Issue } from './types';
import AlternatesControls from './components/AlternatesControls';
import FlowsList from './components/FlowsList';
import OptimizationPanel from './components/OptimizationPanel';
import SensitivityPanel from './components/SensitivityPanel';
import ValidationPanel from './components/ValidationPanel';
import GraphPanel from './components/GraphPanel';
import RecipesPanel from './components/RecipesPanel';
import { usePlannerShortcuts } from './hooks/usePlannerShortcuts';

// local constants/types removed in favor of shared modules

export default function Client(){
  const [activeTab, setActiveTab] = useState<'plan'|'data'|'analyze'>('data');
  const [gsDismissed, setGsDismissed] = useState(false);
  const [selectedNode, setSelectedNode] = useState<null | { itemId:string; tier:string; name:string }>(null);
  const [showCmd, setShowCmd] = useState(false);
  const [density, setDensity] = useState<'compact'|'comfortable'>(typeof window!=='undefined' ? ((localStorage.getItem(LS_DENSITY) as any) || 'comfortable') : 'comfortable');
  const [items, setItems] = useState<Item[]>([
    { id: 'wood', name: 'Wood' },
    { id: 'stone', name: 'Stone' },
    { id: 'pick', name: 'Pickaxe' },
  ]);
  const [recipes, setRecipes] = useState<Recipe[]>([
    { id: 'r_pick', name:'Craft Pick', stationId:'workshop', outputs: [{ item:'pick', qty:1, tier:'normal' }], inputs: [ { item:'wood', qty:2, tier:'normal' }, { item:'stone', qty:3, tier:'normal' } ], timeSec: 60, machines: 1, enabled:true }
  ]);
  const [tiers, setTiers] = useState<Tier[]>([
    { id:'normal', name:'Normal', priceFactor:1 },
    { id:'rare', name:'Rare', priceFactor:1.5 },
    { id:'epic', name:'Epic', priceFactor:3 },
  ]);
  const [stations, setStations] = useState<Station[]>([
    { id:'workshop', name:'Workshop', speedBonusPct:0 },
  ]);
  const [target, setTarget] = useState('pick');
  const [targetTier, setTargetTier] = useState('normal');
  const [mode, setMode] = useState<'qty'|'rate'>('qty');
  const [targetQty, setTargetQty] = useState(1);
  const [targetRate, setTargetRate] = useState(1); // items per minute
  const [rateUnit, setRateUnit] = useState<'perMin'|'perSec'>('perMin');
  const [presetSel, setPresetSel] = useState<string>('');
  const [showPresetHelp, setShowPresetHelp] = useState(false);
  const [showTemplate, setShowTemplate] = useState(false);
  const [recipeFilter, setRecipeFilter] = useState('');
  const recipeFilterInputRef = useRef<HTMLInputElement>(null);
  const [altObjective, setAltObjective] = useState<'priority'|'fastest'|'cheapest'>('priority');
  const [altIncludeTags, setAltIncludeTags] = useState('');
  const [altExcludeTags, setAltExcludeTags] = useState('');
  const [showActiveChainOnly, setShowActiveChainOnly] = useState(false);
  const [altLocks, setAltLocks] = useState<Record<string,string>>({});
  const itemsBlockRef = useRef<HTMLDivElement>(null);
  const tiersBlockRef = useRef<HTMLDivElement>(null);
  const stationsBlockRef = useRef<HTMLDivElement>(null);
  const recipesBlockRef = useRef<HTMLDivElement>(null);
  const graphWrapRef = useRef<HTMLDivElement>(null);
  const [nodeHover, setNodeHover] = useState<null | { x:number; y:number; text:string }>(null);

  const [optObjective, setOptObjective] = useState<'minCost'|'minStationTime'|'minPower'>('minCost');
  const [optUseGlobalTags, setOptUseGlobalTags] = useState(true);
  const [optIncludeTags, setOptIncludeTags] = useState('');
  const [optExcludeTags, setOptExcludeTags] = useState('');
  const [optStationCaps, setOptStationCaps] = useState<Record<string, number|undefined>>({});
  const [optAutoAllocate, setOptAutoAllocate] = useState(true);
  const [optWarnings, setOptWarnings] = useState<string[]>([]);

  const [sensPct, setSensPct] = useState<number>(10);
  const [sensVaryTimes, setSensVaryTimes] = useState<boolean>(true);
  const [sensVarySkills, setSensVarySkills] = useState<boolean>(true);
  const [sensResult, setSensResult] = useState<null | {
    baseline: { totalMachines:number; perStation: Record<string, number>; overCaps: Array<{ stationId:string; used:number; cap:number }> };
    down: { totalMachines:number; perStation: Record<string, number>; overCaps: Array<{ stationId:string; used:number; cap:number }> };
    up: { totalMachines:number; perStation: Record<string, number>; overCaps: Array<{ stationId:string; used:number; cap:number }> };
  }>(null);

  // Load persisted preferences
  useEffect(()=>{
    if(typeof window==='undefined') return;
    try{
      const tab = localStorage.getItem(LS_ACTIVE_TAB);
      if(tab==='plan' || tab==='data' || tab==='analyze') setActiveTab(tab as any);
      const ru = localStorage.getItem(LS_RATE_UNIT);
      if(ru==='perMin' || ru==='perSec') setRateUnit(ru as any);
      const ao = localStorage.getItem(LS_ALT_OBJECTIVE);
      if(ao==='priority' || ao==='fastest' || ao==='cheapest') setAltObjective(ao as any);
      const ai = localStorage.getItem(LS_ALT_INCLUDE);
      if(ai!=null) setAltIncludeTags(ai);
      const ae = localStorage.getItem(LS_ALT_EXCLUDE);
      if(ae!=null) setAltExcludeTags(ae);
      const gsd = localStorage.getItem('craft_gs_dismissed');
      if(gsd==='1') setGsDismissed(true);
    }catch{}
  },[]);

  // Persist preferences
  useEffect(()=>{ if(typeof window==='undefined') return; try{ localStorage.setItem(LS_RATE_UNIT, rateUnit); }catch{} }, [rateUnit]);
  useEffect(()=>{ if(typeof window==='undefined') return; try{ localStorage.setItem(LS_ALT_OBJECTIVE, altObjective); }catch{} }, [altObjective]);
  useEffect(()=>{ if(typeof window==='undefined') return; try{ localStorage.setItem(LS_ALT_INCLUDE, altIncludeTags); }catch{} }, [altIncludeTags]);
  useEffect(()=>{ if(typeof window==='undefined') return; try{ localStorage.setItem(LS_ALT_EXCLUDE, altExcludeTags); }catch{} }, [altExcludeTags]);
  useEffect(()=>{ if(typeof window==='undefined') return; try{ localStorage.setItem(LS_ACTIVE_TAB, activeTab); }catch{} }, [activeTab]);
  useEffect(()=>{ if(typeof window==='undefined') return; try{ localStorage.setItem(LS_DENSITY, density); }catch{} }, [density]);
  const dismissGS = ()=> { setGsDismissed(true); try{ localStorage.setItem('craft_gs_dismissed','1'); }catch{} };

  // Keyboard shortcuts are defined after runOptimization

  const getRecipeFor = useCallback((itemId:string, tierId?:string): Recipe | undefined => {
    const t = tierId || 'normal';
    const lockKey = `${itemId}@${t}`;
    const lockedId = altLocks[lockKey];
    if(lockedId){
      const rr = recipes.find(r=> r.id===lockedId);
      if(rr && rr.outputs.some(o=> o.item===itemId && (o.tier||'normal')===t)) return rr;
    }
    let candidates = recipes.filter(r=> r.enabled!==false && r.outputs.some(o=> o.item===itemId && (o.tier||'normal')===t));
    if(candidates.length<=1) return candidates[0];
    const include = altIncludeTags.split(',').map(s=> s.trim()).filter(Boolean);
    const exclude = altExcludeTags.split(',').map(s=> s.trim()).filter(Boolean);
    if(include.length) candidates = candidates.filter(r=> include.every(tag=> (r.tags||[]).includes(tag)));
    if(exclude.length) candidates = candidates.filter(r=> exclude.every(tag=> !(r.tags||[]).includes(tag)));
    if(candidates.length<=1) return candidates[0];
    if(altObjective==='priority') return candidates.sort((a,b)=> (b.priority||0) - (a.priority||0))[0];
    if(altObjective==='fastest'){
      const perSec = (r:Recipe)=>{
        const out = r.outputs.find(o=> o.item===itemId && (o.tier||'normal')===t);
        const expected = Math.max(1e-6, (out?.qty||0) * Math.max(0, Math.min(1, out?.chance ?? 1)));
        const station = stations.find(s=> s.id===r.stationId);
        const effTime = (r.timeSec||60) * Math.max(0.1, 1 - (station?.speedBonusPct||0)/100);
        return expected / Math.max(1e-6, effTime);
      };
      return candidates.sort((a,b)=> perSec(b) - perSec(a))[0];
    }
    // cheapest by input cost per expected output
    const costPerUnit = (r:Recipe)=>{
      const out = r.outputs.find(o=> o.item===itemId && (o.tier||'normal')===t);
      const expected = Math.max(1e-6, (out?.qty||0) * Math.max(0, Math.min(1, out?.chance ?? 1)));
      const sum = r.inputs.reduce((acc, inp)=>{
        const it = items.find(i=> i.id===inp.item); const tr = tiers.find(x=> x.id===(inp.tier||'normal'));
        const price = (it?.basePrice||0) * (tr?.priceFactor||1);
        return acc + price * inp.qty;
      }, 0);
      return sum / expected;
    };
    return candidates.sort((a,b)=> costPerUnit(a) - costPerUnit(b))[0];
  }, [recipes, items, tiers, stations, altObjective, altIncludeTags, altExcludeTags, altLocks]);

  function exportJSON(){ const data:ScenarioV2={ version:2, items, recipes, tiers, stations, altLocks }; exportJSONLocal(data); }
  function importJSON(ev: React.ChangeEvent<HTMLInputElement>){ const file=ev.target.files?.[0]; if(!file) return; const reader=new FileReader(); reader.onload=e=>{ try{ const data=JSON.parse(String(e.target?.result||'')); if(data.version===2){ setItems(data.items||[]); setRecipes(data.recipes||[]); setTiers(data.tiers||tiers); setStations(data.stations||stations); setAltLocks(data.altLocks||{}); } else if(data.version===1 || (data.items && data.recipes)){ const recs: Recipe[] = (data.recipes||[]).map((r:any)=> ({ id:r.id, name:r.name, stationId: undefined, outputs:[{ item: r.output, qty:r.qty||1, tier:'normal' }], inputs:(r.inputs||[]).map((i:any)=> ({ item:i.item, qty:i.qty, tier:'normal' })), timeSec:r.timeSec||60, machines:r.machines||1, enabled: r.enabled!==false })); setItems((data.items||[]).map((it:any)=> ({ id:it.id, name:it.name, basePrice: it.basePrice }))); setRecipes(recs); setTiers(tiers); setStations(stations); setAltLocks({}); } }catch{} }; reader.readAsText(file); ev.target.value=''; }
  function validateV2(s:any): s is ScenarioV2 { return s && s.version===2 && Array.isArray(s.items) && Array.isArray(s.recipes) && Array.isArray(s.tiers) && Array.isArray(s.stations); }
  function applyScenario(s:ScenarioV2, mode:'replace'|'merge'='replace'){
    if(mode==='replace'){
      setItems(s.items); setRecipes(s.recipes); setTiers(s.tiers); setStations(s.stations); setAltLocks(s.altLocks||{});
      const last = (s.recipes||[])[(s.recipes||[]).length-1];
      const out = last?.outputs?.[0];
      if(out){ setTarget(out.item); setTargetTier(out.tier||'normal'); }
      return;
    }
    setItems(prev=> { const map=new Map(prev.map(x=> [x.id,x] as const)); s.items.forEach(x=> map.set(x.id, x)); return Array.from(map.values()); });
    setTiers(prev=> { const map=new Map(prev.map(x=> [x.id,x] as const)); s.tiers.forEach(x=> map.set(x.id, x)); return Array.from(map.values()); });
    setStations(prev=> { const map=new Map(prev.map(x=> [x.id,x] as const)); s.stations.forEach(x=> map.set(x.id, x)); return Array.from(map.values()); });
    setRecipes(prev=> { const map=new Map(prev.map(x=> [x.id,x] as const)); s.recipes.forEach(x=> map.set(x.id, x)); return Array.from(map.values()); });
    setAltLocks(prev=> ({ ...prev, ...(s.altLocks||{}) }));
  }
  async function loadPresetFromUrl(){ const url=prompt('Enter preset URL (JSON)'); if(!url) return; try{ const res=await fetch(url); const s=await res.json(); if(validateV2(s)) applyScenario(s, 'replace'); else alert('Invalid preset schema (need version 2).'); }catch{ alert('Failed to load preset URL.'); } }
  function copyShareLink(){ try{ const s:ScenarioV2={ version:2, items, recipes, tiers, stations, altLocks }; const hash=buildShareHash(s); const url=`${location.origin}/tools/crafting-planner${hash}`; navigator.clipboard?.writeText(url); }catch{} }
  useEffect(()=>{ if(typeof window==='undefined') return; const data = parseShareHash(window.location.hash); if(data) applyScenario(data,'replace'); }, []);

  // CSV Exports
  function exportMaterialsCSV(){ const csv = buildMaterialsCSV(plan as any, items, tiers, mode, rateUnit); exportCSVHelper(csv.split('\n'), 'materials.csv'); }
  function exportFlowsCSV(){
    const csv = buildFlowsCSV(flows as any, items, tiers, rateUnit);
    exportCSVHelper(csv.split('\n'), 'flows.csv');
  }
  // ZIP Pack Export
  async function exportCSVPackZip(){
    await buildCSVPackZip({ items, tiers, stations, recipes, flows: mode==='rate'? (flows as any) : undefined, rateUnit });
  }

  // Full CSV Pack Exports
  function exportItemsCSV(){
  exportCSVHelper(buildItemsCSV(items).split('\n'), 'Items.csv');
  }
  function exportTiersCSV(){
  exportCSVHelper(buildTiersCSV(tiers).split('\n'), 'Tiers.csv');
  }
  function exportStationsCSV(){
  exportCSVHelper(buildStationsCSV(stations).split('\n'), 'Stations.csv');
  }
  function exportRecipesCSV(){
    exportCSVHelper(buildRecipesCSV(recipes).split('\n'), 'Recipes.csv');
  }
  function exportRecipeInputsCSV(){
  exportCSVHelper(buildRecipeInputsCSV(recipes).split('\n'), 'RecipeInputs.csv');
  }
  function exportRecipeOutputsCSV(){
  exportCSVHelper(buildRecipeOutputsCSV(recipes).split('\n'), 'RecipeOutputs.csv');
  }

  // Station usage CSV (based on current machines)
  function exportStationUsageCSV(){
    exportCSVHelper(buildStationUsageCSV(stations, recipes).split('\n'), 'StationUsage.csv');
  }

  // JSON Pack ZIP
  async function exportJSONPackZip(){
    try{
      const files: Array<{ name:string; content:string }> = [];
      const scenario: ScenarioV2 = { version:2, items, recipes, tiers, stations, altLocks } as any;
      files.push({ name:'Scenario.json', content: JSON.stringify(scenario, null, 2) });
      if(mode==='rate'){
        const header = ['fromId','fromTier','toId','toTier','rate_per_min'];
        const rows = flows.map(f=> [f.from, f.fromTier||'', f.to, f.toTier||'', (rateUnit==='perMin'? f.rate : f.rate/60).toFixed(4)]);
        const csv = [header, ...rows].map(r=> r.map(v=> `"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n');
        files.push({ name:'Flows.csv', content: csv });
      }
      await zipFiles(files, 'CraftingPlanner_JSON.zip');
    }catch{}
  }

  const plan = useMemo(()=>{
    // compute required base materials via DFS
    const needs = new Map<string, number>(); // key: id@tier
    const key = (id:string,tier?:string)=> `${id}@${tier||'normal'}`;
    const produce = (itemId:string, qty:number, tierId?:string)=>{
      const r = getRecipeFor(itemId, tierId);
      if(!r){
        const k = key(itemId, tierId);
        needs.set(k, (needs.get(k)||0)+qty);
        return;
      }
  const out = r.outputs.find(o=> o.item===itemId && (o.tier||'normal')===(tierId||'normal'))!;
  const expected = Math.max(1e-6, out.qty * Math.max(0, Math.min(1, out.chance ?? 1)));
  const batches = Math.ceil(qty / expected);
      r.inputs.forEach(inp=> produce(inp.item, inp.qty * batches, inp.tier||'normal'));
    };
    if(mode==='qty') produce(target, targetQty, targetTier);
    else {
      // Convert rate/min target to per-minute base material rates via ratios
      const needRate = new Map<string, number>();
      const need = (itemId:string, ratePerMin:number, tierId?:string)=>{
        const r = getRecipeFor(itemId, tierId);
        if(!r){ const k=key(itemId,tierId); needRate.set(k, (needRate.get(k)||0)+ratePerMin); return; }
  const out = r.outputs.find(o=> o.item===itemId && (o.tier||'normal')===(tierId||'normal'))!;
  const expected = Math.max(1e-6, out.qty * Math.max(0, Math.min(1, out.chance ?? 1)));
  const factor = ratePerMin / expected;
        r.inputs.forEach(inp=> need(inp.item, inp.qty * factor, inp.tier||'normal'));
      };
      const rate = rateUnit==='perMin' ? targetRate : targetRate*60;
      need(target, rate, targetTier);
      for(const [kid,qty] of needRate){ needs.set(kid, qty); }
    }
    return Array.from(needs.entries()).map(([kid, qty])=> { const [id,tier]=kid.split('@'); return ({ id, tier, qty, name: items.find(i=> i.id===id)?.name || id }); });
  }, [items, target, targetQty, mode, targetRate, targetTier, getRecipeFor, rateUnit]);

  // Throughput capacities and bottlenecks
  const analysis = useMemo(()=>{
    if(mode!=='rate') return { bottlenecks: [] as string[], capacities:{} as Record<string, number> };
    // compute required cycles per minute per recipe for the chain
    const reqCycles = new Map<string, number>();
    const need = (itemId:string, ratePerMin:number, tierId?:string)=>{
      const r = getRecipeFor(itemId, tierId); if(!r) return;
      const out = r.outputs.find(o=> o.item===itemId && (o.tier||'normal')===(tierId||'normal'))!;
      const cycles = ratePerMin / Math.max(1e-6, out.qty);
      reqCycles.set(r.id, (reqCycles.get(r.id)||0)+cycles);
      r.inputs.forEach(inp=> need(inp.item, inp.qty * cycles, inp.tier||'normal'));
    };
  const rate = rateUnit==='perMin' ? targetRate : targetRate*60;
  need(target, rate, targetTier);
    const capacities: Record<string, number> = {};
    const bottlenecks: string[] = [];
    recipes.forEach(r=>{
      const station = stations.find(s=> s.id===r.stationId);
      const speedBonus = (station?.speedBonusPct||0)/100;
      const effTime = (r.timeSec||60) * Math.max(0.1, 1 - speedBonus);
      const cps = (r.machines||1) * (60 / Math.max(1e-6, effTime));
      capacities[r.id] = cps;
      const req = reqCycles.get(r.id)||0; if(req>cps+1e-9) bottlenecks.push(r.id);
    });
    return { bottlenecks, capacities };
  }, [recipes, stations, target, targetRate, mode, targetTier, getRecipeFor, rateUnit]);

  // Build a simple Sankey-like flow list from target downward (rate mode only)
  const flows = useMemo(()=>{
    if(mode!=='rate') return [] as Array<{ from:string; to:string; rate:number; fromTier?:string; toTier?:string }>;
    const list: Array<{ from:string; to:string; rate:number; fromTier?:string; toTier?:string }> = [];
    const walk = (itemId:string, ratePerMin:number, tierId?:string)=>{
      const r = getRecipeFor(itemId, tierId); if(!r) return;
  const outNode = r.outputs.find(o=> o.item===itemId && (o.tier||'normal')===(tierId||'normal'));
  const outQty = Math.max(1e-6, (outNode?.qty||1) * Math.max(0, Math.min(1, outNode?.chance ?? 1)));
  r.inputs.forEach(inp=> { const ir = (inp.qty / outQty) * ratePerMin; list.push({ from: inp.item, to: itemId, rate: ir, fromTier: inp.tier||'normal', toTier: tierId||'normal' }); walk(inp.item, ir, inp.tier||'normal'); });
    };
  const rate = rateUnit==='perMin' ? targetRate : targetRate*60;
  walk(target, rate, targetTier);
    return list;
  }, [target, targetRate, mode, targetTier, getRecipeFor, rateUnit]);

  

  // Dependency graph (structure) and edge rates for thickness
  const depGraph = useMemo(()=>{
    type GNode = { key:string; itemId:string; tier:string; name:string; depth:number };
    const nodes = new Map<string, GNode>();
    const edges: Array<{ from:string; to:string }>=[]; // keys are id@tier
    const visit = (itemId:string, tierId?:string, depth:number=0)=>{
      const key = `${itemId}@${tierId||'normal'}`;
      const existing = nodes.get(key);
      const name = items.find(i=> i.id===itemId)?.name || itemId;
      if(!existing || depth>existing.depth){ nodes.set(key, { key, itemId, tier: tierId||'normal', name, depth }); }
      const r = getRecipeFor(itemId, tierId); if(!r) return;
      r.inputs.forEach(inp=>{
        const fromKey = `${inp.item}@${inp.tier||'normal'}`;
        edges.push({ from: fromKey, to: key });
        visit(inp.item, inp.tier||'normal', depth+1);
      });
    };
    visit(target, targetTier, 0);
    return { nodes: Array.from(nodes.values()), edges };
  }, [items, target, targetTier, getRecipeFor]);

  const edgeRates = useMemo(()=>{
    const m = new Map<string, number>();
    for(const f of flows){ const k = `${f.from}@${f.fromTier||'normal'}->${f.to}@${f.toTier||'normal'}`; m.set(k, (m.get(k)||0) + f.rate); }
    return m;
  }, [flows]);

  const getCandidatesFor = useCallback((itemId:string, tierId:string)=>{
    let candidates = recipes.filter(r=> r.enabled!==false && r.outputs.some(o=> o.item===itemId && (o.tier||'normal')===tierId));
    const include = altIncludeTags.split(',').map(s=> s.trim()).filter(Boolean);
    const exclude = altExcludeTags.split(',').map(s=> s.trim()).filter(Boolean);
    if(include.length) candidates = candidates.filter(r=> include.every(tag=> (r.tags||[]).includes(tag)));
    if(exclude.length) candidates = candidates.filter(r=> exclude.every(tag=> !(r.tags||[]).includes(tag)));
    return candidates;
  }, [recipes, altIncludeTags, altExcludeTags]);

  const runSensitivity = useCallback(()=>{
    if(mode !== 'rate') { setSensResult(null); return; }
    const req = new Map<string, number>();
    const rate = rateUnit==='perMin' ? targetRate : targetRate*60;
    const walk = (itemId:string, ratePerMin:number, tierId?:string)=>{
      const r = getRecipeFor(itemId, tierId); if(!r) return;
      const out = r.outputs.find(o=> o.item===itemId && (o.tier||'normal')===(tierId||'normal'))!;
      const expected = Math.max(1e-6, (out?.qty||0) * Math.max(0, Math.min(1, out?.chance ?? 1)));
      const cycles = ratePerMin / expected;
      req.set(r.id, (req.get(r.id)||0)+cycles);
      r.inputs.forEach(inp=> walk(inp.item, inp.qty * cycles, inp.tier||'normal'));
    };
    walk(target, rate, targetTier);

    const computeMetrics = (variant:'baseline'|'down'|'up')=>{
      const p = Math.max(0, sensPct)/100;
      const timeMul = variant==='baseline'? 1 : (variant==='down'? (sensVaryTimes? (1 - p) : 1) : (sensVaryTimes? (1 + p) : 1));
      const skillMul = variant==='baseline'? 1 : (variant==='down'? (sensVarySkills? (1 + p) : 1) : (sensVarySkills? (1 - p) : 1));
      const perStation: Record<string, number> = {};
      let totalMachines = 0;
      recipes.forEach(r=>{
        const need = req.get(r.id)||0; if(!need) return;
        const st = stations.find(s=> s.id===r.stationId);
        const baseTime = (r.timeSec||60) * timeMul;
        const speed = Math.max(0, (st?.speedBonusPct||0) * skillMul);
        const eff = baseTime * Math.max(0.1, 1 - speed/100);
        const cpm = 60/Math.max(1e-6, eff);
        const machines = Math.ceil(need / Math.max(1e-6, cpm));
        totalMachines += machines;
        if(r.stationId){ perStation[r.stationId] = (perStation[r.stationId]||0) + machines; }
      });
      const overCaps: Array<{ stationId:string; used:number; cap:number }> = [];
      Object.entries(optStationCaps).forEach(([sid, cap])=>{
        if(cap==null) return; const used = perStation[sid]||0; if(used>cap) overCaps.push({ stationId:sid, used, cap });
      });
      return { totalMachines, perStation, overCaps };
    };

    setSensResult({ baseline: computeMetrics('baseline'), down: computeMetrics('down'), up: computeMetrics('up') });
  }, [mode, rateUnit, targetRate, target, targetTier, getRecipeFor, stations, recipes, sensPct, sensVaryTimes, sensVarySkills, optStationCaps]);

  const runOptimization = useCallback(()=>{
    const include = (optUseGlobalTags? altIncludeTags : optIncludeTags).split(',').map(s=> s.trim()).filter(Boolean);
    const exclude = (optUseGlobalTags? altExcludeTags : optExcludeTags).split(',').map(s=> s.trim()).filter(Boolean);

    const res = solveScenario(
      { items, tiers, stations, recipes },
      {
        objective: optObjective,
        includeTags: include,
        excludeTags: exclude,
        depNodes: depGraph.nodes.map(n => ({ itemId: n.itemId, tier: n.tier })),
        target: { id: target, tier: targetTier, mode, rateUnit, qty: mode==='qty'? targetQty : undefined, rate: mode==='rate'? targetRate : undefined },
        autoAllocate: optAutoAllocate,
        stationCaps: optStationCaps,
        fixedLocks: altLocks,
      }
    );

    if (res.locks && Object.keys(res.locks).length) {
      setAltLocks(prev => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(res.locks)) {
          if (prev[k]) continue; // do not overwrite existing user lock
          next[k] = v;
        }
        return next;
      });
    }
    if (res.machines) {
      setRecipes(arr => arr.map(r => res.machines && res.machines[r.id] != null ? { ...r, machines: Math.max(r.machines||0, res.machines![r.id]) } : r));
    }
    setOptWarnings(res.warnings || []);
  }, [items, tiers, stations, recipes, optUseGlobalTags, altIncludeTags, altExcludeTags, optIncludeTags, optExcludeTags, optObjective, depGraph.nodes, target, targetTier, mode, rateUnit, targetQty, targetRate, optAutoAllocate, optStationCaps, altLocks]);

  // Keyboard shortcuts centralized
  usePlannerShortcuts({
    getActiveTab: ()=> activeTab,
    setActiveTab: (t)=> setActiveTab(t),
    focusRecipeFilter: ()=> recipeFilterInputRef.current?.focus(),
    runOptimization: ()=> runOptimization(),
    toggleCmd: ()=> setShowCmd(v=> !v),
  });

  // Validation
  const validation = useMemo(()=>{
    const issues: Issue[] = [];
    const idSet = (arr:{id:string}[], where:Issue['where'])=>{
      const seen=new Set<string>();
      for(const x of arr){
        if(!x.id) issues.push({ severity:'error', where, id:'', message:'Missing id' });
        if(seen.has(x.id)) issues.push({ severity:'error', where, id:x.id, message:'Duplicate id' });
        seen.add(x.id);
      }
    };
    idSet(items as any, 'item'); idSet(tiers as any, 'tier'); idSet(stations as any, 'station'); idSet(recipes as any, 'recipe');
    const itemIds = new Set(items.map(i=> i.id));
    const tierIds = new Set(tiers.map(t=> t.id));
    const stationIds = new Set(stations.map(s=> s.id));
    for(const r of recipes){
  if(r.stationId && !stationIds.has(r.stationId)) issues.push({ severity:'error', where:'recipe', id:r.id, message:`Unknown station '${r.stationId}'`, fix:{ kind:'createStation', payload:{ id:r.stationId } } });
  const time = r.timeSec??60; if(!(time>0)) issues.push({ severity:'error', where:'recipe', id:r.id, message:'Non-positive timeSec', fix:{ kind:'setRecipeTime', payload:{ id:r.id, timeSec:60 } } });
  const machines = r.machines??1; if(machines<0) issues.push({ severity:'error', where:'recipe', id:r.id, message:'Negative machines', fix:{ kind:'setRecipeMachines', payload:{ id:r.id, machines:1 } } });
  if(r.enabled===false) issues.push({ severity:'warn', where:'recipe', id:r.id, message:'Recipe disabled', fix:{ kind:'enableRecipe', payload:{ id:r.id } } });
      for(const out of r.outputs){
  if(!itemIds.has(out.item)) issues.push({ severity:'error', where:'recipe', id:r.id, message:`Output item '${out.item}' missing`, fix:{ kind:'createItem', payload:{ id: out.item } } });
  if(out.qty<=0) issues.push({ severity:'error', where:'recipe', id:r.id, message:'Output qty must be > 0', fix:{ kind:'setOutputQty', payload:{ recipeId:r.id, item:out.item, tier: out.tier||'normal', qty:1 } } });
  if(out.tier && !tierIds.has(out.tier)) issues.push({ severity:'error', where:'recipe', id:r.id, message:`Output tier '${out.tier}' missing`, fix:{ kind:'createTier', payload:{ id: out.tier } } });
  if(out.chance!=null && (out.chance<0 || out.chance>1)) issues.push({ severity:'warn', where:'recipe', id:r.id, message:'Output chance should be within 0..1', fix:{ kind:'clampChance', payload:{ recipeId:r.id, item:out.item, tier: out.tier||'normal' } } });
      }
      for(const inp of r.inputs){
  if(!itemIds.has(inp.item)) issues.push({ severity:'error', where:'recipe', id:r.id, message:`Input item '${inp.item}' missing`, fix:{ kind:'createItem', payload:{ id: inp.item } } });
  if(inp.qty<=0) issues.push({ severity:'error', where:'recipe', id:r.id, message:'Input qty must be > 0', fix:{ kind:'setInputQty', payload:{ recipeId:r.id, item:inp.item, tier: inp.tier||'normal', qty:1 } } });
  if(inp.tier && !tierIds.has(inp.tier)) issues.push({ severity:'error', where:'recipe', id:r.id, message:`Input tier '${inp.tier}' missing`, fix:{ kind:'createTier', payload:{ id: inp.tier } } });
      }
    }
    // Simple cycle detection on item dependency graph
    const produceMap = new Map<string, string[]>(); // item@tier -> items consumed
    for(const r of recipes){
      for(const out of r.outputs){
        const key=`${out.item}@${out.tier||'normal'}`;
        const cons = (produceMap.get(key)||[]).concat(r.inputs.map(i=> `${i.item}@${i.tier||'normal'}`));
        produceMap.set(key, cons);
      }
    }
    const visiting=new Set<string>(), visited=new Set<string>();
    function dfs(n:string){
      if(visited.has(n)) return; if(visiting.has(n)){ issues.push({ severity:'error', where:'recipe', id:n, message:'Cycle detected in item graph' }); return; }
      visiting.add(n); for(const m of (produceMap.get(n)||[])) dfs(m); visiting.delete(n); visited.add(n);
    }
    for(const k of produceMap.keys()) dfs(k);
    const summary = issues.reduce((acc, it)=>{ acc[it.severity]++; acc.total++; return acc; }, { total:0, error:0, warn:0 } as any);
    return { issues, summary };
  }, [items, tiers, stations, recipes]);

  function applyFix(iss: Issue){
    const k = iss.fix?.kind; const p = iss.fix?.payload || {};
    if(!k) return;
    if(k==='createItem') setItems(arr=> arr.some(i=> i.id===p.id)? arr : [...arr, { id:p.id, name:p.id }]);
    else if(k==='createTier') setTiers(arr=> arr.some(t=> t.id===p.id)? arr : [...arr, { id:p.id, name:p.id, priceFactor:1 }]);
    else if(k==='createStation') setStations(arr=> arr.some(s=> s.id===p.id)? arr : [...arr, { id:p.id, name:p.id, speedBonusPct:0 }]);
    else if(k==='setRecipeTime') setRecipes(arr=> arr.map(r=> r.id===p.id? { ...r, timeSec:p.timeSec }: r));
    else if(k==='setRecipeMachines') setRecipes(arr=> arr.map(r=> r.id===p.id? { ...r, machines:p.machines }: r));
    else if(k==='enableRecipe') setRecipes(arr=> arr.map(r=> r.id===p.id? { ...r, enabled:true }: r));
    else if(k==='setInputQty') setRecipes(arr=> arr.map(r=> r.id===p.recipeId? { ...r, inputs: r.inputs.map(i=> (i.item===p.item && (i.tier||'normal')===p.tier)? { ...i, qty:p.qty }: i) }: r));
    else if(k==='setOutputQty') setRecipes(arr=> arr.map(r=> r.id===p.recipeId? { ...r, outputs: r.outputs.map(o=> (o.item===p.item && (o.tier||'normal')===p.tier)? { ...o, qty:p.qty }: o) }: r));
    else if(k==='clampChance') setRecipes(arr=> arr.map(r=> r.id===p.recipeId? { ...r, outputs: r.outputs.map(o=> (o.item===p.item && (o.tier||'normal')===p.tier)? { ...o, chance: Math.max(0, Math.min(1, o.chance??1)) }: o) }: r));
  }

  // Compute active chain recipe IDs for filtering
  const activeChainRecipeIds = useMemo(()=>{
    const set = new Set<string>();
    if(mode==='qty'){
      const visit = (itemId:string, tierId?:string)=>{
        const r = getRecipeFor(itemId, tierId); if(!r) return;
        if(set.has(r.id)) return; set.add(r.id);
        r.inputs.forEach(inp=> visit(inp.item, inp.tier||'normal'));
      };
      visit(target, targetTier);
    } else {
      const walk = (itemId:string, tierId?:string)=>{
        const r = getRecipeFor(itemId, tierId); if(!r) return;
        if(set.has(r.id)) return; set.add(r.id);
        r.inputs.forEach(inp=> walk(inp.item, inp.tier||'normal'));
      };
      walk(target, targetTier);
    }
    return set;
  }, [mode, target, targetTier, getRecipeFor]);

  return (
    <div className={`hud-panel p-4 flex flex-col gap-4 ${density==='compact'?'density-compact':''}`}>
      <div className="flex items-center">
        <h1 className="font-pixel text-retro-accent text-sm flex-1">Crafting Planner</h1>
        <Menu
          button={<span className="text-[11px] border border-gray-700 rounded px-2 py-0.5">…</span>}
        >
          <MenuItem onClick={()=> setDensity(density==='compact'?'comfortable':'compact')}>Density: {density==='compact'?'Compact ✓':'Comfortable ✓'}</MenuItem>
          <MenuSeparator/>
          <MenuItem onClick={exportJSON}>Export JSON</MenuItem>
          <MenuItem onClick={exportItemsCSV}>Export Items CSV</MenuItem>
          <MenuItem onClick={exportTiersCSV}>Export Tiers CSV</MenuItem>
          <MenuItem onClick={exportStationsCSV}>Export Stations CSV</MenuItem>
          <MenuItem onClick={exportRecipesCSV}>Export Recipes CSV</MenuItem>
          <MenuItem onClick={exportRecipeInputsCSV}>Export Recipe Inputs CSV</MenuItem>
          <MenuItem onClick={exportRecipeOutputsCSV}>Export Recipe Outputs CSV</MenuItem>
          <MenuItem onClick={exportFlowsCSV}>Export Flows CSV</MenuItem>
          <MenuItem onClick={exportStationUsageCSV}>Export Station Usage CSV</MenuItem>
          <MenuItem onClick={()=>{ exportItemsCSV(); exportTiersCSV(); exportStationsCSV(); exportRecipesCSV(); exportRecipeInputsCSV(); exportRecipeOutputsCSV(); if(mode==='rate') exportFlowsCSV(); exportStationUsageCSV(); }}>Export CSV Pack</MenuItem>
          <MenuItem onClick={exportCSVPackZip}>Export Pack (zip)</MenuItem>
          <MenuItem onClick={exportJSONPackZip}>Export JSON Pack (zip)</MenuItem>
          <MenuSeparator/>
          <MenuItem onClick={copyShareLink}>Copy Share Link</MenuItem>
          <MenuItem onClick={loadPresetFromUrl}>Load Preset from URL…</MenuItem>
          <MenuSeparator/>
          <div className="px-3 py-1 text-[10px] opacity-60">Shortcuts: g/d/a, / (filter), o (optimize)</div>
        </Menu>
      </div>
      <Tabs
        value={activeTab}
        tabs={[
          { id: 'data', label: 'Data' },
          { id: 'plan', label: 'Plan' },
          { id: 'analyze', label: 'Analyze' },
        ]}
        onChange={(id)=> setActiveTab(id as any)}
      />

      {/* Top-level Presets toolbar */}
      <div className="flex items-center gap-2 text-[10px] font-pixel">
        <div className="opacity-70">Presets</div>
        <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={presetSel} onChange={(e)=> setPresetSel(e.target.value)}>
          <option value="">Choose…</option>
          {PRESETS_META.map(p=> <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <Button size="xs" disabled={!presetSel} onClick={()=> { const s=getPreset(presetSel as any); if(s) applyScenario(s,'replace'); }}>Replace</Button>
        <Button size="xs" variant="ghost" disabled={!presetSel} onClick={()=> { const s=getPreset(presetSel as any); if(s) applyScenario(s,'merge'); }}>Merge</Button>
        <Button size="xs" variant="ghost" onClick={loadPresetFromUrl}>Load URL…</Button>
        <button className="text-[11px] opacity-70 border border-gray-700 rounded-full w-5 h-5" title="About presets" onClick={()=> setShowPresetHelp(true)}>?</button>
        <Button size="xs" variant="ghost" onClick={()=> setShowTemplate(true)}>Template</Button>
      </div>

      {/* Getting Started Banner */}
      {(!gsDismissed && (items.length===0 || recipes.length===0)) && (
        <Panel className="p-2 mt-2 text-[10px] font-pixel">
          <div className="uppercase opacity-70 mb-1">Getting Started</div>
          <div className="opacity-80 mb-2">Start by adding Items, Tiers, Stations, and Recipes in the Data tab, or load a preset to populate an example dataset.</div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="xs" variant="primary" onClick={()=> setActiveTab('data')}>Go to Data</Button>
            <Button size="xs" onClick={()=> { if(!presetSel){ setPresetSel(PRESETS_META[0]?.id||''); } const s=getPreset((presetSel||PRESETS_META[0]?.id) as any); if(s) applyScenario(s,'replace'); }}>Load a Preset</Button>
            <Button size="xs" variant="ghost" onClick={()=> setShowTemplate(true)}>Show Template</Button>
            <Button size="xs" variant="ghost" onClick={dismissGS}>Dismiss</Button>
          </div>
        </Panel>
      )}

      {/* Global Preset dialogs */}
      {showPresetHelp && (
        <Panel className="p-2 mt-2">
          <div className="text-[10px] font-pixel">
            <div className="uppercase opacity-70 mb-1">About Presets</div>
            <div className="opacity-80">Built-in presets use fictional data (no copyrighted game content). You can also load community presets via URL. Preset files use the Scenario V2 schema.</div>
            <div className="mt-2 opacity-70">Built-in Presets</div>
            <div className="opacity-80">
              {PRESETS_META.map(p=> (
                <div key={p.id}>• {p.name}: {p.description}</div>
              ))}
            </div>
            <div className="mt-2 opacity-70">Schema</div>
            <pre className="bg-black/40 border border-gray-700 p-2 overflow-auto text-[9px] whitespace-pre-wrap">{`{
  "version": 2,
  "items": [{ "id": "wood", "name": "Wood", "basePrice": 2 }],
  "tiers": [{ "id": "normal", "name": "Normal", "priceFactor": 1 }],
  "stations": [{ "id": "bench", "name": "Workbench", "speedBonusPct": 0 }],
  "recipes": [{
    "id": "r1",
    "name": "Make Stick",
    "stationId": "bench",
    "timeSec": 10,
    "machines": 1,
    "enabled": true,
    "outputs": [{ "item": "stick", "qty": 2, "tier": "normal" }],
    "inputs": [{ "item": "wood", "qty": 1, "tier": "normal" }]
  }]
}`}</pre>
            <div className="mt-2">
              <Button size="xs" onClick={()=> setShowPresetHelp(false)}>Close</Button>
            </div>
          </div>
        </Panel>
      )}
      {showTemplate && (
        <Panel className="p-2 mt-2">
          <div className="text-[10px] font-pixel">
            <div className="uppercase opacity-70 mb-1">Preset Template</div>
            <div className="opacity-80">Copy, edit, and host this JSON to use with “Load URL…”.</div>
            <pre className="bg-black/40 border border-gray-700 p-2 overflow-auto text-[9px] whitespace-pre">{`{
  "version": 2,
  "meta": { "name": "My Pack", "author": "You", "license": "CC0" },
  "items": [
    { "id": "wood", "name": "Wood", "basePrice": 2 },
    { "id": "stick", "name": "Stick", "basePrice": 3 }
  ],
  "tiers": [ { "id": "normal", "name": "Normal", "priceFactor": 1 } ],
  "stations": [ { "id": "bench", "name": "Workbench", "speedBonusPct": 0 } ],
  "recipes": [
    {
      "id": "r1",
      "name": "Make Stick",
      "stationId": "bench",
      "timeSec": 10,
      "machines": 1,
      "enabled": true,
      "outputs": [ { "item": "stick", "qty": 2, "tier": "normal" } ],
      "inputs": [ { "item": "wood", "qty": 1, "tier": "normal" } ]
    }
  ]
}`}</pre>
            <div className="mt-2 flex gap-2">
              <Button size="xs" onClick={()=> setShowTemplate(false)}>Close</Button>
            </div>
          </div>
        </Panel>
      )}

      {showCmd && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/50" onClick={()=> setShowCmd(false)}>
          <div className="min-w-[520px] bg-retro-panel border border-gray-700 p-2" onClick={e=> e.stopPropagation()}>
            <div className="text-[11px] font-pixel opacity-70 mb-1">Command Palette</div>
            <div className="flex flex-col text-[11px] font-pixel">
              <button className="text-left px-2 py-1 hover:bg-black/30" onClick={()=> { setActiveTab('analyze'); setShowCmd(false); }}>Go to Analyze</button>
              <button className="text-left px-2 py-1 hover:bg-black/30" onClick={()=> { runOptimization(); setActiveTab('analyze'); setShowCmd(false); }}>Run Optimization</button>
              <button className="text-left px-2 py-1 hover:bg-black/30" onClick={()=> { setActiveTab('data'); setShowCmd(false); setTimeout(()=> recipeFilterInputRef.current?.focus(), 0); }}>Focus Recipes Filter</button>
              <button className="text-left px-2 py-1 hover:bg-black/30" onClick={()=> { copyShareLink(); setShowCmd(false); }}>Copy Share Link</button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'plan' && (
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          <div className="flex flex-col gap-2 w-full sm:w-80 sm:flex-shrink-0 text-[10px] font-pixel">
            <Panel className="p-2">
              <div className="uppercase opacity-70 mb-1">Guide</div>
              <div className="opacity-80 flex flex-col gap-1">
                <div>1. Prepare data in the Data tab: define Items, Tiers, Stations, and Recipes.</div>
                <div>2. Set a Target and Quantity/Rate here to compute required materials and flows.</div>
                <div>3. Use Alternates to choose between multiple recipes. Objective controls how candidates are picked; you can filter by tags or lock a specific recipe per output tier.</div>
                <div>4. Graph shows the dependency chain. Click nodes for alternates; use the lock icon to pin/unpin the current recipe for that item@tier.</div>
              </div>
            </Panel>
            <Panel className="p-2 flex flex-col gap-2">
            <div className="uppercase opacity-70">Target</div>
            <select className="bg-retro-panel border border-gray-700 px-2 py-1" value={target} onChange={e=> setTarget(e.target.value)}>
              {items.map(i=> <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <label className="flex items-center gap-2">Tier
              <select className="bg-retro-panel border border-gray-700 px-2 py-1" value={targetTier} onChange={e=> setTargetTier(e.target.value)}>
                {tiers.map(t=> <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1"><input type="radio" checked={mode==='qty'} onChange={()=> setMode('qty')} />Qty</label>
              <label className="flex items-center gap-1"><input type="radio" checked={mode==='rate'} onChange={()=> setMode('rate')} />Rate {rateUnit==='perMin'? '/min':'/sec'}</label>
            </div>
            {mode==='qty' ? (
              <label className="flex items-center gap-2">Qty<input type="number" className="w-16 bg-retro-panel border border-gray-700 px-2 py-1" value={targetQty} min={1} onChange={e=> setTargetQty(parseInt(e.target.value||'1'))} /></label>
            ) : (
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2">Rate<input type="number" className="w-16 bg-retro-panel border border-gray-700 px-2 py-1" value={targetRate} min={0} onChange={e=> setTargetRate(parseFloat(e.target.value||'0'))} /></label>
                <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={rateUnit} onChange={e=> setRateUnit(e.target.value as any)}>
                  <option value="perMin">/min</option>
                  <option value="perSec">/sec</option>
                </select>
              </div>
            )}
            <div className="flex items-center gap-2 mt-1">
              <Button size="xs" onClick={exportJSON}>Export JSON</Button>
              <label className="text-[10px] border px-2 cursor-pointer">Import<input type="file" accept="application/json" style={{ display:'none' }} onChange={importJSON} /></label>
              <Button size="xs" variant="ghost" onClick={copyShareLink}>Copy Link</Button>
            </div>
            <div className="text-[10px] font-pixel opacity-60">
              The Graph reflects this Target and shows one chosen recipe per item@tier along the chain. Change Target or use Alternates/Locks to influence the path.
            </div>
            </Panel>
            <Panel className="p-2">
            <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">Alternates
              <InfoPopover label="Alternates">
                Choose how to pick between multiple recipes per output tier. You can filter by tags, set priorities, or lock specific alternates.
              </InfoPopover>
            </div>
              <div className="text-[10px] font-pixel opacity-70 mb-1">Objective picks a candidate when several recipes produce the same output@tier. Include/Exclude filters use tags on recipes. Locks override selection per output@tier.</div>
            <AlternatesControls
              altObjective={altObjective}
              setAltObjective={setAltObjective}
              altIncludeTags={altIncludeTags}
              setAltIncludeTags={setAltIncludeTags}
              altExcludeTags={altExcludeTags}
              setAltExcludeTags={setAltExcludeTags}
              clearLocks={()=> setAltLocks({})}
            />
          </Panel>
          </div>
          <div className="flex flex-col gap-2 w-full sm:flex-1">
          <Panel className="p-2">
            <div className="uppercase text-[10px] opacity-70 flex items-center">
              <span className="flex-1">Required Materials</span>
              <Button size="xs" variant="ghost" onClick={exportMaterialsCSV} title="Export CSV">CSV</Button>
            </div>
            <div className="text-[12px] font-pixel flex flex-col gap-1 py-2">
              {plan.map(x=> (
                <div key={`${x.id}@${x.tier}`} className="flex justify-between items-center border border-gray-700 rounded bg-black/30 px-2 py-1">
                  <span>{x.name} <span className="opacity-60">({tiers.find(t=> t.id===x.tier)?.name||x.tier})</span></span>
                  <span>{x.qty.toFixed(2)}</span>
                </div>
              ))}
              {plan.length===0 && <div className="opacity-60">No base materials — target has a direct recipe?</div>}
            </div>
          </Panel>
          <div ref={recipesBlockRef}>
            <RecipesPanel
              analysisBottlenecks={analysis.bottlenecks}
              recipeFilter={recipeFilter}
              setRecipeFilter={setRecipeFilter}
              recipeFilterInputRef={recipeFilterInputRef}
              showActiveChainOnly={showActiveChainOnly}
              setShowActiveChainOnly={setShowActiveChainOnly}
              activeChainRecipeIds={activeChainRecipeIds}
              mode={mode}
              rateUnit={rateUnit}
              targetRate={targetRate}
              target={target}
              targetTier={targetTier}
              items={items}
              tiers={tiers}
              stations={stations}
              recipes={recipes}
              setRecipes={setRecipes}
              altLocks={altLocks}
              setAltLocks={setAltLocks}
              getRecipeFor={getRecipeFor}
              exportRecipesCSV={exportRecipesCSV}
              exportRecipeInputsCSV={exportRecipeInputsCSV}
              exportRecipeOutputsCSV={exportRecipeOutputsCSV}
              stackVertically
            />
          </div>
          {mode==='rate' && (
            <Panel className="p-2">
              <FlowsList flows={flows} items={items} tiers={tiers} rateUnit={rateUnit} onExportCSV={exportFlowsCSV} />
            </Panel>
          )}
          <GraphPanel
            nodes={depGraph.nodes as any}
            edges={depGraph.edges as any}
            edgeRates={edgeRates}
            target={target}
            targetTier={targetTier||'normal'}
            tiers={tiers}
            altObjective={altObjective}
            altLocks={altLocks}
            setAltLocks={setAltLocks}
            getRecipeFor={(itemId, tierId)=> getRecipeFor(itemId, tierId)}
            getCandidatesFor={(itemId, tierId)=> getCandidatesFor(itemId, tierId)}
            onJumpToRecipes={(name)=> { setRecipeFilter(name); setActiveTab('data'); setTimeout(()=> recipesBlockRef.current?.scrollIntoView({ behavior:'smooth', block:'start' }), 0); }}
            onSetTarget={(itemId, tierId)=> { setTarget(itemId); setTargetTier(tierId||'normal'); setActiveTab('plan'); }}
          />
          
          </div>
        </div>
      )}

      {activeTab === 'data' && (
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          <Panel className="p-2 w-full text-[10px] font-pixel">
            <div className="uppercase opacity-70 mb-1">Data Guide</div>
            <div className="opacity-80 flex flex-col gap-1">
              <div>Define your domain:</div>
              <div>- Items: things produced/consumed (optional base price informs cheapest objective).</div>
              <div>- Tiers: quality/cost multipliers.</div>
              <div>- Stations & Skills: where recipes run and speed bonus %.</div>
              <div>- Recipes: inputs → outputs; set time, machines, tags, and priority.</div>
              <div>Locks: In Recipes, you can Lock/Unlock per output@tier to force a specific recipe for that product variant.</div>
            </div>
          </Panel>
          <div className="flex flex-col gap-2 w-full sm:w-80 sm:flex-shrink-0 text-[10px] font-pixel">
            <Accordion>
              <AccordionSection title="Items" initialOpen storageKey="craft_acc_items">
                <div ref={itemsBlockRef} className="flex flex-col gap-2 max-h-72 overflow-auto pr-1">
                  <div className="flex gap-2"><Button size="xs" variant="ghost" onClick={exportItemsCSV}>CSV</Button></div>
                  {items.map((it, idx)=> (
                    <div key={it.id} className="flex items-center gap-2 border border-gray-700 rounded bg-black/30 p-2">
                      <input className="bg-retro-panel border border-gray-700 px-2 py-1 flex-1" value={it.name} onChange={e=> {
                        const v = e.target.value; setItems(arr=> arr.map((x,i)=> i===idx? {...x, name:v}: x));
                      }} />
                      <input type="number" className="w-20 bg-retro-panel border border-gray-700 px-2 py-1" placeholder="Base $" value={it.basePrice||0} onChange={e=> setItems(arr=> arr.map((x,i)=> i===idx? {...x, basePrice: parseFloat(e.target.value||'0')}: x))} />
                      <button className="text-[10px] border px-2" onClick={()=> setItems(arr=> arr.filter((_,i)=> i!==idx))}>Del</button>
                    </div>
                  ))}
                  <div className="pt-2 mt-1 border-t border-gray-800">
                    <button className="text-[10px] border px-2" onClick={()=> setItems(arr=> [...arr, { id: `item${arr.length+1}`, name: `Item ${arr.length+1}` }])}>+ Add Item</button>
                  </div>
                </div>
              </AccordionSection>
              <AccordionSection title="Tiers" initialOpen storageKey="craft_acc_tiers">
                <div ref={tiersBlockRef} className="flex flex-col gap-2 max-h-64 overflow-auto pr-1">
                  <div className="flex gap-2"><Button size="xs" variant="ghost" onClick={exportTiersCSV}>CSV</Button></div>
                  {tiers.map((t, idx)=> (
                    <div key={t.id} className="flex items-center gap-2 border border-gray-700 rounded bg-black/30 p-2">
                      <input className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" value={t.name} onChange={e=> setTiers(arr=> arr.map((x,i)=> i===idx? {...x, name:e.target.value}: x))} />
                      <input className="bg-retro-panel border border-gray-700 px-2 py-1 w-24" value={t.id} onChange={e=> setTiers(arr=> arr.map((x,i)=> i===idx? {...x, id:e.target.value}: x))} />
                      <label className="flex items-center gap-1">x<input type="number" className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" step={0.1} value={t.priceFactor} onChange={e=> setTiers(arr=> arr.map((x,i)=> i===idx? {...x, priceFactor: parseFloat(e.target.value||'1')}: x))} /></label>
                      <button className="text-[10px] border px-2 ml-auto" onClick={()=> setTiers(arr=> arr.filter((_,i)=> i!==idx))}>Del</button>
                    </div>
                  ))}
                  <div className="pt-2 mt-1 border-t border-gray-800">
                    <button className="text-[10px] border px-2 w-max" onClick={()=> setTiers(arr=> [...arr, { id:`tier${arr.length+1}`, name:`Tier ${arr.length+1}`, priceFactor:1 }])}>+ Add Tier</button>
                  </div>
                </div>
              </AccordionSection>
              <AccordionSection title="Stations & Skills" initialOpen storageKey="craft_acc_stations">
                <div ref={stationsBlockRef} className="flex flex-col gap-2 max-h-64 overflow-auto pr-1">
                  <div className="flex gap-2"><Button size="xs" variant="ghost" onClick={exportStationsCSV}>CSV</Button></div>
                  {stations.map((s, idx)=> (
                    <div key={s.id} className="flex items-center gap-2 border border-gray-700 rounded bg-black/30 p-2">
                      <input className="bg-retro-panel border border-gray-700 px-2 py-1 flex-1" value={s.name} onChange={e=> setStations(arr=> arr.map((x,i)=> i===idx? {...x, name:e.target.value}: x))} />
                      <input className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" value={s.id} onChange={e=> setStations(arr=> arr.map((x,i)=> i===idx? {...x, id:e.target.value}: x))} />
                      <label className="flex items-center gap-1">Skill %
                        <input type="number" className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" value={s.speedBonusPct||0} onChange={e=> setStations(arr=> arr.map((x,i)=> i===idx? {...x, speedBonusPct: parseFloat(e.target.value||'0')}: x))} />
                      </label>
                      <button className="text-[10px] border px-2" onClick={()=> setStations(arr=> arr.filter((_,i)=> i!==idx))}>Del</button>
                    </div>
                  ))}
                  <div className="pt-2 mt-1 border-t border-gray-800">
                    <button className="text-[10px] border px-2 w-max" onClick={()=> setStations(arr=> [...arr, { id:`station${arr.length+1}`, name:`Station ${arr.length+1}`, speedBonusPct:0 }])}>+ Add Station</button>
                  </div>
                </div>
              </AccordionSection>
            </Accordion>
          </div>
          <div className="flex flex-col gap-2 w-full sm:flex-1">
            <div ref={recipesBlockRef}>
              <RecipesPanel
                analysisBottlenecks={analysis.bottlenecks}
                recipeFilter={recipeFilter}
                setRecipeFilter={setRecipeFilter}
                recipeFilterInputRef={recipeFilterInputRef}
                showActiveChainOnly={showActiveChainOnly}
                setShowActiveChainOnly={setShowActiveChainOnly}
                activeChainRecipeIds={activeChainRecipeIds}
                mode={mode}
                rateUnit={rateUnit}
                targetRate={targetRate}
                target={target}
                targetTier={targetTier}
                items={items}
                tiers={tiers}
                stations={stations}
                recipes={recipes}
                setRecipes={setRecipes}
                altLocks={altLocks}
                setAltLocks={setAltLocks}
                getRecipeFor={getRecipeFor}
                exportRecipesCSV={exportRecipesCSV}
                exportRecipeInputsCSV={exportRecipeInputsCSV}
                exportRecipeOutputsCSV={exportRecipeOutputsCSV}
                stackVertically
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'analyze' && (
        <div className="flex flex-col gap-2">
          <Panel className="p-2 text-[10px] font-pixel">
            <div className="uppercase opacity-70 mb-1">Analyze Guide</div>
            <div className="opacity-80 flex flex-col gap-1">
              <div>Optimization: Choose an objective and optional tags. Station Caps limit machines per station. Run applies locks and can auto-allocate machines to meet the target rate.</div>
              <div>Sensitivity: Vary cycle times and station skills by ±% to see total machines and over-cap changes (Rate mode).</div>
              <div>Validation: Highlights missing references and typical issues with quick fixes.</div>
            </div>
          </Panel>
          <Accordion>
            <AccordionSection title="Optimization (beta)" initialOpen storageKey="craft_acc_opt">
              <Panel className="p-2">
              <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">Optimization (beta)
                <InfoPopover label="Optimization">
                  Choose an objective. Station Caps limit total machines per station; Run applies locks and optional auto-allocate.
                </InfoPopover>
              </div>
            <div className="text-[10px] font-pixel flex flex-wrap items-center gap-2 py-2">
              <label className="flex items-center gap-1">Objective
                <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={optObjective} onChange={e=> setOptObjective(e.target.value as any)}>
                  <option value="minCost">Minimize cost</option>
                  <option value="minStationTime">Minimize station time</option>
                  <option value="minPower">Minimize power (experimental)</option>
                </select>
              </label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={optUseGlobalTags} onChange={e=> setOptUseGlobalTags(e.target.checked)} />Use global tags</label>
              {!optUseGlobalTags && (
                <>
                  <label className="flex items-center gap-1">Include
                    <input className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={optIncludeTags} onChange={e=> setOptIncludeTags(e.target.value)} placeholder="renewable,efficient" />
                  </label>
                  <label className="flex items-center gap-1">Exclude
                    <input className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={optExcludeTags} onChange={e=> setOptExcludeTags(e.target.value)} placeholder="expensive" />
                  </label>
                </>
              )}
              <label className="flex items-center gap-1"><input type="checkbox" checked={optAutoAllocate} onChange={e=> setOptAutoAllocate(e.target.checked)} />Auto-allocate</label>
              <Button size="xs" variant="primary" onClick={runOptimization}>Run Optimization</Button>
              <Button size="xs" variant="ghost" onClick={()=>{ const keys=new Set(depGraph.nodes.map(n=> `${n.itemId}@${n.tier}`)); setAltLocks(prev=>{ const next={...prev}; for(const k of keys) delete next[k]; return next; }); }}>Unlock chain</Button>
            </div>
            <div className="text-[10px] font-pixel">
              <div className="opacity-70 mb-1 flex items-center gap-2">Station Caps
                <InfoPopover label="Station Caps">
                  Set per-station machine limits. Optimization respects these caps, warning when demand exceeds limits.
                </InfoPopover>
              </div>
              <div className="flex flex-col gap-1">
                {stations.map(s=> (
                  <div key={s.id} className="flex items-center gap-2">
                    <span className="w-28 truncate">{s.name}</span>
                    <label className="flex items-center gap-1">Cap
                      <input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={optStationCaps[s.id]??''} onChange={e=> setOptStationCaps(prev=> ({ ...prev, [s.id]: e.target.value===''? undefined : parseInt(e.target.value) }))} placeholder="∞" />
                    </label>
                  </div>
                ))}
              </div>
              {optWarnings.length>0 && (
                <div className="mt-2 text-orange-300">
                  <div className="opacity-80">Warnings</div>
                  {optWarnings.map((w,i)=> <div key={i}>• {w}</div>)}
                </div>
              )}
            </div>
              </Panel>
            </AccordionSection>

            <AccordionSection title="Sensitivity" initialOpen storageKey="craft_acc_sens">
              <Panel className="p-2">
                <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">Sensitivity
                  <InfoPopover label="Sensitivity">
                    Vary cycle times and station skills by ±% to see machine totals and over-cap changes. Works in Rate mode.
                  </InfoPopover>
                </div>
            <div className="text-[10px] font-pixel flex flex-wrap items-center gap-2 py-2">
              <label className="flex items-center gap-1">±%
                <input type="number" className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" value={sensPct} min={0} max={90} onChange={e=> setSensPct(parseFloat(e.target.value||'0'))} />
              </label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={sensVaryTimes} onChange={e=> setSensVaryTimes(e.target.checked)} />Cycle times</label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={sensVarySkills} onChange={e=> setSensVarySkills(e.target.checked)} />Station skills</label>
              <Button size="xs" variant="primary" onClick={runSensitivity} disabled={mode!=='rate'}>Run</Button>
            </div>
            {mode!=='rate' && <div className="text-[10px] opacity-60">Switch to Rate mode to run sensitivity.</div>}
            {sensResult && (
              <div className="text-[10px] font-pixel mt-2">
                <div className="opacity-70 mb-1">Mini Report</div>
                <div className="grid grid-cols-12 gap-1">
                  <div className="col-span-5 opacity-70">Metric</div>
                  <div className="col-span-2 text-right opacity-70">Baseline</div>
                  <div className="col-span-2 text-right text-blue-300">- {sensPct}%</div>
                  <div className="col-span-3 text-right text-orange-300">+ {sensPct}%</div>

                  <div className="col-span-5">Total machines</div>
                  <div className="col-span-2 text-right">{sensResult.baseline.totalMachines}</div>
                  <div className="col-span-2 text-right text-blue-300">{sensResult.down.totalMachines}</div>
                  <div className="col-span-3 text-right text-orange-300">{sensResult.up.totalMachines}</div>

                  <div className="col-span-12 mt-2 opacity-70">Over Caps</div>
                  {(() => {
                    const allStations = new Set<string>();
                    sensResult.baseline.overCaps.forEach(x=> allStations.add(x.stationId));
                    sensResult.down.overCaps.forEach(x=> allStations.add(x.stationId));
                    sensResult.up.overCaps.forEach(x=> allStations.add(x.stationId));
                    const ids = Array.from(allStations);
                    if(ids.length===0) return <div className="col-span-12 opacity-60">None</div>;
                    return ids.map((sid)=>{
                      const name = stations.find(s=> s.id===sid)?.name || sid;
                      const base = sensResult.baseline.overCaps.find(x=> x.stationId===sid);
                      const down = sensResult.down.overCaps.find(x=> x.stationId===sid);
                      const up = sensResult.up.overCaps.find(x=> x.stationId===sid);
                      const fmt = (x?:{used:number;cap:number})=> x? `${x.used}/${x.cap}`:'—';
                      return (
                        <>
                          <div key={`${sid}-label`} className="col-span-5">{name}</div>
                          <div key={`${sid}-base`} className="col-span-2 text-right">{fmt(base)}</div>
                          <div key={`${sid}-down`} className="col-span-2 text-right text-blue-300">{fmt(down)}</div>
                          <div key={`${sid}-up`} className="col-span-3 text-right text-orange-300">{fmt(up)}</div>
                        </>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
              </Panel>
            </AccordionSection>

            <AccordionSection title="Validation" initialOpen storageKey="craft_acc_valid">
              <ValidationPanel
                issues={validation.issues}
                summary={validation.summary as any}
                onJump={(where)=>{
                  const el = where==='item'? itemsBlockRef.current : where==='tier'? tiersBlockRef.current : where==='station'? stationsBlockRef.current : recipesBlockRef.current;
                  el?.scrollIntoView({ behavior:'smooth', block:'start' });
                }}
                onFix={applyFix}
              />
            </AccordionSection>
          </Accordion>
        </div>
      )}
    </div>
  );
}
