"use client";
import { useMemo, useState } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';

function clamp(n:number, a:number, b:number){ return Math.max(a, Math.min(b, n)); }

export default function Client(){
  const [atk, setAtk] = useState(50);
  const [def, setDef] = useState(30);
  const [power, setPower] = useState(1.0);
  const [critChance, setCritChance] = useState(0.1);
  const [critMult, setCritMult] = useState(1.5);
  const [variance, setVariance] = useState(0.1);
  const [formula, setFormula] = useState('(atk*power) - def');
  const [critModel, setCritModel] = useState<'mul'|'add'>('mul');
  const [varianceModel, setVarianceModel] = useState<'uniform'|'triangular'>('uniform');
  const [preset, setPreset] = useState<'custom'|'jrpg'|'arpg'|'tactics'>('custom');
  const [sampleCount, setSampleCount] = useState(1000);

  const calc = useMemo(() => {
    try {
      // create a function: (atk,def,power)=> number
      // eslint-disable-next-line no-new-func
      const fn = new Function('atk','def','power', `return (${formula});`) as (a:number,b:number,c:number)=>number;
      return (a:number,b:number,p:number)=> fn(a,b,p);
    } catch {
      return (_a:number,_b:number,_p:number)=> 0;
    }
  }, [formula]);

  const sim = useMemo(()=>{
    function prng(seed:number){
      // Simple deterministic generator using sin/cos mix
      const u = Math.abs(Math.sin(seed*999))%1;
      const v = Math.abs(Math.cos(seed*1234))%1;
      return { u, v };
    }
    function varianceFactor(u:number, v:number){
      if(varianceModel==='uniform'){
        return 1 + (u*2 - 1) * variance;
      }
      // triangular: mean of two uniforms centered at 0
      const t = ((u + v)/2 - 0.5) * 2; // -1..1
      return 1 + t * variance;
    }
    function calcOnce(seed:number){
      const { u, v } = prng(seed);
      const base = calc(atk, def, power);
      let dmg = base * varianceFactor(u, v);
      const critRoll = Math.abs(Math.cos(seed*4321))%1 < critChance;
      if(critRoll){
        if(critModel==='mul') dmg *= critMult;
        else dmg += base * (critMult - 1);
      }
      return clamp(Math.round(dmg), 0, 999999);
    }
    const N = Math.max(50, Math.min(20000, sampleCount|0));
    const samples = Array.from({length:N}, (_,i)=> calcOnce(i+1));
    const avg = Math.round(samples.reduce((a,b)=> a+b, 0)/samples.length);
    const sorted = [...samples].sort((a,b)=> a-b);
    const p = (q:number)=> sorted[Math.min(sorted.length-1, Math.max(0, Math.floor(sorted.length*q)))];
    const p05 = p(0.05), p50 = p(0.5), p95 = p(0.95);
    const min = sorted[0] ?? 0; const max = sorted[sorted.length-1] ?? 0;
    const bins = 20;
    const counts = new Array(bins).fill(0);
    const range = Math.max(1, max - min);
    for(const val of samples){
      let bi = Math.floor((val - min) / range * bins);
      if(bi>=bins) bi=bins-1; if(bi<0) bi=0; counts[bi]++;
    }
    const pmf = counts.map((c,i)=> ({ bin:i, count:c, prob: c/N, from: Math.round(min + range*(i)/bins), to: Math.round(min + range*(i+1)/bins) }));
    const peak = Math.max(...counts, 1);
    return { avg, p05, p50, p95, min, max, pmf, peak, samples, bins };
  }, [calc, critChance, critMult, variance, varianceModel, critModel, atk, def, power, sampleCount]);

  const theoretical = useMemo(()=>{
    const can = (variance <= 1e-6);
    if(!can) return null;
    const baseRaw = calc(atk, def, power);
    const baseVal = clamp(Math.round(baseRaw), 0, 999999);
    const pNoCrit = Math.max(0, Math.min(1, 1 - critChance));
    let entries: Array<{ value:number; prob:number }>; 
    if(critChance > 0){
      const critRaw = (critModel==='mul') ? (baseRaw * critMult) : (baseRaw + baseRaw * (critMult - 1));
      const critVal = clamp(Math.round(critRaw), 0, 999999);
      const map = new Map<number, number>();
      map.set(baseVal, (map.get(baseVal)||0) + pNoCrit);
      map.set(critVal, (map.get(critVal)||0) + critChance);
      entries = [...map.entries()].map(([value, prob])=> ({ value, prob }));
      const tot = entries.reduce((a,b)=> a + b.prob, 0);
      if(tot>0) entries = entries.map(e=> ({ ...e, prob: e.prob / tot }));
    } else {
      entries = [{ value: baseVal, prob: 1 }];
    }
    entries.sort((a,b)=> a.value - b.value);
    let cum = 0; let p05 = entries[0].value, p50 = entries[0].value, p95 = entries[entries.length-1].value;
    for(const e of entries){ cum += e.prob; if(cum>=0.05 && p05===entries[0].value) p05=e.value; if(cum>=0.5 && p50===entries[0].value) p50=e.value; if(cum>=0.95){ p95=e.value; break; } }
    const avg = Math.round(entries.reduce((s,e)=> s + e.value*e.prob, 0));
    return { entries, avg, p05, p50, p95 };
  }, [calc, atk, def, power, critChance, critMult, critModel, variance]);

  function applyPreset(){
    if(preset==='jrpg'){
      setFormula('(atk*power) - def');
      setCritChance(0.1); setCritMult(1.5); setVariance(0.1);
      setCritModel('mul'); setVarianceModel('uniform');
    } else if(preset==='arpg'){
      setFormula('(atk*power) * (1 - (def/(def+100)))');
      setCritChance(0.25); setCritMult(2.0); setVariance(0.05);
      setCritModel('mul'); setVarianceModel('triangular');
    } else if(preset==='tactics'){
      setFormula('((atk*atk)/(atk+def)) * power');
      setCritChance(0.05); setCritMult(1.3); setVariance(0.02);
      setCritModel('add'); setVarianceModel('uniform');
    }
  }

  function exportSamplesCsv(){
    const lines = ['index,damage'];
    sim.samples.forEach((v,i)=> lines.push(`${i+1},${v}`));
    const blob = new Blob([lines.join('\n')], { type:'text/csv' });
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='damage_samples.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }
  function exportPmfCsv(){
    const lines = ['bin,from,to,count,prob'];
    sim.pmf.forEach(b=> lines.push(`${b.bin},${b.from},${b.to},${b.count},${b.prob.toFixed(6)}`));
    const blob = new Blob([lines.join('\n')], { type:'text/csv' });
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='damage_pmf.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  return (
    <div className="hud-panel p-4 flex flex-col gap-4">
      <h1 className="font-pixel text-retro-accent text-sm">RPG Damage Calculator</h1>
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div className="flex flex-col gap-2 w-full sm:w-72 sm:flex-shrink-0 text-[10px] font-pixel">
          <label className="flex flex-col gap-1"><span>ATK ({atk})</span><input type="range" min={1} max={999} value={atk} onChange={e=> setAtk(parseInt(e.target.value))} /></label>
          <label className="flex flex-col gap-1"><span>DEF ({def})</span><input type="range" min={0} max={999} value={def} onChange={e=> setDef(parseInt(e.target.value))} /></label>
          <label className="flex flex-col gap-1"><span>Power ({power.toFixed(2)})</span><input type="range" min={0.1} max={5} step={0.05} value={power} onChange={e=> setPower(parseFloat(e.target.value))} /></label>
          <label className="flex flex-col gap-1"><span>Crit Chance ({Math.round(critChance*100)}%)</span><input type="range" min={0} max={1} step={0.01} value={critChance} onChange={e=> setCritChance(parseFloat(e.target.value))} /></label>
          <label className="flex flex-col gap-1"><span>Crit Mult ({critMult.toFixed(2)}x)</span><input type="range" min={1} max={5} step={0.05} value={critMult} onChange={e=> setCritMult(parseFloat(e.target.value))} /></label>
          <label className="flex flex-col gap-1"><span>Variance ({Math.round(variance*100)}%)</span><input type="range" min={0} max={0.5} step={0.01} value={variance} onChange={e=> setVariance(parseFloat(e.target.value))} /></label>
          <label className="flex flex-col gap-1"><span>Formula</span><input className="bg-retro-panel border border-gray-700 px-2 py-1" value={formula} onChange={e=> setFormula(e.target.value)} /></label>
        </div>
        <div className="flex flex-col gap-2 w-full sm:flex-1">
          <Panel className="p-2">
            <span className="uppercase text-[10px] opacity-70">Preview</span>
            <div className="text-[12px] font-pixel flex gap-6 py-2">
              <div><div className="opacity-70">Avg</div><div>{sim.avg}</div></div>
              <div><div className="opacity-70">P50</div><div>{sim.p50}</div></div>
              <div><div className="opacity-70">P05</div><div>{sim.p05}</div></div>
              <div><div className="opacity-70">P95</div><div>{sim.p95}</div></div>
            </div>
          </Panel>
          <Panel className="p-2">
            <div className="flex items-center justify-between">
              <span className="uppercase text-[10px] opacity-70">Distribution</span>
              <div className="flex items-center gap-2">
                <Button size="xs" variant="primary" onClick={exportSamplesCsv}>Export CSV (samples)</Button>
                <Button size="xs" variant="accent2" onClick={exportPmfCsv}>Export CSV (PMF)</Button>
              </div>
            </div>
            <div className="mt-2 h-36 bg-black/30 border border-gray-700 relative p-2">
              <div className="absolute inset-2 flex items-end gap-[2px]">
                {sim.pmf.map((b,i)=>{
                  const h = sim.peak>0 ? Math.max(1, Math.round((b.count/sim.peak)*100)) : 1;
                  return (
                    <div key={i} title={`${b.from}-${b.to}: ${(b.prob*100).toFixed(2)}%`} className="bg-retro-accent/70" style={{ width: `${Math.max(2, 100/sim.bins - 0.5)}%`, height: `${h}%` }} />
                  );
                })}
              </div>
              {theoretical && (
                <div className="absolute inset-2">
                  {theoretical.entries.map((e,i)=>{
                    const range = Math.max(1, sim.max - sim.min);
                    const x = range>0 ? (e.value - sim.min)/range : 0;
                    const left = `${Math.min(100, Math.max(0, x*100))}%`;
                    const h = `${Math.max(10, Math.round(e.prob*100))}%`;
                    return <div key={i} className="absolute bottom-0 bg-retro-accent2" style={{ left, width: 2, height: h }} title={`Theoretical ${e.value}: ${(e.prob*100).toFixed(1)}%`}/>;
                  })}
                </div>
              )}
            </div>
            <div className="flex justify-between text-[9px] opacity-60 mt-1">
              <span>{sim.min}</span>
              <span>{sim.max}</span>
            </div>
          </Panel>
          {theoretical && (
            <Panel className="p-2">
              <div className="flex items-center justify-between">
                <span className="uppercase text-[10px] opacity-70">Theoretical (variance=0)</span>
                <Button size="xs" variant="primary" onClick={()=>{
                  const lines = ['value,prob'];
                  theoretical.entries.forEach(e=> lines.push(`${e.value},${e.prob.toFixed(6)}`));
                  const blob = new Blob([lines.join('\n')], { type:'text/csv' });
                  const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='damage_theoretical_pmf.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
                }}>Export CSV (theoretical)</Button>
              </div>
              <div className="text-[11px] font-mono mt-2 flex flex-wrap gap-4">
                <div>Avg: {theoretical.avg}</div>
                <div>P50: {theoretical.p50}</div>
                <div>P05: {theoretical.p05}</div>
                <div>P95: {theoretical.p95}</div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-mono">
                {theoretical.entries.map((e,i)=> (
                  <div key={i} className="flex justify-between"><span>{e.value}</span><span>{(e.prob*100).toFixed(2)}%</span></div>
                ))}
              </div>
            </Panel>
          )}
        </div>
        <div className="flex flex-col gap-2 w-full sm:w-72 sm:flex-shrink-0 text-[10px] font-pixel">
          <Panel className="p-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span>Preset</span>
                <select value={preset} onChange={e=> setPreset(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-2 py-1">
                  <option value="custom">Custom</option>
                  <option value="jrpg">JRPG</option>
                  <option value="arpg">ARPG</option>
                  <option value="tactics">Tactics</option>
                </select>
              </label>
              <div className="flex items-end"><Button size="sm" variant="primary" onClick={applyPreset} disabled={preset==='custom'}>Apply</Button></div>
              <label className="flex flex-col gap-1">
                <span>Crit Model</span>
                <select value={critModel} onChange={e=> setCritModel(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-2 py-1">
                  <option value="mul">Multiplicative</option>
                  <option value="add">Additive</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span>Variance Model</span>
                <select value={varianceModel} onChange={e=> setVarianceModel(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-2 py-1">
                  <option value="uniform">Uniform</option>
                  <option value="triangular">Triangular</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 col-span-2">
                <span>Samples ({sampleCount})</span>
                <input type="range" min={200} max={5000} step={100} value={sampleCount} onChange={e=> setSampleCount(parseInt(e.target.value))} />
              </label>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
