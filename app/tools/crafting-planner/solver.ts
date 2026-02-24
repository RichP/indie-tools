// Lightweight solver scaffolding for Crafting Planner
// Keeps logic isolated so we can later swap in a real optimizer.

export type Item = { id: string; name: string; basePrice?: number };
export type Tier = { id: string; name: string; priceFactor: number };
export type Station = { id: string; name: string; speedBonusPct?: number };
export type Recipe = {
  id: string;
  name?: string;
  stationId?: string;
  outputs: { item: string; qty: number; tier?: string; chance?: number }[];
  inputs: { item: string; qty: number; tier?: string }[];
  timeSec?: number;
  machines?: number;
  enabled?: boolean;
  tags?: string[];
  priority?: number;
};

export type DepNode = { itemId: string; tier: string };

export type SolveOptions = {
  objective: 'minCost' | 'minStationTime' | 'minPower';
  includeTags: string[];
  excludeTags: string[];
  depNodes: DepNode[];
  target: { id: string; tier: string; mode: 'qty' | 'rate'; rateUnit: 'perMin' | 'perSec'; qty?: number; rate?: number };
  autoAllocate: boolean;
  stationCaps?: Record<string, number | undefined>;
  fixedLocks?: Record<string, string>; // item@tier -> recipeId (do not change)
};

export type SolveInput = {
  items: Item[];
  tiers: Tier[];
  stations: Station[];
  recipes: Recipe[];
};

export type SolveResult = {
  locks: Record<string, string>; // item@tier -> recipeId
  machines?: Record<string, number>; // recipeId -> machines
  warnings?: string[];
};

export function solveScenario(data: SolveInput, opts: SolveOptions): SolveResult {
  const { items, tiers, stations } = data;
  let { recipes } = data;
  // Only consider enabled recipes
  recipes = recipes.filter(r => r.enabled !== false);

  const include = opts.includeTags.map(s => s.trim()).filter(Boolean);
  const exclude = opts.excludeTags.map(s => s.trim()).filter(Boolean);

  const clamps = {
    chance: (c?: number) => Math.max(0, Math.min(1, c ?? 1)),
  };

  const pickFor = (itemId: string, tierId?: string, bannedStations?: Set<string>): Recipe | undefined => {
    const t = tierId || 'normal';
    let cands = recipes.filter(r => r.outputs.some(o => o.item === itemId && (o.tier || 'normal') === t));
    if (include.length) cands = cands.filter(r => include.every(tag => (r.tags || []).includes(tag)));
    if (exclude.length) cands = cands.filter(r => exclude.every(tag => !(r.tags || []).includes(tag)));
    if (bannedStations && bannedStations.size > 0) {
      const filtered = cands.filter(r => !r.stationId || !bannedStations.has(r.stationId));
      if (filtered.length > 0) cands = filtered;
    }
    if (cands.length === 0) return undefined;
    if (cands.length === 1) return cands[0];

    if (opts.objective === 'minCost') {
      const costPerUnit = (r: Recipe) => {
        const out = r.outputs.find(o => o.item === itemId && (o.tier || 'normal') === t);
        const expected = Math.max(1e-6, (out?.qty || 0) * clamps.chance(out?.chance));
        const sum = r.inputs.reduce((acc, inp) => {
          const it = items.find(i => i.id === inp.item);
          const tr = tiers.find(x => x.id === (inp.tier || 'normal'));
          const price = (it?.basePrice || 0) * (tr?.priceFactor || 1);
          return acc + price * inp.qty;
        }, 0);
        return sum / expected;
      };
      return cands.sort((a, b) => costPerUnit(a) - costPerUnit(b))[0];
    }

    // minStationTime (or minPower placeholder using same metric)
    const timePerUnit = (r: Recipe) => {
      const out = r.outputs.find(o => o.item === itemId && (o.tier || 'normal') === t);
      const expected = Math.max(1e-6, (out?.qty || 0) * clamps.chance(out?.chance));
      const st = stations.find(s => s.id === r.stationId);
      const eff = (r.timeSec || 60) * Math.max(0.1, 1 - (st?.speedBonusPct || 0) / 100);
      return eff / expected;
    };
    return cands.sort((a, b) => timePerUnit(a) - timePerUnit(b))[0];
  };

  // Helper: compute machines and warnings using current locks
  const computeMachinesAndWarnings = (locks: Record<string, string>) => {
    const chosenFor = (itemId: string, tierId?: string): Recipe | undefined => {
      const t = tierId || 'normal';
      const rid = locks[`${itemId}@${t}`];
      if (!rid) return undefined;
      return recipes.find(r => r.id === rid);
    };

    let machines: Record<string, number> | undefined;
    let warnings: string[] | undefined;

    if (opts.target.mode === 'rate' && opts.autoAllocate) {
      const reqCycles = new Map<string, number>();
      const ratePerMin = opts.target.rateUnit === 'perMin' ? (opts.target.rate || 0) : (opts.target.rate || 0) * 60;

      const walk = (itemId: string, rate: number, tierId?: string) => {
        const r = chosenFor(itemId, tierId);
        if (!r) return;
        const out = r.outputs.find(o => o.item === itemId && (o.tier || 'normal') === (tierId || 'normal'));
        const expected = Math.max(1e-6, (out?.qty || 0) * clamps.chance(out?.chance));
        const cycles = rate / expected;
        reqCycles.set(r.id, (reqCycles.get(r.id) || 0) + cycles);
        r.inputs.forEach(inp => walk(inp.item, inp.qty * cycles, inp.tier || 'normal'));
      };
      walk(opts.target.id, ratePerMin, opts.target.tier);

      machines = {};
      for (const r of recipes) {
        const need = reqCycles.get(r.id) || 0;
        if (!need) continue;
        const st = stations.find(s => s.id === r.stationId);
        const eff = (r.timeSec || 60) * Math.max(0.1, 1 - (st?.speedBonusPct || 0) / 100);
        const cpm = 60 / Math.max(1e-6, eff);
        machines[r.id] = Math.ceil(need / Math.max(1e-6, cpm));
      }

      if (opts.stationCaps) {
        const totals: Record<string, number> = {};
        for (const [rid, m] of Object.entries(machines)) {
          const r = recipes.find(x => x.id === rid);
          if (!r?.stationId) continue;
          totals[r.stationId] = (totals[r.stationId] || 0) + m;
        }
        warnings = [];
        for (const [sid, cap] of Object.entries(opts.stationCaps)) {
          if (cap == null) continue;
          const used = totals[sid] || 0;
          if (used > cap) warnings.push(`Station ${stations.find(s => s.id === sid)?.name || sid}: need ${used}, cap ${cap}`);
        }
      }
    }
    return { machines, warnings } as const;
  };

  // 1) Choose a candidate for each dep node (respect fixed locks)
  let locks: Record<string, string> = { ...(opts.fixedLocks || {}) };
  for (const n of opts.depNodes) {
    const key = `${n.itemId}@${n.tier}`;
    if (locks[key]) continue;
    const pick = pickFor(n.itemId, n.tier);
    if (pick) locks[`${n.itemId}@${n.tier}`] = pick.id;
  }

  // 2) If station caps are provided, attempt to re-pick away from capped stations
  let { machines, warnings } = computeMachinesAndWarnings(locks);
  if (opts.stationCaps && machines) {
    const overCapped = () => {
      const totals: Record<string, number> = {};
      for (const [rid, m] of Object.entries(machines!)) {
        const r = recipes.find(x => x.id === rid);
        if (!r?.stationId) continue;
        totals[r.stationId] = (totals[r.stationId] || 0) + m;
      }
      const overs: string[] = [];
      for (const [sid, cap] of Object.entries(opts.stationCaps!)) {
        if (cap == null) continue;
        const used = totals[sid] || 0;
        if (used > cap) overs.push(sid);
      }
      return overs;
    };

    let overs = overCapped();
    let attempts = 0;
    while (overs.length > 0 && attempts < 3) {
      attempts++;
      const banned = new Set<string>(overs);
      const nextLocks: Record<string, string> = { ...locks };
      for (const n of opts.depNodes) {
        const currentRid = nextLocks[`${n.itemId}@${n.tier}`];
        if ((opts.fixedLocks || {})[`${n.itemId}@${n.tier}`]) continue; // do not change fixed locks
        const current = currentRid ? recipes.find(r => r.id === currentRid) : undefined;
        // If current recipe uses a capped station, try to re-pick
        if (!current?.stationId || !banned.has(current.stationId)) continue;
        const alt = pickFor(n.itemId, n.tier, banned);
        if (alt) nextLocks[`${n.itemId}@${n.tier}`] = alt.id;
      }
      locks = nextLocks;
      const computed = computeMachinesAndWarnings(locks);
      machines = computed.machines;
      warnings = computed.warnings;
      if (!machines) break;
      overs = overCapped();
      // If still over, loop; otherwise we finish
    }
  }

  // If we are in rate mode, attempt an LP solve for cycles per recipe
  if (opts.target.mode === 'rate') {
    const lp = buildAndSolveLP({ items, tiers, stations, recipes }, opts);
    if (lp && lp.success) {
      const c = lp.cycles; // recipeId -> cycles per minute
      const recMachines: Record<string, number> = {};
      for (const r of recipes) {
        const cycles = c[r.id] || 0;
        if (cycles <= 0) continue;
        const st = stations.find(s => s.id === r.stationId);
        const eff = (r.timeSec || 60) * Math.max(0.1, 1 - (st?.speedBonusPct || 0) / 100);
        const cpm = 60 / Math.max(1e-6, eff);
        recMachines[r.id] = Math.ceil(cycles / Math.max(1e-6, cpm));
      }
      const newLocks: Record<string, string> = { ...(opts.fixedLocks || {}) };
      for (const n of opts.depNodes) {
        const key = `${n.itemId}@${n.tier}`;
        if (newLocks[key]) continue;
        // pick recipe with highest contribution to this item
        let bestRid: string | undefined;
        let bestVal = 0;
        for (const r of recipes) {
          const out = r.outputs.find(o => o.item === n.itemId && (o.tier || 'normal') === n.tier);
          if (!out) continue;
          const expected = Math.max(1e-6, (out.qty || 0) * clamps.chance(out.chance));
          const val = (c[r.id] || 0) * expected;
          if (val > bestVal + 1e-9) { bestVal = val; bestRid = r.id; }
        }
        if (bestRid) newLocks[key] = bestRid;
      }
      const warningsLP: string[] = [];
      if (opts.stationCaps) {
        const totals: Record<string, number> = {};
        for (const [rid, m] of Object.entries(recMachines)) {
          const r = recipes.find(x => x.id === rid);
          if (!r?.stationId) continue;
          totals[r.stationId] = (totals[r.stationId] || 0) + m;
        }
        for (const [sid, cap] of Object.entries(opts.stationCaps)) {
          if (cap == null) continue;
          const used = totals[sid] || 0;
          if (used > cap) warningsLP.push(`Station ${stations.find(s => s.id === sid)?.name || sid}: need ${used}, cap ${cap}`);
        }
      }
      return { locks: newLocks, machines: recMachines, warnings: warningsLP };
    }
  }

  return { locks, machines, warnings };
}

// ------------------------ LP Builder (Two-Phase Simplex) ------------------------
type LPModel = {
  // Maximize c^T x subject to A x <= b, x >= 0 (will be built from mixed constraints internally)
  A: number[][];
  b: number[];
  c: number[]; // objective (maximize)
};

function buildAndSolveLP(data: SolveInput, opts: SolveOptions): { success: boolean; cycles: Record<string, number> } | null {
  const { items, tiers, stations } = data;
  let { recipes } = data;
  recipes = recipes.filter(r => r.enabled !== false);

  // Apply tag filters
  const include = opts.includeTags.map(s => s.trim()).filter(Boolean);
  const exclude = opts.excludeTags.map(s => s.trim()).filter(Boolean);
  recipes = recipes.filter(r => (include.length === 0 || include.every(t => (r.tags || []).includes(t))) && (exclude.length === 0 || exclude.every(t => !(r.tags || []).includes(t))));

  // Respect fixed locks: if an item@tier is locked to rid, remove other recipes that output that item@tier
  if (opts.fixedLocks) {
    const lockMap = new Map<string, string>(Object.entries(opts.fixedLocks));
    recipes = recipes.filter(r => {
      // If any of r's outputs are locked to a different recipe, drop r
      for (const o of r.outputs) {
        const key = `${o.item}@${o.tier || 'normal'}`;
        const rid = lockMap.get(key);
        if (rid && rid !== r.id) return false;
      }
      return true;
    });
  }

  // Gather item@tier keys from deps and from recipes
  const itemKeys = new Set<string>();
  for (const n of opts.depNodes) itemKeys.add(`${n.itemId}@${n.tier}`);
  for (const r of recipes) {
    for (const o of r.outputs) itemKeys.add(`${o.item}@${o.tier || 'normal'}`);
    for (const i of r.inputs) itemKeys.add(`${i.item}@${i.tier || 'normal'}`);
  }
  // Ensure target key exists
  const targetKey = `${opts.target.id}@${opts.target.tier}`;
  itemKeys.add(targetKey);

  const itemArr = Array.from(itemKeys);
  const itemIndex = new Map<string, number>(itemArr.map((k, i) => [k, i] as const));

  // Variables:
  // - For each recipe r: c_r cycles/min
  // - For each item key k: y_k raw import amount per minute
  const varIndexRecipe = new Map<string, number>();
  let varCount = 0;
  for (const r of recipes) { varIndexRecipe.set(r.id, varCount++); }
  const firstItemVar = varCount;
  for (let i = 0; i < itemArr.length; i++) varCount++;

  // Constraints rows: collect as generic inequalities of type >= or <= then normalize.
  type Row = { a: number[]; sense: 'le' | 'ge'; rhs: number };
  const rows: Row[] = [];

  // Balance constraints for each item
  const ratePerMin = opts.target.rateUnit === 'perMin' ? (opts.target.rate || 0) : (opts.target.rate || 0) * 60;
  for (const key of itemArr) {
    const a = new Array(varCount).fill(0);
    // sum_r (net_{r,key}) c_r + y_key >= demand_key
    for (const r of recipes) {
      const vidx = varIndexRecipe.get(r.id)!;
      const out = r.outputs.filter(o => `${o.item}@${o.tier || 'normal'}` === key);
      const sumOut = out.reduce((acc, o) => acc + Math.max(1e-6, (o.qty || 0) * Math.max(0, Math.min(1, o.chance ?? 1))), 0);
      const inp = r.inputs.filter(i => `${i.item}@${i.tier || 'normal'}` === key);
      const sumIn = inp.reduce((acc, i) => acc + (i.qty || 0), 0);
      const net = sumOut - sumIn;
      if (Math.abs(net) > 0) a[vidx] += net;
    }
    const yIdx = firstItemVar + (itemIndex.get(key) as number);
    a[yIdx] = 1; // import var coefficient
    const demand = key === targetKey ? ratePerMin : 0;
    rows.push({ a, sense: 'ge', rhs: demand });
  }

  // Station cap constraints: sum_r c_r / cpm(r) <= cap
  if (opts.stationCaps) {
    for (const [sid, cap] of Object.entries(opts.stationCaps)) {
      if (cap == null) continue;
      const a = new Array(varCount).fill(0);
      for (const r of recipes) {
        if (r.stationId !== sid) continue;
        const st = stations.find(s => s.id === r.stationId);
        const eff = (r.timeSec || 60) * Math.max(0.1, 1 - (st?.speedBonusPct || 0) / 100);
        const cpm = 60 / Math.max(1e-6, eff);
        const vidx = varIndexRecipe.get(r.id)!;
        a[vidx] = 1 / Math.max(1e-6, cpm);
      }
      rows.push({ a, sense: 'le', rhs: cap });
    }
  }

  // Build Phase 2 objective
  const obj = new Array(varCount).fill(0);
  if (opts.objective === 'minCost') {
    // Maximize -sum price(y_k) => minimize cost
    for (let i = 0; i < itemArr.length; i++) {
      const key = itemArr[i];
      const [iid, tierId] = key.split('@');
      const it = items.find(x => x.id === iid);
      const tr = tiers.find(t => t.id === tierId);
      const price = (it?.basePrice || 0) * (tr?.priceFactor || 1);
      obj[firstItemVar + i] = -price;
    }
  } else {
    // Min station time (or power placeholder): maximize negative time
    for (const r of recipes) {
      const st = stations.find(s => s.id === r.stationId);
      const eff = (r.timeSec || 60) * Math.max(0.1, 1 - (st?.speedBonusPct || 0) / 100);
      obj[varIndexRecipe.get(r.id)!] = -eff;
    }
  }

  // Solve using two-phase simplex supporting ≥ via artificials
  const sol = simplexTwoPhase(rows, obj);
  if (!sol || !sol.feasible) return null;

  const x = sol.x;
  const cycles: Record<string, number> = {};
  for (const r of recipes) cycles[r.id] = x[varIndexRecipe.get(r.id)!] || 0;
  return { success: true, cycles };
}

type SimplexSolution = { feasible: boolean; x: number[]; obj: number } | null;
type SimplexRow = { a: number[]; sense: 'le' | 'ge'; rhs: number };

function simplexTwoPhase(rows: SimplexRow[], obj: number[]): SimplexSolution {
  const eps = 1e-8;
  // Standardize: build tableau with slacks for <= and surplus+artificial for >=
  const nVars = obj.length;
  let A: number[][] = [];
  let b: number[] = [];
  const varNames: string[] = [];
  for (let j = 0; j < nVars; j++) varNames.push(`x${j}`);
  let baseIndex: number[] = [];
  let colCount = nVars;
  const artCols: number[] = [];
  const rowTypes: ('le' | 'ge')[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const row = r.a.slice();
    // Ensure RHS >= 0 by multiplying if needed
    let sense: 'le' | 'ge' = r.sense;
    let rhs = r.rhs;
    if (rhs < 0) { // flip
      for (let k = 0; k < row.length; k++) row[k] = -row[k];
      rhs = -rhs;
      sense = sense === 'le' ? 'ge' : 'le';
    }
    if (sense === 'le') {
      // Add slack
      const slackCol = new Array(rows.length).fill(0).map(() => 0);
      // Expand existing columns for this new slack
      for (const rr of A) rr.push(0);
      row.push(1); // this row's slack
      varNames.push(`s${i}`);
      baseIndex.push(colCount); // slack starts basic
      colCount++;
      A.push(row);
      b.push(rhs);
      rowTypes.push('le');
    } else { // 'ge'
      // Add surplus (-1) and artificial (+1)
      for (const rr of A) rr.push(0);
      row.push(-1); // surplus
      varNames.push(`u${i}`);
      colCount++;
      for (const rr of A) rr.push(0);
      row.push(1); // artificial
      varNames.push(`a${i}`);
      artCols.push(colCount); // artificial column index
      baseIndex.push(colCount); // artificial starts basic
      colCount++;
      A.push(row);
      b.push(rhs);
      rowTypes.push('ge');
    }
  }

  // Phase 1 objective: minimize sum of artificials => maximize -sum artificials
  let z = new Array(colCount).fill(0);
  for (const ac of artCols) z[ac] = -1;
  // Build tableau objective row taking into account artificials in basis: add their rows to objective
  let objRow = z.slice();
  for (let i = 0; i < A.length; i++) {
    const basicCol = baseIndex[i];
    if (artCols.includes(basicCol)) {
      // objective += row
      for (let j = 0; j < colCount; j++) objRow[j] += A[i][j];
    }
  }
  let rhsObj = 0;
  for (let i = 0; i < A.length; i++) {
    const basicCol = baseIndex[i];
    if (artCols.includes(basicCol)) rhsObj += b[i];
  }

  // Simplex pivot for maximize
  const pivot = (rowIdx: number, colIdx: number) => {
    const pivotVal = A[rowIdx][colIdx];
    if (Math.abs(pivotVal) < eps) return false;
    // normalize pivot row
    const inv = 1 / pivotVal;
    for (let j = 0; j < colCount; j++) A[rowIdx][j] *= inv;
    b[rowIdx] *= inv;
    // eliminate others
    for (let i = 0; i < A.length; i++) if (i !== rowIdx) {
      const factor = A[i][colIdx];
      if (Math.abs(factor) < eps) continue;
      for (let j = 0; j < colCount; j++) A[i][j] -= factor * A[rowIdx][j];
      b[i] -= factor * b[rowIdx];
    }
    // objective
    const f = objRow[colIdx];
    if (Math.abs(f) > eps) {
      for (let j = 0; j < colCount; j++) objRow[j] -= f * A[rowIdx][j];
      rhsObj -= f * b[rowIdx];
    }
    baseIndex[rowIdx] = colIdx;
    return true;
  };

  const chooseEntering = () => {
    let best = -1, bestVal = eps;
    for (let j = 0; j < colCount; j++) {
      if (objRow[j] > bestVal) { bestVal = objRow[j]; best = j; }
    }
    return best;
  };
  const chooseLeaving = (colIdx: number) => {
    let row = -1; let best = Infinity;
    for (let i = 0; i < A.length; i++) {
      const a = A[i][colIdx];
      if (a > eps) {
        const ratio = b[i] / a;
        if (ratio < best - eps) { best = ratio; row = i; }
      }
    }
    return row;
  };

  let iter = 0, maxIter = 200 + A.length * colCount;
  while (iter++ < maxIter) {
    const ent = chooseEntering();
    if (ent === -1) break; // optimal
    const lev = chooseLeaving(ent);
    if (lev === -1) return null; // unbounded/infeasible
    pivot(lev, ent);
  }
  // Check feasibility: objective should be ~0 and artificials non-basic or zero
  if (Math.abs(rhsObj) > 1e-6) return { feasible: false, x: [], obj: 0 };

  // Remove artificial columns from tableau
  const toRemove = new Set<number>(artCols);
  const keepCols: number[] = [];
  for (let j = 0; j < colCount; j++) if (!toRemove.has(j)) keepCols.push(j);
  const mapCol = new Map<number, number>();
  keepCols.forEach((c, idx) => mapCol.set(c, idx));
  A = A.map(row => keepCols.map(c => row[c]));
  colCount = keepCols.length;
  // Fix baseIndex mapping
  baseIndex = baseIndex.map(c => mapCol.get(c) as number);

  // Phase 2: set real objective (maximize) as provided obj, adjusted to current columns
  const fullObj = new Array(keepCols.length).fill(0);
  for (let j = 0; j < keepCols.length; j++) fullObj[j] = obj[keepCols[j]] || 0;
  objRow = fullObj.slice();
  rhsObj = 0;
  // Make objective consistent with current basis: subtract c_b * row_b
  for (let i = 0; i < A.length; i++) {
    const bc = baseIndex[i];
    const cb = objRow[bc];
    if (Math.abs(cb) > eps) {
      for (let j = 0; j < colCount; j++) objRow[j] -= cb * A[i][j];
      rhsObj -= cb * b[i];
    }
  }

  iter = 0;
  while (iter++ < maxIter) {
    const ent = (() => {
      let best = -1, bestVal = eps;
      for (let j = 0; j < colCount; j++) if (objRow[j] > bestVal) { bestVal = objRow[j]; best = j; }
      return best;
    })();
    if (ent === -1) break;
    const lev = chooseLeaving(ent);
    if (lev === -1) return null;
    // pivot in reduced tableau
    const pivotVal = A[lev][ent];
    const inv = 1 / pivotVal;
    for (let j = 0; j < colCount; j++) A[lev][j] *= inv;
    b[lev] *= inv;
    for (let i = 0; i < A.length; i++) if (i !== lev) {
      const factor = A[i][ent];
      if (Math.abs(factor) < eps) continue;
      for (let j = 0; j < colCount; j++) A[i][j] -= factor * A[lev][j];
      b[i] -= factor * b[lev];
    }
    const f = objRow[ent];
    if (Math.abs(f) > eps) {
      for (let j = 0; j < colCount; j++) objRow[j] -= f * A[lev][j];
      rhsObj -= f * b[lev];
    }
    baseIndex[lev] = ent;
  }

  // Extract solution for original variables (not including slacks)
  const x: number[] = new Array(keepCols.length).fill(0);
  for (let i = 0; i < A.length; i++) x[baseIndex[i]] = b[i];
  const fullX: number[] = new Array(obj.length).fill(0);
  for (let j = 0; j < keepCols.length; j++) fullX[keepCols[j]] = x[j];
  return { feasible: true, x: fullX, obj: rhsObj };
}
