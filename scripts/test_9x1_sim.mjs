// Quick sanity test for Banner 9+1 pool-aware simulation
// Common 70 (A), Rare 25 (A), Epic 5 (B)

function hashSeed(str){
  let h = 2166136261 >>> 0;
  for(let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return h >>> 0;
}

function lcg(seed){
  let state = seed >>> 0;
  return ()=> { state = (1664525*state + 1013904223) >>> 0; return state / 4294967296; };
}

const items = [
  { name: 'Common', weight: 70, pool: 'A' },
  { name: 'Rare', weight: 25, pool: 'A' },
  { name: 'Epic', weight: 5, pool: 'B' },
];
const poolOrder = ['A','B'];
const composition = { A: 9, B: 1 };
const trials = 50000; // rolls
const picksPerRollEff = composition.A + composition.B; // 10

// Build pools
const pools = new Map();
for(const name of poolOrder){ pools.set(name, { idx: [], total: 0 }); }
for(let i=0;i<items.length;i++){
  const p = items[i].pool || poolOrder[0];
  if(!pools.has(p)) pools.set(p, { idx: [], total: 0 });
  const entry = pools.get(p); entry.idx.push(i); entry.total += items[i].weight;
}

const counts = new Array(items.length).fill(0);
const rnd = lcg(hashSeed('test'));

function pickOne(poolName){
  const pool = pools.get(poolName);
  if(!pool || pool.idx.length===0 || pool.total<=0) return -1;
  let tot=0; for(const i of pool.idx){ tot += items[i].weight; }
  let r = rnd()*tot;
  for(const i of pool.idx){ const w = items[i].weight; if(w<=0) continue; if(r<w) return i; r-=w; }
  return pool.idx[0];
}

for(let t=0;t<trials;t++){
  for(const name of poolOrder){
    const c = composition[name] || 0; if(c<=0) continue;
    for(let k=0;k<c;k++){
      const idx = pickOne(name);
      if(idx>=0) counts[idx]++;
    }
  }
}

const totalDraws = trials * picksPerRollEff;
const observed = counts.map(c=> c/totalDraws);

// Expected per-draw probability under composition
const compTotal = Object.values(composition).reduce((s,v)=> s+(v||0), 0) || 1;
const expected = items.map(it=>{
  const pn = it.pool || poolOrder[0];
  const pt = pools.get(pn)?.total || 0;
  const q = (composition[pn]||0)/compTotal;
  return pt>0 && q>0 ? q * (it.weight/pt) : 0;
});

function pct(x){ return (x*100).toFixed(3)+'%'; }

console.log('Banner 9+1 sanity check');
console.log('Trials (rolls):', trials, 'Total draws:', totalDraws);
console.table(items.map((it,i)=> ({ item: it.name, expected: pct(expected[i]), observed: pct(observed[i]), diffPct: ((observed[i]-expected[i])*100).toFixed(3)+'%' })));

// Group odds: match Epic only
const pDrawEpic = expected[2]; // 0.1 expected
const K = compTotal; // 10
const pRollEpic = 1 - Math.pow(1 - pDrawEpic, K);
const desired = 0.90; // 90%
const rollsFor90 = Math.ceil(Math.log(1 - desired) / Math.log(1 - pRollEpic));
console.log('Group Odds (Epic): per-draw', pct(pDrawEpic), 'per-roll', pct(pRollEpic), 'rolls for 90%:', rollsFor90);
