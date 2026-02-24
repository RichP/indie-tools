"use client";
import React, { RefObject } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import InfoPopover from '@/components/InfoPopover';
import type { Item, Tier, Station, Recipe } from '../types';

type Props = {
  analysisBottlenecks: string[];
  recipeFilter: string;
  setRecipeFilter: (s: string) => void;
  recipeFilterInputRef: RefObject<HTMLInputElement | null>;
  showActiveChainOnly: boolean;
  setShowActiveChainOnly: (b: boolean) => void;
  activeChainRecipeIds: Set<string>;
  mode: 'qty' | 'rate';
  rateUnit: 'perMin' | 'perSec';
  targetRate: number;
  target: string;
  targetTier: string;
  items: Item[];
  tiers: Tier[];
  stations: Station[];
  recipes: Recipe[];
  setRecipes: React.Dispatch<React.SetStateAction<Recipe[]>>;
  altLocks: Record<string, string>;
  setAltLocks: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  getRecipeFor: (itemId: string, tierId?: string) => Recipe | undefined;
  exportRecipesCSV: () => void;
  exportRecipeInputsCSV: () => void;
  exportRecipeOutputsCSV: () => void;
  stackVertically?: boolean;
};

export default function RecipesPanel({
  analysisBottlenecks,
  recipeFilter,
  setRecipeFilter,
  recipeFilterInputRef,
  showActiveChainOnly,
  setShowActiveChainOnly,
  activeChainRecipeIds,
  mode,
  rateUnit,
  targetRate,
  target,
  targetTier,
  items,
  tiers,
  stations,
  recipes,
  setRecipes,
  altLocks,
  setAltLocks,
  getRecipeFor,
  exportRecipesCSV,
  exportRecipeInputsCSV,
  exportRecipeOutputsCSV,
  stackVertically = false,
}: Props){
  return (
    <Panel className="p-2">
      <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">
        <span className="flex-1">Recipes {mode==='rate' && analysisBottlenecks.length>0 && <span className="text-orange-400">• Bottlenecks: {analysisBottlenecks.length}</span>}</span>
        <input ref={recipeFilterInputRef} placeholder="Filter recipes…" className="bg-retro-panel border border-gray-700 px-1 py-0.5 text-[10px]" value={recipeFilter} onChange={e=> setRecipeFilter(e.target.value)} />
        <label className="flex items-center gap-1 text-[10px]"><input type="checkbox" checked={showActiveChainOnly} onChange={e=> setShowActiveChainOnly(e.target.checked)} />Chain only</label>
        <Button size="xs" variant="ghost" onClick={exportRecipesCSV}>CSV</Button>
        <Button size="xs" variant="ghost" onClick={exportRecipeInputsCSV} title="Recipe Inputs CSV">Inputs</Button>
        <Button size="xs" variant="ghost" onClick={exportRecipeOutputsCSV} title="Recipe Outputs CSV">Outputs</Button>
        {mode==='rate' && (
          <Button size="xs" variant="primary" onClick={()=>{
            const req = new Map<string, number>();
            const walk = (itemId:string, ratePerMin:number, tierId?:string)=>{
              const r = getRecipeFor(itemId, tierId); if(!r) return;
              const out = r.outputs.find(o=> o.item===itemId && (o.tier||'normal')===(tierId||'normal'))!;
              const expected = Math.max(1e-6, (out?.qty||0) * Math.max(0, Math.min(1, out?.chance ?? 1)));
              const cycles = ratePerMin / expected;
              req.set(r.id, (req.get(r.id)||0)+cycles);
              r.inputs.forEach(inp=> walk(inp.item, inp.qty * cycles, inp.tier||'normal'));
            };
            const rate = rateUnit==='perMin' ? targetRate : targetRate*60;
            walk(target, rate, targetTier);
            setRecipes(arr=> arr.map(r=>{
              const need = req.get(r.id)||0; if(!need) return r;
              const station = stations.find(s=> s.id===r.stationId);
              const eff = (r.timeSec||60) * Math.max(0.1, 1 - (station?.speedBonusPct||0)/100);
              const cpm = 60/Math.max(1e-6, eff);
              const machines = Math.ceil(need / Math.max(1e-6, cpm));
              return { ...r, machines: Math.max(r.machines||0, machines) };
            }));
          }}>Auto-allocate</Button>
        )}
      </div>
      <div className="text-[11px] font-pixel flex flex-col gap-2 py-2">
        {recipes
          .map((r, idx)=> ({ r, idx }))
          .filter(({ r })=> {
            const q = recipeFilter.trim().toLowerCase(); if(!q) return true;
            const inName = (r.name||'').toLowerCase().includes(q) || r.id.toLowerCase().includes(q);
            const outputNames = r.outputs.map(o=> items.find(i=> i.id===o.item)?.name || o.item);
            const inOutputs = outputNames.some(n=> n.toLowerCase().includes(q));
            return inName || inOutputs;
          })
          .filter(({ r })=> !showActiveChainOnly || activeChainRecipeIds.has(r.id))
          .map(({ r, idx })=> (
          <div key={r.id} className={`flex flex-col gap-1 border p-2 rounded bg-black/30 ${analysisBottlenecks.includes(r.id)?'border-orange-500':'border-gray-700'}`}>
            <div className="flex items-center gap-2">
              <span className="opacity-70">Name</span>
              <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 flex-1" value={r.name||''} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, name:e.target.value}: x))} />
              <label className="flex items-center gap-1"><input type="checkbox" checked={r.enabled!==false} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, enabled:e.target.checked}: x))} /><span>Enabled</span></label>
              <button className="text-[10px] border px-2 ml-auto" onClick={()=> {
                setRecipes(arr=> {
                  const base = r.id || `r${idx+1}`;
                  let nid = `${base}_copy`;
                  let c = 1;
                  const ids = new Set(arr.map(x=> x.id));
                  while(ids.has(nid)) { nid = `${base}_copy${c++}`; }
                  const clone = {
                    ...r,
                    id: nid,
                    name: r.name ? `${r.name} (copy)` : r.id ? `${r.id} (copy)` : 'Recipe (copy)'
                  } as Recipe;
                  return [...arr.slice(0, idx+1), clone, ...arr.slice(idx+1)];
                });
              }}>Duplicate</button>
              <button className="text-[10px] border px-2" onClick={()=> setRecipes(arr=> arr.filter((_,i)=> i!==idx))}>Del</button>
            </div>
            <div className="flex items-center gap-2">
              <span className="opacity-70">Station</span>
              <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={r.stationId||''} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, stationId:e.target.value||undefined}: x))}>
                <option value="">—</option>
                {stations.map(s=> <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <span className="opacity-70">Cycle</span>
              <input type="number" className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" value={r.timeSec||60} min={1} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, timeSec: parseFloat(e.target.value||'60')}: x))} />
              <span className="opacity-70">sec • Machines</span>
              <input type="number" className="w-14 bg-retro-panel border border-gray-700 px-1 py-0.5" value={r.machines||1} min={0} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, machines: parseInt(e.target.value||'1')}: x))} />
              <label className="flex items-center gap-1 ml-2"><span className="opacity-70">Priority</span><input type="number" className="w-14 bg-retro-panel border border-gray-700 px-1 py-0.5" value={r.priority||0} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, priority: parseInt(e.target.value||'0')}: x))} /></label>
              {mode==='rate' && (()=>{ const st=stations.find(s=> s.id===r.stationId); const bonus=(st?.speedBonusPct||0)/100; const eff=(r.timeSec||60)*Math.max(0.1,1-bonus); const cap=(r.machines||1)*(60/eff); return <span className="ml-auto opacity-70">Cap: {cap.toFixed(2)} cyc/min</span>; })()}
            </div>
            <div className="flex items-center gap-2">
              <span className="opacity-70">Tags</span>
              <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 flex-1" placeholder="comma,separated" value={(r.tags||[]).join(',')} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, tags: e.target.value.split(',').map(s=> s.trim()).filter(Boolean)}: x))} />
            </div>
            <div className={stackVertically ? "flex flex-col gap-2" : "grid grid-cols-1 md:grid-cols-2 gap-2"}>
              <div className="flex flex-col gap-1 border border-gray-800 rounded bg-black/20 p-2">
                <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400" />
                  <span className="flex-1">Outputs ({r.outputs.length})</span>
                </div>
                {r.outputs.map((out, oi)=> (
                  <div key={oi} className="flex items-center gap-2">
                    <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={out.item} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, outputs: x.outputs.map((y,j)=> j===oi? {...y, item:e.target.value}: y)}: x))}>
                      {items.map(i=> <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                    <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={out.tier||'normal'} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, outputs: x.outputs.map((y,j)=> j===oi? {...y, tier:e.target.value}: y)}: x))}>
                      {tiers.map(t=> <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                    <input type="number" className="w-14 bg-retro-panel border border-gray-700 px-1 py-0.5" value={out.qty} min={1} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, outputs: x.outputs.map((y,j)=> j===oi? {...y, qty: parseInt(e.target.value||'1')}: y)}: x))} />
                    {(() => {
                      const tier = out.tier || 'normal';
                      const key = `${out.item}@${tier}`;
                      const isLockedToThis = altLocks[key] === r.id;
                      const hasLock = altLocks[key] != null;
                      const lockedToId = altLocks[key];
                      const lockedToName = recipes.find(rr=> rr.id===lockedToId)?.name || lockedToId;
                      return (
                        <>
                          {!isLockedToThis && (
                            <button
                              className="text-[10px] border px-2"
                              title="Lock this recipe for this output@tier"
                              onClick={()=> setAltLocks(prev=> ({ ...prev, [key]: r.id }))}
                            >Lock</button>
                          )}
                          {hasLock && (
                            <button
                              className="text-[10px] border px-2"
                              title="Unlock this output@tier"
                              onClick={()=> setAltLocks(prev=> { const { [key]:_, ...rest } = prev; return rest; })}
                            >Unlock</button>
                          )}
                          {hasLock && (
                            <span
                              className="text-[9px] px-1 border border-gray-700 rounded opacity-80"
                              title={`Locked to: ${lockedToName || ''}`}
                            >Locked</span>
                          )}
                        </>
                      );
                    })()}
                    <button className="text-[10px] border px-2 ml-auto" onClick={()=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, outputs: x.outputs.filter((_,j)=> j!==oi)}: x))}>Del</button>
                  </div>
                ))}
                <button className="text-[10px] border px-2 w-max" onClick={()=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, outputs: [...x.outputs, { item: items[0]?.id||'wood', qty:1 }]}: x))}>+ Add Output</button>
              </div>

              <div className="flex flex-col gap-1 border border-gray-800 rounded bg-black/20 p-2">
                <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-400" />
                  <span className="flex-1">Inputs ({r.inputs.length})</span>
                </div>
                {r.inputs.map((inp, ii)=> (
                  <div key={ii} className="flex items-center gap-2">
                    <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={inp.item} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, inputs: x.inputs.map((y,j)=> j===ii? {...y, item:e.target.value}: y)}: x))}>
                      {items.map(i=> <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                    <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={inp.tier||'normal'} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, inputs: x.inputs.map((y,j)=> j===ii? {...y, tier:e.target.value}: y)}: x))}>
                      {tiers.map(t=> <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                    <input type="number" className="w-14 bg-retro-panel border border-gray-700 px-1 py-0.5" value={inp.qty} min={1} onChange={e=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, inputs: x.inputs.map((y,j)=> j===ii? {...y, qty: parseInt(e.target.value||'1')}: y)}: x))} />
                    <button className="text-[10px] border px-2 ml-auto" onClick={()=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, inputs: x.inputs.filter((_,j)=> j!==ii)}: x))}>Del</button>
                  </div>
                ))}
                <button className="text-[10px] border px-2 w-max" onClick={()=> setRecipes(arr=> arr.map((x,i)=> i===idx? {...x, inputs: [...x.inputs, { item: items[0]?.id || 'wood', qty:1 }]}: x))}>+ Add Input</button>
              </div>
            </div>
          </div>
        ))}
        <div className="mt-1 pt-2 border-t border-gray-800">
          <button className="text-[10px] border px-2 w-max" onClick={()=> setRecipes(arr=> [...arr, { id: `r${arr.length+1}`, name:'', outputs:[{ item: items[0]?.id || 'wood', qty:1 }], inputs: [], timeSec:60, machines:1, enabled:true }])}>+ Add Recipe</button>
        </div>
      </div>
    </Panel>
  );
}
