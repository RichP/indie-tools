"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import { EconEdge, EconNode, EconNodeType, BadgeId, NODE_H, NODE_W } from './types';
import GraphWorld from './components/GraphWorld';
import ParametersPanel from './components/ParametersPanel';
import EdgesPanel from './components/EdgesPanel';
import ChartPanel from './components/ChartPanel';
import SankeyPanel from './components/SankeyPanel';
import NodeEditor from './components/NodeEditor';
import EdgeEditor from './components/EdgeEditor';
import { simulate as simulateEngine, analyzeBalance } from './engine';
import { NODE_ORDER, GRID_DEFAULT, LS_KEYS } from './constants';
import { exportJSON as exportJSONHelper, exportCSV as exportCSVHelper } from './exporters';
import { uid } from './utils/ids';
import { saveScenario as saveScenarioIO, loadScenario as loadScenarioIO, exportScenarioJSON, exportHistoryCSV, buildShareHash, parseShareHash } from './io';
import { useLocalStorageState } from './hooks/useLocalStorageState';

// uid now provided by utils/ids

const GRID_SIZES = [16, 32, 64];
type DepletionInfo = { triggered:false } | { triggered:true; tick:number; stockId:string; stockName:string };

export default function Client(){
  // State and refs
  const [undoStack, setUndoStack] = useState<Array<{nodes:EconNode[];edges:EconEdge[]}>>([]);
  const [redoStack, setRedoStack] = useState<Array<{nodes:EconNode[];edges:EconEdge[]}>>([]);
  const [search, setSearch] = useState('');
  const [gridSize, setGridSize] = useLocalStorageState<number>(`${LS_KEYS.ui}:gridSize`, GRID_DEFAULT);
  const [nodes, setNodes] = useState<EconNode[]>([
    { id:'wallet', type:'stock', name:'Wallet', value:100, x:260, y:140 },
    { id:'salary', type:'income', name:'Salary', value:10, x:40, y:20, desc:'Base income per tick' },
    { id:'rent', type:'expense', name:'Rent', value:30, freq:10, x:40, y:200, desc:'Cost every 10 ticks' },
    { id:'infl', type:'modifier', name:'Inflation', value:0.01, x:160, y:110, desc:'1% per tick on expenses' },
  ]);
  const [edges, setEdges] = useState<EconEdge[]>([
    { id:uid('e'), from:'salary', to:'wallet', weight:1 },
    { id:uid('e'), from:'rent', to:'wallet', weight:1 },
    { id:uid('e'), from:'infl', to:'rent', weight:1 },
  ]);
  const [tickMs, setTickMs] = useState(200);
  const [running, setRunning] = useState(false);
  const [duration, setDuration] = useState(200);
  const [t, setT] = useState(0);
  const tRef = useRef(0);
  const [selected, setSelected] = useState<string|null>(null);
  const [history, setHistory] = useState<Array<{ t:number; stocks: Record<string, number> }>>([]);
  const [xp, setXp] = useState(0);
  const [badges, setBadges] = useState<Record<BadgeId, boolean>>({ 'first-run': false, 'balanced-100': false, 'surplus-500': false, 'deficit-500': false, 'loop-30s': false });
  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const simRef = useRef<number|undefined>(undefined);
  const [hoverEdge, setHoverEdge] = useState<string|null>(null);
  const [pinnedEdge, setPinnedEdge] = useState<string|null>(null);
  const [draggingFrom, setDraggingFrom] = useState<string|null>(null);
  const [draggingPoint, setDraggingPoint] = useState<{x:number;y:number}|null>(null);
  const handleR = 6;

  // Memoize graph structure
  const graph = useMemo(() => {
    const outs = new Map<string, EconEdge[]>();
    const ins = new Map<string, EconEdge[]>();
    edges.forEach(e => {
      outs.set(e.from, [...(outs.get(e.from) || []), e]);
      ins.set(e.to, [...(ins.get(e.to) || []), e]);
    });
    return { outs, ins };
  }, [edges]);

  const stocks = useMemo(()=> nodes.filter(n=> n.type==='stock').map(n=> n.id), [nodes]);

  const computeModifiers = useCallback((nodeId:string, stateNodes: EconNode[], time:number)=>{
    const inEdges = graph.ins.get(nodeId) || [];
    let percent = 0;
    for(const e of inEdges){
      const from = stateNodes.find(n=> n.id===e.from);
      if(from && from.type==='modifier'){
        const kind = from.modKind || 'percent';
        if(kind === 'percent'){
          percent += from.value * e.weight;
        } else {
          const k = from.k ?? 1;
          const eff = from.value / (1 + k * Math.max(0, time));
          percent += eff * e.weight;
        }
      }
    }
    return { percent };
  }, [graph.ins]);

  const step = useCallback(()=>{
    setNodes(prev => {
      const nextT = tRef.current + 1;
      const delta: Record<string, number> = Object.fromEntries(prev.map(n=> [n.id, 0]));
      for(const n of prev){
        if(n.type==='income'){
          const outs = graph.outs.get(n.id)||[]; const amount = n.value;
          for(const e of outs){ delta[e.to] = (delta[e.to]||0) + amount * e.weight; }
        } else if(n.type==='expense'){
          const trigger = (n.freq??1) <= 1 ? true : (nextT % (n.freq??1) === 0);
          if(trigger){
            const mod = computeModifiers(n.id, prev, nextT);
            const cost = n.value * (1 + mod.percent);
            const outs = graph.outs.get(n.id)||[];
            for(const e of outs){ delta[e.to] = (delta[e.to]||0) - cost * e.weight; }
          }
        } else if(n.type==='process'){
          const trigger = (n.freq??1) <= 1 ? true : (nextT % (n.freq??1) === 0);
          if(trigger){
            const insE = graph.ins.get(n.id)||[];
            const outsE = graph.outs.get(n.id)||[];
            const capacity = Math.max(0, n.value||0);
            let batches = capacity;
            for(const ie of insE){
              const from = prev.find(x=> x.id===ie.from);
              if(from && from.type==='stock'){
                const need = Math.max(0, (n.inNeed??1) * ie.weight);
                if(need>0){ batches = Math.min(batches, Math.floor((from.value + (delta[from.id]||0)) / need)); }
              }
            }
            batches = Math.max(0, Math.floor(batches));
            if(batches>0){
              for(const ie of insE){ const from = prev.find(x=> x.id===ie.from); if(from && from.type==='stock'){ const need = Math.max(0, (n.inNeed??1) * ie.weight); if(need>0){ delta[from.id] = (delta[from.id]||0) - need * batches; } } }
              for(const oe of outsE){ const give = Math.max(0, (n.outGive??1) * oe.weight); delta[oe.to] = (delta[oe.to]||0) + give * batches; }
            }
          }
        }
      }
      const nextNodes = prev.map(n=> n.type==='stock' ? { ...n, value: Math.max(0, n.value + (delta[n.id]||0)) } : n);
      const stockIds = nextNodes.filter(n=> n.type==='stock').map(n=> n.id);
      setHistory(h=> {
        const entry = { t: nextT, stocks: Object.fromEntries(stockIds.map(id=> [id, nextNodes.find(n=> n.id===id)?.value||0])) };
        return [...h.slice(-999), entry];
      });
      tRef.current = nextT;
      return nextNodes;
    });
    setT(prev=> prev+1);
  }, [graph.outs, graph.ins, computeModifiers]);

  useEffect(()=>{
    if(!running){ if(simRef.current) clearInterval(simRef.current); simRef.current=undefined; return; }
    simRef.current = window.setInterval(()=> { step(); }, Math.max(50, tickMs));
    return ()=> { if(simRef.current) clearInterval(simRef.current); };
  }, [running, step, tickMs]);

  const runFor = useCallback((N:number)=>{
    for(let i=0;i<N;i++) step();
    setBadges(b=> ({ ...b, ['first-run']: true }));
    setXp(x=> x+50);
    const wallet = nodes.find(n=> n.type==='stock');
    if(wallet){
      if(wallet.value >= 500) setBadges(b=> ({ ...b, ['surplus-500']: true }));
      if(wallet.value <= 0) setBadges(b=> ({ ...b, ['deficit-500']: true }));
    }
    const h = history.slice(-N);
    if(h.length && stocks.length){
      const first = h[0].stocks[stocks[0]]||0; const last = h[h.length-1].stocks[stocks[0]]||0;
      if(Math.abs(last-first) <= 100) setBadges(b=> ({ ...b, ['balanced-100']: true }));
    }
    if(N>=50){
      const hasDirectLoop = edges.some(e=> (nodes.find(n=> n.id===e.from)?.type==='income') && (nodes.find(n=> n.id===e.to)?.type==='stock'));
      if(hasDirectLoop) setBadges(b=> ({ ...b, ['loop-30s']: true }));
    }
  }, [step, nodes, edges, history, stocks]);

  const [snapToGrid, setSnapToGrid] = useState(true);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [perturbPct, setPerturbPct] = useState(0);
  const [showSensitivity, setShowSensitivity] = useState(false);
  const [preset, setPreset] = useState<string>('custom');
  const [warnTicks, setWarnTicks] = useState(200);
  const [elasticityTarget, setElasticityTarget] = useState<string|null>(null);
  const [showContribLabels, setShowContribLabels] = useState(false);
  const [showIconLabels, setShowIconLabels] = useLocalStorageState<boolean>(`${LS_KEYS.ui}:showIconLabels`, false);
  const [layoutColGap, setLayoutColGap] = useState(220);
  const [layoutRowGap, setLayoutRowGap] = useState(90);
  const [layoutMarginX, setLayoutMarginX] = useState(40);
  const [layoutMarginY, setLayoutMarginY] = useState(20);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [glowStrength, setGlowStrength] = useState(1);
  const [showEdgeLabels, setShowEdgeLabels] = useState(false);
  const [showSankey, setShowSankey] = useState(false);
  const [activeTab, setActiveTab] = useState<'build'|'analyze'|'run'>('build');
  const [analysisTab, setAnalysisTab] = useState<'summary'|'sensitivity'|'chart'|'sankey'>('summary');
  const [moreOpen, setMoreOpen] = useState(false);
  const [showLayoutPanel, setShowLayoutPanel] = useState(true);
  const [showViewPanel, setShowViewPanel] = useState(true);
  const [showTools, setShowTools] = useState(false);
  useEffect(()=>{ if(stocks.length && !elasticityTarget) setElasticityTarget(stocks[0]); }, [stocks, elasticityTarget]);

  function addNode(type:EconNodeType){
    const base: Partial<EconNode> = type==='expense' ? { freq: 10 } : {};
    setNodes(arr=> [...arr, { id:uid(), type, name:type.charAt(0).toUpperCase()+type.slice(1), value: type==='stock'?0:1, x: 80 + Math.random()*260, y: 40 + Math.random()*160, ...base } as EconNode]);
  }
  function addNodeAt(type:EconNodeType, x:number, y:number){
    const base: Partial<EconNode> = type==='expense' ? { freq: 10 } : {};
    const id = uid();
    setNodesWithUndo(arr=> [...arr, { id, type, name:type.charAt(0).toUpperCase()+type.slice(1), value: type==='stock'?0:1, x, y, ...base } as EconNode]);
    return id;
  }
  function removeNode(id:string){ setNodes(arr=> arr.filter(n=> n.id!==id)); setEdges(arr=> arr.filter(e=> e.from!==id && e.to!==id)); }
  function addEdge(from:string, to:string){ if(!from || !to || from===to) return; setEdges(arr=> [...arr, { id:uid('e'), from, to, weight:1 }]); }
  function removeEdge(id:string){ setEdges(arr=> arr.filter(e=> e.id!==id)); }

  function autoLayout(){
  const order: readonly string[] = NODE_ORDER;
  const columns = new Map(order.map((t,i)=> [t,i] as const));
  const grouped = new Map<EconNodeType, EconNode[]>(order.map(t=> [t as EconNodeType, nodes.filter(n=> n.type===t)]));
    const indexInGroup = (n:EconNode)=> (grouped.get(n.type)||[]).findIndex(x=> x.id===n.id);
    const colGap = Math.max(80, layoutColGap);
    const rowGap = Math.max(40, layoutRowGap);
    setNodesWithUndo(arr=> arr.map(n=>{
      const col = columns.get(n.type) ?? order.length;
      const row = indexInGroup(n);
      return { ...n, x: layoutMarginX + col*colGap, y: layoutMarginY + row*rowGap };
    }));
  }

  function distributeSelectedType(){
    if(!selected) return;
    const ref = nodes.find(n=> n.id===selected); if(!ref) return;
  const order: readonly string[] = NODE_ORDER;
    const colIndex = Math.max(0, order.indexOf(ref.type));
    const targetX = layoutMarginX + colIndex * Math.max(80, layoutColGap);
    const typeNodes = nodes.filter(n=> n.type===ref.type).sort((a,b)=> a.y-b.y);
    const rowGap = Math.max(40, layoutRowGap);
    setNodesWithUndo(arr=> arr.map(n=>{
      if(n.type!==ref.type) return n;
      const idx = typeNodes.findIndex(t=> t.id===n.id);
      return { ...n, x: targetX, y: layoutMarginY + idx*rowGap };
    }));
  }

  function exportJSON(){ exportScenarioJSON({ nodes, edges }); }
  function exportCSV(){ exportHistoryCSV(history, stocks); }
  function saveScenario(){ saveScenarioIO({ nodes, edges }); setXp(x=> x+5); }
  function loadScenario(){ const s = loadScenarioIO(); if(s){ setNodes(s.nodes); setEdges(s.edges); } }
  function copyShareLink(){ try { const hash = buildShareHash({ nodes, edges }); const url=`${location.origin}/tools/game-economy-generator${hash}`; navigator.clipboard?.writeText(url); setXp(x=> x+5);} catch(_){} }
  useEffect(()=>{ if(typeof window==='undefined') return; const h=window.location.hash; const data = parseShareHash(h); if(data){ setNodes(data.nodes); setEdges(data.edges); } }, []);
  useEffect(()=>{ if(typeof window==='undefined') return; const seen=localStorage.getItem(LS_KEYS.walkthrough); if(!seen) setShowWalkthrough(true); }, []);

  const netSummary = useMemo(()=>{
    let inc = 0, exp = 0;
    for(const n of nodes){ if(n.type==='income') inc += n.value; if(n.type==='expense') exp += (n.value) / (n.freq??1); }
    return { incomePerTick: inc, expensePerTick: exp, netPerTick: inc-exp };
  }, [nodes]);

  // Balance analysis (per-tick approximate flows)
  const balance = useMemo(()=> analyzeBalance(nodes, edges, t), [nodes, edges, t]);

  // Sensitivity simulation overlays
  const simulate = useCallback((baseNodes:EconNode[], baseEdges:EconEdge[], ticks:number, factor:number)=> simulateEngine(baseNodes, baseEdges, ticks, factor), []);
  const overlayHistories = useMemo(()=>{
    if(!showSensitivity || perturbPct<=0) return [] as Array<{label:string; history:Array<{t:number;stocks:Record<string,number>}>}>;
    const ticks = Math.min(200, Math.max(50, history.length || duration));
    return [
      { label: `+${(perturbPct*100).toFixed(0)}%`, history: simulate(nodes, edges, ticks, 1+perturbPct) },
      { label: `-${(perturbPct*100).toFixed(0)}%`, history: simulate(nodes, edges, ticks, Math.max(0, 1-perturbPct)) },
    ];
  }, [showSensitivity, perturbPct, nodes, edges, history, duration, simulate]);

  // Depletion info: first stock reaching <=0 within warnTicks
  const depletion = useMemo<DepletionInfo>(()=>{
    try{
      const hist = simulate(nodes, edges, Math.max(1, warnTicks), 1);
      if(!hist.length) return { triggered:false } as DepletionInfo;
      for(const h of hist){
        for(const id of Object.keys(h.stocks)){
          if((h.stocks[id]??0) <= 0){
            const stockName = nodes.find(n=> n.id===id)?.name || id;
            return { triggered:true, tick:h.t, stockId:id, stockName } as DepletionInfo;
          }
        }
      }
      return { triggered:false } as DepletionInfo;
    }catch{ return { triggered:false } as DepletionInfo; }
  }, [nodes, edges, warnTicks, simulate]);

  // Elasticity per node: percent change in target stock per percent change in node value
  const elasticity = useMemo(()=>{
    const result: Record<string, number|null> = {};
    const target = (elasticityTarget && stocks.includes(elasticityTarget)) ? elasticityTarget : stocks[0];
    if(!target) return result;
    const T = Math.min(200, Math.max(50, history.length || duration));
    const baseHist = simulate(nodes, edges, T, 1);
    const base = baseHist[baseHist.length-1]?.stocks[target] ?? 0;
    const eps = perturbPct>0 ? perturbPct : 0.1;
    for(const n of nodes){
      if(n.type==='stock'){ result[n.id] = null; continue; }
      const plusNodes = nodes.map(x=> x.id===n.id? { ...x, value: x.value*(1+eps) } : { ...x });
      const minusNodes = nodes.map(x=> x.id===n.id? { ...x, value: Math.max(0, x.value*(1-eps)) } : { ...x });
      const plusHist = simulate(plusNodes, edges, T, 1);
      const minusHist = simulate(minusNodes, edges, T, 1);
      const sp = plusHist[plusHist.length-1]?.stocks[target] ?? 0;
      const sm = minusHist[minusHist.length-1]?.stocks[target] ?? 0;
      if(base<=0){ result[n.id] = null; }
      else { result[n.id] = (sp - sm) / (2*eps*base); }
    }
    return result;
  }, [nodes, edges, stocks, elasticityTarget, history.length, duration, perturbPct, simulate]);

  const topNegContributors = useMemo(()=>{
    const arr = Object.entries(balance.perNode).map(([id,v])=> ({ id, net:v.net||0 }));
    return arr.filter(x=> x.net<0).sort((a,b)=> a.net - b.net).slice(0,3).map(x=> ({ id:x.id, name: nodes.find(n=> n.id===x.id)?.name || x.id, net:x.net }));
  }, [balance, nodes]);

  // Presets
  function applyPreset(kind:string){
    setPreset(kind);
    if(kind==='idle'){
      const n: EconNode[] = [
        { id:'bank', type:'stock', name:'Bank', value:100, x:240, y:120 },
        { id:'idle', type:'income', name:'Idle Income', value:2, x:40, y:40 },
        { id:'ad', type:'income', name:'Ad Reward', value:15, x:40, y:180 },
        { id:'upgrade', type:'expense', name:'Auto Upgrade', value:5, freq:20, x:440, y:120 },
      ];
      const e: EconEdge[] = [
        { id:uid('e'), from:'idle', to:'bank', weight:1 },
        { id:uid('e'), from:'ad', to:'bank', weight:1 },
        { id:uid('e'), from:'upgrade', to:'bank', weight:1 },
      ];
      setNodes(n); setEdges(e);
    } else if(kind==='gacha'){
      const n: EconNode[] = [
        { id:'wallet', type:'stock', name:'Wallet', value:200, x:260, y:100 },
        { id:'daily', type:'income', name:'Daily Login', value:5, x:40, y:20 },
        { id:'pack', type:'expense', name:'Gacha Pull', value:30, freq:5, x:40, y:180 },
        { id:'promo', type:'modifier', name:'Promo Discount', value:-0.2, x:160, y:180, modKind:'percent' },
      ];
      const e: EconEdge[] = [
        { id:uid('e'), from:'daily', to:'wallet', weight:1 },
        { id:uid('e'), from:'pack', to:'wallet', weight:1 },
        { id:uid('e'), from:'promo', to:'pack', weight:1 },
      ];
      setNodes(n); setEdges(e);
    } else if(kind==='craft'){
      const n: EconNode[] = [
        { id:'gold', type:'stock', name:'Gold', value:150, x:260, y:40 },
        { id:'mine', type:'income', name:'Mine', value:8, x:40, y:20 },
        { id:'fee', type:'expense', name:'Crafting Fee', value:12, freq:8, x:260, y:180 },
        { id:'tax', type:'modifier', name:'Tax', value:0.05, x:380, y:180, modKind:'percent' },
      ];
      const e: EconEdge[] = [
        { id:uid('e'), from:'mine', to:'gold', weight:1 },
        { id:uid('e'), from:'fee', to:'gold', weight:1 },
        { id:uid('e'), from:'tax', to:'fee', weight:1 },
      ];
      setNodes(n); setEdges(e);
    }
  }

  function applyRecipe(kind:string){
    if(kind==='sink-source-demo'){
      const n: EconNode[] = [
        { id:'gold', type:'stock', name:'Gold', value:100, x:260, y:100 },
        { id:'farm', type:'income', name:'Farm', value:5, x:40, y:40 },
        { id:'tax', type:'expense', name:'Tax', value:2, freq:1, x:440, y:160 },
      ];
      const e: EconEdge[] = [
        { id:uid('e'), from:'farm', to:'gold', weight:1 },
        { id:uid('e'), from:'tax', to:'gold', weight:1 },
      ];
      setNodes(n); setEdges(e);
    } else if(kind==='economy-sink'){
      const n: EconNode[] = [
        { id:'coins', type:'stock', name:'Coins', value:200, x:260, y:80 },
        { id:'ads', type:'income', name:'Ads', value:3, x:40, y:20 },
        { id:'sub', type:'income', name:'Sub', value:1, x:40, y:140 },
        { id:'decay', type:'expense', name:'Decay', value:2, freq:1, x:440, y:80 },
      ];
      const e: EconEdge[] = [
        { id:uid('e'), from:'ads', to:'coins', weight:1 },
        { id:uid('e'), from:'sub', to:'coins', weight:1 },
        { id:uid('e'), from:'decay', to:'coins', weight:1 },
      ];
      setNodes(n); setEdges(e);
    } else if(kind==='promo-discount'){
      const n: EconNode[] = [
        { id:'bank', type:'stock', name:'Bank', value:120, x:260, y:80 },
        { id:'shop', type:'expense', name:'Shop Spend', value:20, freq:5, x:440, y:120 },
        { id:'promo', type:'modifier', name:'Promo -20%', value:-0.2, x:160, y:120, modKind:'percent' },
        { id:'daily', type:'income', name:'Daily', value:4, x:40, y:40 },
      ];
      const e: EconEdge[] = [
        { id:uid('e'), from:'daily', to:'bank', weight:1 },
        { id:uid('e'), from:'shop', to:'bank', weight:1 },
        { id:uid('e'), from:'promo', to:'shop', weight:1 },
      ];
      setNodes(n); setEdges(e);
    } else if(kind==='double-income'){
      const n: EconNode[] = [
        { id:'wallet', type:'stock', name:'Wallet', value:50, x:260, y:80 },
        { id:'salary', type:'income', name:'Salary', value:8, x:40, y:20 },
        { id:'bonus', type:'income', name:'Bonus', value:12, x:40, y:140 },
      ];
      const e: EconEdge[] = [
        { id:uid('e'), from:'salary', to:'wallet', weight:1 },
        { id:uid('e'), from:'bonus', to:'wallet', weight:1 },
      ];
      setNodes(n); setEdges(e);
    } else if(kind==='craft-transform'){
      const n: EconNode[] = [
        { id:'ore', type:'stock', name:'Ore', value:40, x:240, y:60 },
        { id:'fuel', type:'stock', name:'Fuel', value:20, x:240, y:140 },
        { id:'mine', type:'income', name:'Mine', value:4, x:40, y:40 },
        { id:'refine', type:'process', name:'Refinery', value:1, freq:2, inNeed:2, outGive:1, x:380, y:100 },
        { id:'ingot', type:'stock', name:'Ingots', value:0, x:520, y:100 },
      ];
      const e: EconEdge[] = [
        { id:uid('e'), from:'mine', to:'ore', weight:1 },
        { id:uid('e'), from:'ore', to:'refine', weight:1 },
        { id:uid('e'), from:'fuel', to:'refine', weight:1 },
        { id:uid('e'), from:'refine', to:'ingot', weight:1 },
      ];
      setNodes(n); setEdges(e);
    }
  }

  const [showParams, setShowParams] = useState(false);
  const [showEdges, setShowEdges] = useState(false);
  
  const [showHelp, setShowHelp] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showSave, setShowSave] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string|null>(null);

  // Wrap node/edge changes for undo
  function setNodesWithUndo(updater: (prev:EconNode[])=>EconNode[]){
    setUndoStack(stack=> [...stack, { nodes, edges }]);
    setRedoStack([]);
    setNodes(updater);
  }
  function setEdgesWithUndo(updater: (prev:EconEdge[])=>EconEdge[]){
    setUndoStack(stack=> [...stack, { nodes, edges }]);
    setRedoStack([]);
    setEdges(updater);
  }
  const undo = useCallback(()=>{
    if(undoStack.length){
      setRedoStack(stack=> [...stack, { nodes, edges }]);
      const last = undoStack[undoStack.length-1];
      setNodes(last.nodes); setEdges(last.edges);
      setUndoStack(stack=> stack.slice(0,-1));
    }
  }, [undoStack, nodes, edges]);
  const redo = useCallback(()=>{
    if(redoStack.length){
      setUndoStack(stack=> [...stack, { nodes, edges }]);
      const last = redoStack[redoStack.length-1];
      setNodes(last.nodes); setEdges(last.edges);
      setRedoStack(stack=> stack.slice(0,-1));
    }
  }, [redoStack, nodes, edges]);

  // Keyboard shortcuts
  useEffect(()=>{
    const onKey = (e: KeyboardEvent)=>{
      if(e.metaKey || e.ctrlKey){
        if(e.key.toLowerCase()==='k'){ setPaletteOpen(true); e.preventDefault(); return; }
        if(e.key==='z'){ undo(); e.preventDefault(); }
        if(e.key==='y'){ redo(); e.preventDefault(); }
        if(e.key==='f'){ setShowParams(true); e.preventDefault(); }
  if(e.key==='r'){ setActiveTab('analyze'); setAnalysisTab('chart'); e.preventDefault(); }
      }
      if(e.key === 'Delete' || e.key === 'Backspace'){
        if(editingNodeId){ removeNode(editingNodeId); setEditingNodeId(null); e.preventDefault(); }
        else if(selected){ removeNode(selected); e.preventDefault(); }
      }
  if(e.key==='?' || (e.shiftKey && e.key==='/')){ setShowHelp(v=> !v); e.preventDefault(); }
    };
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  }, [editingNodeId, selected, undo, redo]);

  // Memoized filtered nodes/edges for search
  const filteredNodes = useMemo(() => {
    if (!search) return nodes;
    const lower = search.toLowerCase();
    return nodes.filter(n => n.name.toLowerCase().includes(lower));
  }, [nodes, search]);

  const filteredEdges = useMemo(() => {
    if (!search) return edges;
    const lower = search.toLowerCase();
    return edges.filter(e => {
      const a = nodes.find(n => n.id === e.from);
      const b = nodes.find(n => n.id === e.to);
      return (e.label || '').toLowerCase().includes(lower) || (a?.name || '').toLowerCase().includes(lower) || (b?.name || '').toLowerCase().includes(lower);
    });
  }, [edges, search, nodes]);

  return (
    <div className="hud-panel p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="font-pixel text-retro-accent text-sm">Game Economy Generator</h1>
        <div className="flex items-center gap-3 text-[10px] font-pixel">
          <div className="flex items-center gap-2"><div className="h-2 w-32 bg-gray-700"><div className="h-2 bg-retro-accent" style={{ width: `${Math.min(100, (xp%100))}%` }} /></div><span>{xp} XP</span></div>
          <div className="flex items-center gap-1">
            {badges['first-run'] && <span title="First Simulation">🏁</span>}
            {badges['balanced-100'] && <span title="Balanced (±100)">⚖️</span>}
            {badges['surplus-500'] && <span title="Surplus 500+">💰</span>}
            {badges['deficit-500'] && <span title="Deficit">🚨</span>}
            {depletion.triggered && <span title={`Depletion: ${depletion.stockName} @ t=${depletion.tick} (≤0 within ${warnTicks})`}>⚠️</span>}
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2 items-stretch">
        <Panel className="p-2">
          <span className="uppercase text-[10px] opacity-70">Resource Flow Visualizer</span>
          <div className="relative">
            {showWalkthrough && (
              <div className="absolute left-2 right-2 top-2 z-30">
                <div className="p-2 border border-yellow-600 bg-black/90 rounded text-[10px] font-pixel flex items-center justify-between gap-2">
                  <div className="flex-1">
                    <div className="uppercase text-yellow-300 mb-1">Build a loop in 30 seconds</div>
                    <div>1) Add Income ➜ 2) Add Stock ➜ 3) Connect ➜ 4) Run 50 ticks</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="xs" onClick={()=> { applyPreset('idle'); setShowWalkthrough(false); localStorage.setItem('economy:walkthrough-seen','1'); }}>Try Idle</Button>
                    <Button size="xs" onClick={()=> { setShowWalkthrough(false); localStorage.setItem('economy:walkthrough-seen','1'); }}>Dismiss</Button>
                  </div>
                </div>
              </div>
            )}
            <div className="sticky top-0 z-20 flex items-center justify-center p-2">
              <div className="px-2 py-1 bg-black/70 border border-gray-700 rounded shadow-lg flex items-center gap-3 text-[10px] font-pixel backdrop-blur-sm w-full max-w-[1100px]">
                <div className="flex items-end gap-1">
                  <Button size="xs" variant="ghost" className={`${activeTab==='build' ? 'border-b-2 border-retro-accent text-retro-accent bg-white/5' : 'opacity-80'} rounded-none`} onClick={()=> setActiveTab('build')}>Build</Button>
                  <Button size="xs" variant="ghost" className={`${activeTab==='analyze' ? 'border-b-2 border-retro-accent text-retro-accent bg-white/5' : 'opacity-80'} rounded-none`} onClick={()=> setActiveTab('analyze')}>Analyze</Button>
                  <Button size="xs" variant="ghost" className={`${activeTab==='run' ? 'border-b-2 border-retro-accent text-retro-accent bg-white/5' : 'opacity-80'} rounded-none`} onClick={()=> setActiveTab('run')}>Run</Button>
                </div>
                <Button size="xs" variant="ghost" onClick={()=> setShowTools(true)} title="Open Tools">🧰 Tools</Button>
                <div className="flex-1" />
                {activeTab==='build' && (
                  <div className="flex items-center gap-2 opacity-70">
                    <span>Build mode</span>
                    <span className="hidden sm:inline">Zoom {(scale*100).toFixed(0)}%</span>
                  </div>
                )}
                {activeTab==='analyze' && (
                  <div className="flex items-center gap-2">
                    {stocks.length>0 && (
                      <label className="flex items-center gap-1"><span>Target</span>
                        <select value={elasticityTarget||''} onChange={e=> setElasticityTarget(e.target.value||null)} className="bg-retro-panel border border-gray-700 px-1 py-0.5">
                          {stocks.map(id=> <option key={id} value={id}>{nodes.find(n=> n.id===id)?.name||id}</option>)}
                        </select>
                      </label>
                    )}
                    <label className="flex items-center gap-1"><span>Perturb</span><input type="range" min={0} max={0.5} step={0.01} value={perturbPct} onChange={e=> setPerturbPct(parseFloat(e.target.value))} /></label>
                    <label className="flex items-center gap-1"><span>Warn</span><input type="number" value={warnTicks} onChange={e=> setWarnTicks(parseInt(e.target.value||'0'))} className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" /></label>
                  </div>
                )}
                {activeTab==='run' && (
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={running} onChange={e=> setRunning(e.target.checked)} /><span>Run</span></label>
                    <label className="flex items-center gap-1"><span>Tick</span><input type="range" min={50} max={1000} step={10} value={tickMs} onChange={e=> setTickMs(parseInt(e.target.value))} /></label>
                    <label className="flex items-center gap-1"><span>Dur</span><input type="number" value={duration} onChange={e=> setDuration(parseInt(e.target.value||'0'))} className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5"/></label>
                    <Button size="xs" onClick={()=> step()}>Step</Button>
                    <Button size="xs" onClick={()=> runFor(duration)} className={showWalkthrough? 'ring-2 ring-yellow-400 animate-pulse' : ''}>Run {duration}</Button>
                    <Button size="xs" variant="accent2" onClick={()=> { setHistory([]); setT(0); }}>Reset</Button>
                  </div>
                )}
                <div className="flex-1" />
                <input type="text" value={search} onChange={e=> setSearch(e.target.value)} placeholder="Search" className="px-1 py-0.5 bg-retro-panel border border-gray-700 text-[10px] w-32" />
                <Button size="xs" variant="ghost" onClick={undo}>Undo</Button>
                <Button size="xs" variant="ghost" onClick={redo}>Redo</Button>
                <div className="relative">
                  <Button size="xs" variant="ghost" onClick={()=> setMoreOpen(o=> !o)}>More ▾</Button>
                  {moreOpen && (
                    <div className="absolute right-0 mt-1 w-48 bg-black/90 border border-gray-700 rounded p-1 z-30">
                      <button className="w-full text-left px-2 py-1 hover:bg-white/10" onClick={()=> { exportJSON(); setMoreOpen(false); }}>Export JSON</button>
                      <button className="w-full text-left px-2 py-1 hover:bg-white/10" onClick={()=> { exportCSV(); setMoreOpen(false); }}>Export CSV</button>
                      <button className="w-full text-left px-2 py-1 hover:bg-white/10" onClick={()=> { document.getElementById('import-econ-json')?.click(); setMoreOpen(false); }}>Import JSON…</button>
                      <button className="w-full text-left px-2 py-1 hover:bg-white/10" onClick={()=> { saveScenario(); setMoreOpen(false); }}>Save</button>
                      <button className="w-full text-left px-2 py-1 hover:bg-white/10" onClick={()=> { loadScenario(); setMoreOpen(false); }}>Load</button>
                      <div className="my-1 border-t border-gray-700" />
                      <label className="flex items-center gap-2 px-2 py-1"><input type="checkbox" checked={showContribLabels} onChange={e=> setShowContribLabels(e.target.checked)} /><span>Contrib labels</span></label>
                      <label className="flex items-center gap-2 px-2 py-1"><input type="checkbox" checked={showIconLabels} onChange={e=> setShowIconLabels(e.target.checked)} /><span>Icon labels</span></label>
                      <label className="flex items-center gap-2 px-2 py-1"><input type="checkbox" checked={showHeatmap} onChange={e=> setShowHeatmap(e.target.checked)} /><span>Heatmap</span></label>
                      <label className="flex items-center gap-2 px-2 py-1"><input type="checkbox" checked={showEdgeLabels} onChange={e=> setShowEdgeLabels(e.target.checked)} /><span>Edge labels</span></label>
                      <label className="flex items-center gap-2 px-2 py-1"><span>Hot glow</span><input type="range" min={0} max={2} step={0.1} value={glowStrength} onChange={e=> setGlowStrength(parseFloat(e.target.value))} /></label>
                    </div>
                  )}
                </div>
              </div>
            </div>
            {showHelp && (
              <div className="absolute left-2 right-2 top-[56px] z-10">
                <div className="p-2 border border-gray-700 bg-black/80 rounded text-[10px] font-pixel">
                  <div className="uppercase opacity-70 mb-1">Quick Tips</div>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Drag nodes to move. Space/middle-drag to pan. Pinch or Cmd/Ctrl + wheel to zoom.</li>
                    <li>Create edges: drag from a node’s right dot to another node’s left dot.</li>
                    <li>Double-click a node to edit. Hover edges to edit weight.</li>
                    <li>Run/Step the sim; adjust tick speed and duration.</li>
                    <li>Use Presets or Recipes to get started fast; Search filters nodes/edges.</li>
                    <li>Sensitivity overlays: compare ± perturbations; export CSV/PNG.</li>
                    <li>Summary shows per-node In/Out/Net and Elasticity (target selectable).</li>
                    <li>Warnings flag depletion; highlighted nodes are top net-negative contributors.</li>
                  </ul>
                </div>
              </div>
            )}
            <div className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2 group">
              <div className="relative">
                <Button size="sm" variant="ghost" className="rounded-full w-10 h-10" title="Parameters" onClick={()=> setShowParams(v=> !v)}>⚙️</Button>
                <div className={`absolute left-1/2 -translate-x-1/2 top-10 text-[10px] ${showIconLabels? '' : 'hidden group-hover:block'}`}>Parameters</div>
              </div>
              <div className="relative">
                <Button size="sm" variant="ghost" className="rounded-full w-10 h-10" title="Edges" onClick={()=> setShowEdges(v=> !v)}>🔗</Button>
                <div className={`absolute left-1/2 -translate-x-1/2 top-10 text-[10px] ${showIconLabels? '' : 'hidden group-hover:block'}`}>Edges</div>
              </div>
            </div>
            <div className="absolute left-2 bottom-2 z-20 flex items-center gap-2">
              <Button size="sm" variant="ghost" className="rounded-full w-10 h-10" title="Help" onClick={()=> setShowHelp(v=> !v)}>ℹ️</Button>
            </div>
            <div className="absolute right-2 bottom-2 z-20 flex items-center gap-2 group">
              <div className="relative">
                <Button size="sm" variant="ghost" className="rounded-full w-10 h-10" title="Export" onClick={()=> setShowExport(v=> !v)}>📤</Button>
                <div className={`absolute left-1/2 -translate-x-1/2 top-10 text-[10px] ${showIconLabels? '' : 'hidden group-hover:block'}`}>Export</div>
              </div>
              <div className="relative">
                <Button size="sm" variant="ghost" className="rounded-full w-10 h-10" title="Save/Load" onClick={()=> setShowSave(v=> !v)}>💾</Button>
                <div className={`absolute left-1/2 -translate-x-1/2 top-10 text-[10px] ${showIconLabels? '' : 'hidden group-hover:block'}`}>Save/Load</div>
              </div>
              <div className="relative">
                <Button size="sm" variant="ghost" className="rounded-full w-10 h-10" title="Import JSON" onClick={()=> document.getElementById('import-econ-json')?.click()}>📥</Button>
                <div className={`absolute left-1/2 -translate-x-1/2 top-10 text-[10px] ${showIconLabels? '' : 'hidden group-hover:block'}`}>Import</div>
              </div>
              <input id="import-econ-json" type="file" accept="application/json" style={{ display: 'none' }} onChange={e => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = evt => {
                  try {
                    const data = JSON.parse(evt.target?.result as string);
                    if (data.nodes && data.edges) {
                      setNodes(data.nodes);
                      setEdges(data.edges);
                    }
                  } catch (err) { alert('Invalid JSON file.'); }
                };
                reader.readAsText(file);
                e.target.value = '';
              }} />
              <Button size="sm" variant="ghost" className="rounded-full w-10 h-10" title="Export JSON" onClick={exportJSON}>🗄️</Button>
              {edges.length===0 && (
                <div className="absolute left-1/2 -translate-x-1/2 -top-20 text-center text-[10px] opacity-80 animate-pulse pointer-events-none">
                  <div className="mb-1">No edges yet — drag from ➡️ to ⬅️ to connect nodes</div>
                  <div className="text-[9px] opacity-70">Tip: use Presets or add nodes on the left</div>
                </div>
              )}
            </div>

            <div style={{ paddingTop: showHelp ? 130 : 56, paddingBottom: 64 }}>
            <GraphWorld
              nodes={filteredNodes}
              edges={filteredEdges}
              snapToGrid={snapToGrid}
              scale={scale}
              pan={pan}
              setScale={setScale}
              setPan={setPan}
              selected={selected}
              setSelected={setSelected}
              onAddEdge={(from,to)=> setEdgesWithUndo(arr=> [...arr, { id:uid('e'), from, to, weight:1 }])}
              onRemoveEdge={(id)=> setEdgesWithUndo(arr=> arr.filter(e=> e.id!==id))}
              onUpdateEdge={(id,weight)=> setEdgesWithUndo(arr=> arr.map(x=> x.id===id? { ...x, weight }: x))}
              onMoveNode={(id,x,y)=> setNodesWithUndo(arr=> arr.map(n=> n.id===id? { ...n, x, y }: n))}
              onEditNode={(id)=> setEditingNodeId(id)}
              onAddNodeAt={(type,x,y)=> addNodeAt(type,x,y)}
              onUpdateNode={(id,patch)=> setNodesWithUndo(arr=> arr.map(n=> n.id===id? { ...n, ...patch }: n))}
              onAutoLayout={autoLayout}
              gridSize={gridSize}
              sources={balance.sources}
              sinks={balance.sinks}
              bottlenecks={balance.bottlenecks}
              hotEdges={balance.hotEdges}
              highlightNodes={depletion.triggered ? new Set(topNegContributors.map(c=> c.id)) : undefined}
              showContribLabels={showContribLabels}
              perNodeNet={balance.perNode}
              showHeatmap={showHeatmap}
              glowStrength={glowStrength}
              showEdgeLabels={showEdgeLabels}
              history={history}
            />
            </div>

            {/* Inline edge weight editor overlay */}
            {(() => {
              const activeEdgeId = hoverEdge ?? pinnedEdge;
              if (!activeEdgeId) return null;
              const e = edges.find(x => x.id === activeEdgeId); if (!e) return null;
              const a = nodes.find(n => n.id === e.from); const b = nodes.find(n => n.id === e.to); if (!a || !b) return null;
              const ax = pan.x + (a.x + NODE_W + handleR) * scale, ay = pan.y + (a.y + NODE_H / 2) * scale;
              const bx = pan.x + (b.x - handleR) * scale, by = pan.y + (b.y + NODE_H / 2) * scale;
              const c1x = ax + 40 * scale, c1y = ay, c2x = bx - 40 * scale, c2y = by;
              const mid = { x: ((ax + 3 * c1x + 3 * c2x + bx) / 8), y: ((ay + 3 * c1y + 3 * c2y + by) / 8) };
              return (
                <EdgeEditor
                  left={mid.x}
                  top={mid.y}
                  weight={e.weight}
                  setWeight={w => setEdges(arr => arr.map(x => x.id === activeEdgeId ? { ...x, weight: w } : x))}
                  remove={() => { removeEdge(activeEdgeId); setHoverEdge(null); setPinnedEdge(null); }}
                  close={() => { setPinnedEdge(null); setHoverEdge(null); }}
                />
              );
            })()}
            {/* Inline node editor overlay */}
            {editingNodeId && (() => {
              const n = nodes.find(x => x.id === editingNodeId); if (!n) return null;
              const left = pan.x + (n.x + NODE_W / 2) * scale; const top = pan.y + Math.max(8, n.y) * scale;
              return (
                <NodeEditor
                  node={n}
                  left={left}
                  top={top}
                  setNodes={setNodes}
                  removeNode={removeNode}
                  close={() => setEditingNodeId(null)}
                />
              );
            })()}
          </div>
        </Panel>
        {activeTab==='analyze' && (
          <Panel className="p-2">
            <div className="flex items-center justify-between">
              <div className="uppercase text-[10px] opacity-70">Analysis</div>
              <div className="flex items-center gap-2 text-[10px] font-pixel">
                <Button size="xs" variant={analysisTab==='summary'?'accent2':'ghost'} onClick={()=> { setAnalysisTab('summary'); setShowSensitivity(false); }}>Summary</Button>
                <Button size="xs" variant={analysisTab==='sensitivity'?'accent2':'ghost'} onClick={()=> { setAnalysisTab('sensitivity'); setShowSensitivity(true); }}>Sensitivity</Button>
                <Button size="xs" variant={analysisTab==='chart'?'accent2':'ghost'} onClick={()=> { setAnalysisTab('chart'); setShowSensitivity(false); }}>Chart</Button>
                <Button size="xs" variant={analysisTab==='sankey'?'accent2':'ghost'} onClick={()=> { setAnalysisTab('sankey'); setShowSensitivity(false); }}>Sankey</Button>
              </div>
            </div>
            {analysisTab==='summary' && (
              <>
                <div className="uppercase text-[10px] opacity-70 mb-2">Balance Summary</div>
                <div className="text-[10px] grid grid-cols-12 gap-2">
                  <div className="col-span-12">Income/t: <span className="text-green-300">{netSummary.incomePerTick.toFixed(2)}</span> | Expense/t: <span className="text-red-300">{netSummary.expensePerTick.toFixed(2)}</span> | Net/t: <span className={netSummary.netPerTick>=0? 'text-green-300':'text-red-300'}>{netSummary.netPerTick.toFixed(2)}</span></div>
                  {depletion.triggered && (
                    <div className="col-span-12 text-orange-300">Warning: <span className="font-bold">{depletion.stockName}</span> depletes at t=<span className="font-bold">{depletion.tick}</span>. Top net-negative contributors: {topNegContributors.map(c=> `${c.name} (${c.net.toFixed(2)})`).join(', ') || '—'}</div>
                  )}
                  <div className="col-span-12 grid grid-cols-12 gap-1">
                    <div className="col-span-4 font-bold">Node</div>
                    <div className="col-span-2">In</div>
                    <div className="col-span-2">Out</div>
                    <div className="col-span-2">Net</div>
                    <div className="col-span-2">Elas</div>
                    {nodes.map(n=> (
                      <React.Fragment key={n.id}>
                        <div className={`col-span-4 truncate ${balance.bottlenecks.has(n.id)?'text-yellow-300':''} ${balance.sources.has(n.id)?'text-green-300':''} ${balance.sinks.has(n.id)?'text-red-300':''}`}>{n.name}</div>
                        <div className="col-span-2">{(balance.perNode[n.id]?.in||0).toFixed(2)}</div>
                        <div className="col-span-2">{(balance.perNode[n.id]?.out||0).toFixed(2)}</div>
                        <div className={`col-span-2 ${((balance.perNode[n.id]?.net||0)>=0)?'text-green-300':'text-red-300'}`}>{(balance.perNode[n.id]?.net||0).toFixed(2)}</div>
                        <div className="col-span-2">{elasticity[n.id]===null? '—' : (elasticity[n.id]||0).toFixed(2)}</div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </>
            )}
            {analysisTab==='sensitivity' && (
              <div className="text-[10px] opacity-70">Sensitivity overlays are active on the Chart (dashed). Adjust Perturb in the top bar.</div>
            )}
            {analysisTab==='sankey' && (
              <SankeyPanel nodes={nodes} edges={edges} perEdge={balance.perEdge} />
            )}
            {analysisTab==='chart' && (
              <ChartPanel
                history={history}
                stocks={stocks}
                nodes={nodes.map(n=> ({ id:n.id, name:n.name }))}
                overlays={overlayHistories}
                marker={depletion.triggered ? { t: depletion.tick, label: `${depletion.stockName}` } : undefined}
              />
            )}
          </Panel>
        )}
        {showTools && (
          <div className="fixed inset-0 z-40" onMouseDown={()=> setShowTools(false)}>
            <div className="absolute inset-0 bg-black/50" />
            <div className="absolute left-0 top-0 bottom-0 w-[320px] bg-gray-900 border-r border-gray-700" onMouseDown={e=> e.stopPropagation()}>
              <div className="flex items-center justify-between p-2 border-b border-gray-700">
                <div className="uppercase text-[10px] opacity-70">Tools</div>
                <Button size="xs" variant="ghost" onClick={()=> setShowTools(false)}>Close</Button>
              </div>
              <div className="p-2 overflow-auto h-full text-[10px]">
                <div className="mb-3 border border-gray-700">
                  <div className="px-2 py-1 uppercase opacity-70 border-b border-gray-700">Add</div>
                  <div className="p-2 flex flex-wrap gap-1">
                    <Button size="xs" onClick={()=> addNode('income')}>+ Income</Button>
                    <Button size="xs" onClick={()=> addNode('stock')}>+ Stock</Button>
                    <Button size="xs" onClick={()=> addNode('expense')}>+ Expense</Button>
                    <Button size="xs" onClick={()=> addNode('modifier')}>+ Modifier</Button>
                    <Button size="xs" onClick={()=> addNode('process')}>+ Process</Button>
                  </div>
                </div>
                <div className="mb-3 border border-gray-700">
                  <div className="px-2 py-1 uppercase opacity-70 border-b border-gray-700">Presets</div>
                  <div className="p-2">
                    <select value={preset} onChange={e=> applyPreset(e.target.value)} className="w-full bg-retro-panel border border-gray-700 px-1 py-0.5">
                      <option value="custom">Custom</option>
                      <option value="idle">Idle</option>
                      <option value="gacha">Gacha</option>
                      <option value="craft">Crafting</option>
                    </select>
                  </div>
                </div>
                <div className="mb-3 border border-gray-700">
                  <div className="px-2 py-1 uppercase opacity-70 border-b border-gray-700">Recipes</div>
                  <div className="p-2">
                    <select defaultValue="" onChange={e=> { const v=e.target.value; if(v){ applyRecipe(v); (e.target as HTMLSelectElement).value=''; } }} className="w-full bg-retro-panel border border-gray-700 px-1 py-0.5">
                      <option value="" disabled>Choose…</option>
                      <option value="sink-source-demo">Sink/Source Demo</option>
                      <option value="economy-sink">Economy Sink</option>
                      <option value="promo-discount">Promo Discount</option>
                      <option value="double-income">Double Income</option>
                      <option value="craft-transform">Crafting Transformer</option>
                    </select>
                  </div>
                </div>
                <div className="mb-3 border border-gray-700">
                  <div className="px-2 py-1 uppercase opacity-70 border-b border-gray-700">Quick</div>
                  <div className="p-2 flex flex-wrap gap-1">
                    <Button size="xs" onClick={()=> { setScale(1); setPan({x:0,y:0}); }}>Fit</Button>
                    <Button size="xs" onClick={autoLayout}>Auto layout</Button>
                    <Button size="xs" variant="ghost" onClick={distributeSelectedType} disabled={!selected}>Distribute</Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        {showParams && (
          <div className="fixed inset-0 z-40" onMouseDown={()=> setShowParams(false)}>
            <div className="absolute inset-0 bg-black/50" />
            <div className="absolute right-0 top-0 bottom-0 w-[360px] bg-gray-900 border-l border-gray-700" onMouseDown={e=> e.stopPropagation()}>
              <div className="flex items-center justify-between p-2 border-b border-gray-700">
                <div className="uppercase text-[10px] opacity-70">Parameters</div>
                <Button size="xs" variant="ghost" onClick={()=> setShowParams(false)}>Close</Button>
              </div>
              <div className="p-2 overflow-auto h-full">
                <div className="mb-3 border border-gray-700">
                  <button className="w-full flex items-center justify-between px-2 py-1 text-[10px] uppercase opacity-70 hover:bg-white/5" onClick={()=> setShowLayoutPanel(v=> !v)}>
                    <span>Layout</span><span>{showLayoutPanel? '−':'+'}</span>
                  </button>
                  {showLayoutPanel && (
                    <div className="p-2 text-[10px] grid grid-cols-2 gap-2">
                      <label className="col-span-2 flex items-center gap-1"><input type="checkbox" checked={snapToGrid} onChange={e=> setSnapToGrid(e.target.checked)} /><span>Snap to grid</span></label>
                      <label className="col-span-2 flex items-center gap-1"><span>Grid</span>
                        <select value={gridSize} onChange={e=> setGridSize(parseInt(e.target.value))} className="bg-retro-panel border border-gray-700 px-1 py-0.5">
                          {GRID_SIZES.map(s=> <option key={s} value={s}>{s}px</option>)}
                        </select>
                      </label>
                      <label className="col-span-1 flex items-center justify-between gap-2"><span>Col gap</span><input type="number" value={layoutColGap} onChange={e=> setLayoutColGap(parseInt(e.target.value||'0'))} className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" /></label>
                      <label className="col-span-1 flex items-center justify-between gap-2"><span>Row gap</span><input type="number" value={layoutRowGap} onChange={e=> setLayoutRowGap(parseInt(e.target.value||'0'))} className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" /></label>
                      <div className="col-span-2 flex items-center gap-2">
                        <Button size="xs" onClick={autoLayout}>Auto layout</Button>
                        <Button size="xs" variant="ghost" onClick={distributeSelectedType} disabled={!selected}>Distribute type</Button>
                        <Button size="xs" variant="ghost" onClick={()=> { setScale(1); setPan({x:0,y:0}); }}>Fit</Button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="mb-3 border border-gray-700">
                  <button className="w-full flex items-center justify-between px-2 py-1 text-[10px] uppercase opacity-70 hover:bg-white/5" onClick={()=> setShowViewPanel(v=> !v)}>
                    <span>View</span><span>{showViewPanel? '−':'+'}</span>
                  </button>
                  {showViewPanel && (
                    <div className="p-2 text-[10px] grid grid-cols-2 gap-2">
                      <label className="col-span-2 flex items-center gap-1"><input type="checkbox" checked={showHeatmap} onChange={e=> setShowHeatmap(e.target.checked)} /><span>Heatmap</span></label>
                      <label className="col-span-2 flex items-center gap-1"><input type="checkbox" checked={showEdgeLabels} onChange={e=> setShowEdgeLabels(e.target.checked)} /><span>Edge labels</span></label>
                      <label className="col-span-2 flex items-center gap-1"><input type="checkbox" checked={showContribLabels} onChange={e=> setShowContribLabels(e.target.checked)} /><span>Contrib labels</span></label>
                      <label className="col-span-2 flex items-center gap-1"><input type="checkbox" checked={showIconLabels} onChange={e=> setShowIconLabels(e.target.checked)} /><span>Icon labels</span></label>
                      <label className="col-span-2 flex items-center gap-2"><span>Glow</span><input type="range" min={0} max={2} step={0.1} value={glowStrength} onChange={e=> setGlowStrength(parseFloat(e.target.value))} className="flex-1" /></label>
                    </div>
                  )}
                </div>
                <ParametersPanel
                  nodes={nodes}
                  selected={selected}
                  addNode={addNode}
                  setNodes={setNodes}
                  removeNode={removeNode}
                />
              </div>
            </div>
          </div>
        )}
        {showEdges && (
          <div className="fixed inset-0 z-40" onMouseDown={()=> setShowEdges(false)}>
            <div className="absolute inset-0 bg-black/50" />
            <div className="absolute right-0 top-0 bottom-0 w-[360px] bg-gray-900 border-l border-gray-700" onMouseDown={e=> e.stopPropagation()}>
              <div className="flex items-center justify-between p-2 border-b border-gray-700">
                <div className="uppercase text-[10px] opacity-70">Edges</div>
                <Button size="xs" variant="ghost" onClick={()=> setShowEdges(false)}>Close</Button>
              </div>
              <div className="p-2 overflow-auto h-full">
                <EdgesPanel
                  nodes={nodes}
                  edges={edges}
                  setEdges={setEdges}
                  removeEdge={removeEdge}
                />
              </div>
            </div>
          </div>
        )}
        {paletteOpen && (
          <div className="fixed inset-0 z-50" onMouseDown={()=> setPaletteOpen(false)}>
            <div className="absolute inset-0 bg-black/50"></div>
            <div className="absolute left-1/2 top-24 -translate-x-1/2 w-[520px] p-2 bg-gray-900 border border-gray-700 rounded shadow-xl" onMouseDown={e=> e.stopPropagation()}>
              <input autoFocus placeholder="Type a command… (e.g., add income)" className="w-full bg-black/50 border border-gray-700 px-2 py-1 text-[12px] font-pixel mb-2"
                     value={paletteQuery} onChange={e=> setPaletteQuery(e.target.value)} onKeyDown={e=> { if(e.key==='Escape'){ setPaletteOpen(false); } if(e.key==='Enter'){ const q=paletteQuery.trim().toLowerCase(); if(q.startsWith('add ')){ const t=q.split(' ')[1]; if(t==='income'||t==='expense'||t==='stock'||t==='modifier'){ addNode(t as EconNodeType); } } else if(q==='auto layout'){ autoLayout(); } else if(q==='fit'){ setScale(1); setPan({x:0,y:0}); } setPaletteOpen(false); setPaletteQuery(''); } }} />
              <div className="text-[10px] font-pixel grid grid-cols-2 gap-2">
                <div>
                  <div className="opacity-70 mb-1">Add</div>
                  <div className="flex gap-1 flex-wrap">
                    <Button size="xs" onClick={()=> { addNode('income'); setPaletteOpen(false); }}>Income</Button>
                    <Button size="xs" onClick={()=> { addNode('expense'); setPaletteOpen(false); }}>Expense</Button>
                    <Button size="xs" onClick={()=> { addNode('modifier'); setPaletteOpen(false); }}>Modifier</Button>
                    <Button size="xs" onClick={()=> { addNode('stock'); setPaletteOpen(false); }}>Stock</Button>
                  </div>
                </div>
                <div>
                  <div className="opacity-70 mb-1">Actions</div>
                  <div className="flex gap-1 flex-wrap">
                    <Button size="xs" onClick={()=> { autoLayout(); setPaletteOpen(false); }}>Auto Layout</Button>
                    <Button size="xs" onClick={()=> { distributeSelectedType(); setPaletteOpen(false); }} disabled={!selected}>Distribute Type</Button>
                    <Button size="xs" onClick={()=> { setScale(1); setPan({x:0,y:0}); setPaletteOpen(false); }}>Fit</Button>
                    <Button size="xs" onClick={()=> { setShowParams(true); setPaletteOpen(false); }}>Open Parameters</Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Command Palette Overlay (appended for readability)
// Rendered near the root return above, controlled by paletteOpen