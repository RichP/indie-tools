import JSZip from 'jszip';
import type { Item, Tier, Station, Recipe } from './types';

export function exportCSV(rows: string[], filename: string){
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(()=> URL.revokeObjectURL(url), 1000);
}

export function exportJSON(data: unknown, filename='Scenario.json'){
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=filename; a.click();
  setTimeout(()=> URL.revokeObjectURL(url), 1000);
}

export async function zipFiles(files: Array<{ name: string; content: string }>, outName: string){
  const zip = new JSZip();
  files.forEach(f => zip.file(f.name, f.content));
  const blob = await zip.generateAsync({ type:'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=outName; a.click();
  setTimeout(()=> URL.revokeObjectURL(url), 1000);
}

const esc = (v:unknown)=> `"${String(v??'').replace(/"/g,'""')}"`;

export function buildItemsCSV(items: Item[]): string{
  const header = ['id','name','basePrice'];
  const rows = [header.map(esc).join(',')];
  for(const i of items){ rows.push([i.id, i.name, i.basePrice??''].map(esc).join(',')); }
  return rows.join('\n');
}

export function buildTiersCSV(tiers: Tier[]): string{
  const header = ['id','name','priceFactor'];
  const rows = [header.map(esc).join(',')];
  for(const t of tiers){ rows.push([t.id, t.name, t.priceFactor].map(esc).join(',')); }
  return rows.join('\n');
}

export function buildStationsCSV(stations: Station[]): string{
  const header = ['id','name','speedBonusPct'];
  const rows = [header.map(esc).join(',')];
  for(const s of stations){ rows.push([s.id, s.name, s.speedBonusPct??0].map(esc).join(',')); }
  return rows.join('\n');
}

export function buildRecipesCSV(recipes: Recipe[]): string{
  const header = ['id','name','stationId','timeSec','machines','enabled','priority','tags'];
  const rows = [header.map(esc).join(',')];
  for(const r of recipes){ rows.push([
    r.id, r.name??'', r.stationId??'', r.timeSec??'', r.machines??'', (r.enabled!==false), r.priority??0, (r.tags??[]).join('|')
  ].map(esc).join(',')); }
  return rows.join('\n');
}

export function buildRecipeInputsCSV(recipes: Recipe[]): string{
  const header = ['recipeId','itemId','tierId','qty'];
  const rows = [header.map(esc).join(',')];
  for(const r of recipes){ for(const inp of r.inputs){ rows.push([r.id, inp.item, inp.tier||'normal', inp.qty].map(esc).join(',')); } }
  return rows.join('\n');
}

export function buildRecipeOutputsCSV(recipes: Recipe[]): string{
  const header = ['recipeId','itemId','tierId','qty','chance'];
  const rows = [header.map(esc).join(',')];
  for(const r of recipes){ for(const out of r.outputs){ rows.push([r.id, out.item, out.tier||'normal', out.qty, out.chance??''].map(esc).join(',')); } }
  return rows.join('\n');
}

export function buildStationUsageCSV(stations: Station[], recipes: Recipe[]): string{
  const header = ['stationId','stationName','machines'];
  const rows = [header.map(esc).join(',')];
  const usage: Record<string, number> = {};
  recipes.forEach(r=> { if(!r.stationId) return; usage[r.stationId] = (usage[r.stationId]||0) + (r.machines||0); });
  Object.entries(usage).forEach(([sid, m])=>{
    const nm = stations.find(s=> s.id===sid)?.name || sid;
    rows.push([sid, nm, String(m)].map(esc).join(','));
  });
  return rows.join('\n');
}

export function buildFlowsCSV(flows: Array<{ from:string; to:string; fromTier?:string; toTier?:string; rate:number }>, items: Item[], tiers: Tier[], rateUnit: 'perMin' | 'perSec'){
  const header = ['fromId','fromName','fromTierId','fromTier','toId','toName','toTierId','toTier', rateUnit==='perMin' ? 'rate_per_min':'rate_per_sec'];
  const rows = [header.map(esc).join(',')];
  for(const f of flows){
    const fromName = items.find(i=> i.id===f.from)?.name || f.from;
    const toName = items.find(i=> i.id===f.to)?.name || f.to;
    const fromTierName = tiers.find(t=> t.id===f.fromTier)?.name || f.fromTier || '';
    const toTierName = tiers.find(t=> t.id===f.toTier)?.name || f.toTier || '';
    const val = rateUnit==='perMin' ? f.rate : f.rate/60;
    rows.push([ f.from, fromName, f.fromTier||'', fromTierName, f.to, toName, f.toTier||'', toTierName, val.toFixed(4) ].map(esc).join(','));
  }
  return rows.join('\n');
}

export async function buildCSVPackZip({ items, tiers, stations, recipes, flows, rateUnit }:{ items:Item[]; tiers:Tier[]; stations:Station[]; recipes:Recipe[]; flows?: Array<{ from:string; to:string; fromTier?:string; toTier?:string; rate:number }>; rateUnit: 'perMin'|'perSec' }){
  const files: Array<{ name:string; content:string }> = [];
  files.push({ name:'Items.csv', content: buildItemsCSV(items) });
  files.push({ name:'Tiers.csv', content: buildTiersCSV(tiers) });
  files.push({ name:'Stations.csv', content: buildStationsCSV(stations) });
  files.push({ name:'Recipes.csv', content: buildRecipesCSV(recipes) });
  files.push({ name:'RecipeInputs.csv', content: buildRecipeInputsCSV(recipes) });
  files.push({ name:'RecipeOutputs.csv', content: buildRecipeOutputsCSV(recipes) });
  files.push({ name:'StationUsage.csv', content: buildStationUsageCSV(stations, recipes) });
  if(flows && flows.length>0){ files.push({ name:'Flows.csv', content: buildFlowsCSV(flows, items, tiers, rateUnit) }); }
  await zipFiles(files, 'CraftingPlanner_Pack.zip');
}

export function buildMaterialsCSV(plan: Array<{ id:string; tier:string; qty:number; name?:string }>, items: Item[], tiers: Tier[], mode: 'qty'|'rate', rateUnit: 'perMin'|'perSec'){
  const header = [ 'itemId','itemName','tierId','tierName', mode==='qty' ? 'quantity' : (rateUnit==='perMin' ? 'rate_per_min' : 'rate_per_sec') ];
  const rows = [header.map(esc).join(',')];
  for(const x of plan){
    const tierName = tiers.find(t=> t.id===x.tier)?.name || x.tier;
    const itemName = items.find(i=> i.id===x.id)?.name || x.id;
    const val = mode==='qty' ? x.qty : (rateUnit==='perMin'? x.qty : x.qty/60);
    rows.push([ x.id, itemName, x.tier, tierName, val.toFixed(4) ].map(esc).join(','));
  }
  return rows.join('\n');
}

