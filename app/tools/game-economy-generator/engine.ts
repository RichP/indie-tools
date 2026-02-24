/**
 * Simulation and analysis engine (pure functions)
 *
 * Conventions:
 * - Time advances in ticks (integers starting at 1 for simulate loop)
 * - Income: adds value to outgoing stocks each tick
 * - Expense: subtracts cost on trigger ticks (freq); modifiers apply as percent or decaying percent
 * - Process: consumes input stock batches (inNeed per input edge) and produces outputs (outGive per output edge)
 * - Analyze functions estimate per-tick flows for summary (not a full-step sim)
 */
import { EconEdge, EconNode } from './types';

export function simulate(baseNodes: EconNode[], baseEdges: EconEdge[], ticks: number, factor: number){
  const outs = new Map<string, EconEdge[]>(); const ins = new Map<string, EconEdge[]>();
  baseEdges.forEach(e=> { outs.set(e.from, [...(outs.get(e.from)||[]), e]); ins.set(e.to, [...(ins.get(e.to)||[]), e]); });
  const nodesCopy: EconNode[] = baseNodes.map(n=> ({ ...n, value: n.value * factor }));
  const hist: Array<{ t:number; stocks: Record<string, number> }> = [];
  const getPercent = (expenseId:string, time:number)=>{
    let percent=0; for(const e of ins.get(expenseId)||[]){ const from = nodesCopy.find(n=> n.id===e.from); if(from && from.type==='modifier'){ const kind=from.modKind||'percent'; if(kind==='percent') percent += from.value*e.weight; else { const k=from.k??1; percent += (from.value/(1+k*Math.max(0,time)))*e.weight; } } }
    return percent;
  };
  for(let tt=1; tt<=ticks; tt++){
    const delta: Record<string, number> = Object.fromEntries(nodesCopy.map(n=> [n.id, 0]));
    for(const n of nodesCopy){
      if(n.type==='income'){
        for(const e of outs.get(n.id)||[]){ delta[e.to] = (delta[e.to]||0) + n.value * e.weight; }
      } else if(n.type==='expense'){
        const freq = n.freq??1; const trigger = freq<=1 || (tt % freq===0);
        if(trigger){ const cost = n.value * (1 + getPercent(n.id, tt)); for(const e of outs.get(n.id)||[]){ delta[e.to] = (delta[e.to]||0) - cost * e.weight; } }
      } else if(n.type==='process'){
        const freq = n.freq??1; const trigger = freq<=1 || (tt % freq===0);
        if(trigger){
          const insE = Array.from((ins.get(n.id)||[]));
          const outsE = Array.from((outs.get(n.id)||[]));
          const capacity = Math.max(0, n.value||0);
          let batches = capacity;
          for(const ie of insE){ const from = nodesCopy.find(x=> x.id===ie.from); if(from && from.type==='stock'){ const need = Math.max(0, (n.inNeed??1) * ie.weight); if(need>0){ batches = Math.min(batches, Math.floor((from.value + (delta[from.id]||0)) / need)); } } }
          batches = Math.max(0, Math.floor(batches));
          if(batches>0){
            for(const ie of insE){ const from = nodesCopy.find(x=> x.id===ie.from); if(from && from.type==='stock'){ const need = Math.max(0, (n.inNeed??1) * ie.weight); if(need>0){ delta[from.id] = (delta[from.id]||0) - need * batches; } } }
            for(const oe of outsE){ const give = Math.max(0, (n.outGive??1) * oe.weight); delta[oe.to] = (delta[oe.to]||0) + give * batches; }
          }
        }
      }
    }
    for(const n of nodesCopy){ if(n.type==='stock'){ n.value = Math.max(0, n.value + (delta[n.id]||0)); } }
    const stockIds = nodesCopy.filter(n=> n.type==='stock').map(n=> n.id);
    hist.push({ t: tt, stocks: Object.fromEntries(stockIds.map(id=> [id, nodesCopy.find(n=> n.id===id)?.value||0])) });
  }
  return hist;
}

export function analyzeBalance(nodes: EconNode[], edges: EconEdge[], tCurrent:number){
  const perNode: Record<string, { in:number; out:number; net:number }> = Object.fromEntries(nodes.map(n=> [n.id, { in:0, out:0, net:0 }]));
  const perEdge: Record<string, number> = {};
  const addFlow = (eid:string, from:string, to:string, f:number)=>{
    perEdge[eid] = (perEdge[eid]||0) + Math.abs(f);
    if(perNode[from]) perNode[from].out += Math.abs(f);
    if(perNode[to]){ perNode[to].in += Math.abs(f); perNode[to].net += f; }
  };
  const ins = new Map<string, EconEdge[]>(); const outs = new Map<string, EconEdge[]>();
  edges.forEach(e=> { outs.set(e.from, [...(outs.get(e.from)||[]), e]); ins.set(e.to, [...(ins.get(e.to)||[]), e]); });
  const percentCache = new Map<string, number>();
  const getPercent = (expenseId:string)=>{
    if(percentCache.has(expenseId)) return percentCache.get(expenseId)!;
    const inEdges = ins.get(expenseId) || [];
    let percent = 0;
    for(const e of inEdges){ const from = nodes.find(n=> n.id===e.from); if(from && from.type==='modifier'){ const kind=from.modKind||'percent'; if(kind==='percent') percent += from.value*e.weight; else { const k=from.k??1; percent += (from.value/(1+k*Math.max(0,tCurrent)))*e.weight; } } }
    percentCache.set(expenseId, percent); return percent;
  };
  for(const e of edges){ const from = nodes.find(n=> n.id===e.from); if(!from) continue; const toId = e.to; if(from.type==='income'){ const f = from.value * e.weight; addFlow(e.id, from.id, toId, f); } else if(from.type==='expense'){ const freq = from.freq??1; const perTickCost = (from.value*(1+getPercent(from.id))) / (freq>1?freq:1); const f = -perTickCost * e.weight; addFlow(e.id, from.id, toId, f); } else if(from.type==='process'){ const freq=from.freq??1; const rate=(from.value||0)/(freq>1?freq:1); const f=(from.outGive??1)*rate*e.weight; addFlow(e.id, from.id, toId, f); } }
  for(const p of nodes){ if(p.type==='process'){ const freq=p.freq??1; const rate=(p.value||0)/(freq>1?freq:1); for(const ie of (ins.get(p.id)||[])){ const stock = nodes.find(n=> n.id===ie.from && n.type==='stock'); if(!stock) continue; const need=(p.inNeed??1) * rate * ie.weight; const f=-need; const eid=ie.id; perEdge[eid]=(perEdge[eid]||0)+Math.abs(f); if(perNode[stock.id]){ perNode[stock.id].out += Math.abs(f); perNode[stock.id].net += f; } if(perNode[p.id]){ perNode[p.id].in += Math.abs(f); perNode[p.id].net += f; } } } }
  const throughput = Object.fromEntries(Object.entries(perNode).map(([id,v])=> [id, v.in+v.out]));
  const bottlenecks = new Set<string>(Object.entries(throughput).sort((a,b)=> b[1]-a[1]).slice(0,3).map(([id])=> id));
  const hotEdges = new Set<string>(Object.entries(perEdge).sort((a,b)=> b[1]-a[1]).slice(0,3).map(([id])=> id));
  const sources = new Set<string>(nodes.filter(n=> n.type==='income' && (perNode[n.id]?.out||0)>0).map(n=> n.id));
  const sinks = new Set<string>(Object.entries(perNode).filter(([id,v])=> v.net<0).map(([id])=> id));
  return { perNode, perEdge, bottlenecks, hotEdges, sources, sinks };
}
