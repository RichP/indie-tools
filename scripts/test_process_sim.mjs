// Quick simulation for Crafting Transformer (process node)
// Mirrors logic in Client.tsx step()/simulate()

function uid(prefix='n'){ return prefix + Math.random().toString(36).slice(2,8); }

/**
 * @typedef {{id:string, from:string, to:string, weight:number}} Edge
 * @typedef {{
 *   id:string;
 *   type:'income'|'expense'|'modifier'|'stock'|'process';
 *   name:string;
 *   value:number;
 *   x?:number; y?:number;
 *   freq?:number; modKind?:'percent'|'decay'; k?:number;
 *   inNeed?:number; outGive?:number;
 * }} Node
 */

// Build nodes/edges for the Crafting Transformer recipe
const nodes = /** @type {Node[]} */ ([
  { id:'ore', type:'stock', name:'Ore', value:40 },
  { id:'fuel', type:'stock', name:'Fuel', value:20 },
  { id:'mine', type:'income', name:'Mine', value:4 },
  { id:'refine', type:'process', name:'Refinery', value:1, freq:2, inNeed:2, outGive:1 },
  { id:'ingot', type:'stock', name:'Ingots', value:0 },
]);
const edges = /** @type {Edge[]} */ ([
  { id:uid('e'), from:'mine', to:'ore', weight:1 },
  { id:uid('e'), from:'ore', to:'refine', weight:1 },
  { id:uid('e'), from:'fuel', to:'refine', weight:1 },
  { id:uid('e'), from:'refine', to:'ingot', weight:1 },
]);

function indexGraph(edges){
  const outs = new Map(); const ins = new Map();
  for(const e of edges){
    outs.set(e.from, [...(outs.get(e.from)||[]), e]);
    ins.set(e.to, [...(ins.get(e.to)||[]), e]);
  }
  return { outs, ins };
}

function simulate(baseNodes, baseEdges, ticks){
  const { outs, ins } = indexGraph(baseEdges);
  const nodesCopy = baseNodes.map(n=> ({...n}));
  const history = [];
  for(let tt=1; tt<=ticks; tt++){
    const delta = Object.fromEntries(nodesCopy.map(n=> [n.id, 0]));
    for(const n of nodesCopy){
      if(n.type==='income'){
        for(const e of (outs.get(n.id)||[])) delta[e.to] = (delta[e.to]||0) + n.value * e.weight;
      } else if(n.type==='expense'){
        const freq = n.freq??1; const trigger = freq<=1 || (tt % freq === 0);
        if(trigger){ const cost = n.value; for(const e of (outs.get(n.id)||[])) delta[e.to] = (delta[e.to]||0) - cost * e.weight; }
      } else if(n.type==='process'){
        const freq = n.freq??1; const trigger = freq<=1 || (tt % freq === 0);
        if(trigger){
          const insE = Array.from((ins.get(n.id)||[]));
          const outsE = Array.from((outs.get(n.id)||[]));
          const capacity = Math.max(0, n.value||0);
          let batches = capacity;
          for(const ie of insE){
            const from = nodesCopy.find(x=> x.id===ie.from);
            if(from && from.type==='stock'){
              const need = Math.max(0, (n.inNeed??1) * ie.weight);
              if(need>0){ batches = Math.min(batches, Math.floor((from.value + (delta[from.id]||0)) / need)); }
            }
          }
          batches = Math.max(0, Math.floor(batches));
          if(batches>0){
            for(const ie of insE){ const from = nodesCopy.find(x=> x.id===ie.from); if(from && from.type==='stock'){ const need = Math.max(0, (n.inNeed??1) * ie.weight); if(need>0){ delta[from.id] = (delta[from.id]||0) - need * batches; } } }
            for(const oe of outsE){ const give = Math.max(0, (n.outGive??1) * oe.weight); delta[oe.to] = (delta[oe.to]||0) + give * batches; }
          }
        }
      }
    }
    for(const n of nodesCopy){ if(n.type==='stock'){ n.value = Math.max(0, n.value + (delta[n.id]||0)); } }
    history.push({ t: tt, stocks: Object.fromEntries(nodesCopy.filter(n=> n.type==='stock').map(n=> [n.id, n.value])) });
  }
  return history;
}

const hist = simulate(nodes, edges, 20);
const last = hist[hist.length-1].stocks;
console.log('Final stocks after 20 ticks:', last);
console.log('Expected: ore≈100, fuel≈0, ingot≈10');
