"use client";
import { useEffect, useRef, useState } from 'react';
import useCopy from '@/hooks/useCopy';
import useXpAwarder from '@/hooks/useXpAwarder';
import InfoPopover from '@/components/InfoPopover';
import { encodeCfgToHash, decodeCfgFromHash } from '@/lib/hashcfg';
import useHashConfig from '@/hooks/useHashConfig';
import Button from '@/components/ui/Button';

type CurveType = 'linear' | 'power' | 'exponential' | 'logarithmic' | 'sigmoid';

function calcCurve(
  curveType: CurveType,
  levels: number,
  params: {
    factor: number; growth: number; logScale: number; base: number;
    slope: number; intercept: number;
    sigmoidMid: number; sigmoidK: number; sigmoidMax: number; sigmoidMin: number;
    scale: number;
  }
){
  const arr: number[] = [];
  for(let lvl=1; lvl<=levels; lvl++){
    let xp = 0;
    if(curveType==='linear'){
      xp = params.slope * lvl + params.intercept;
    } else if(curveType==='power'){
      xp = params.base * Math.pow(lvl, params.factor);
    } else if(curveType==='exponential'){
      xp = params.base * Math.pow(params.growth, Math.max(0, lvl-1));
    } else if(curveType==='logarithmic'){
      xp = params.base * Math.log(lvl + 1) * params.logScale;
    } else { // sigmoid
      const L = params.sigmoidMax - params.sigmoidMin;
      xp = params.sigmoidMin + L / (1 + Math.exp(-params.sigmoidK * (lvl - params.sigmoidMid)));
    }
    xp = xp * params.scale;
    arr.push(Math.max(0, Math.floor(xp)));
  }
  return arr;
}

export default function Client(){
  const award = useXpAwarder('xp-curve-visualiser');
  const { setHash } = useHashConfig<any>(applyConfig);
  // Core params
  const [levels, setLevels] = useState(30);
  const [curveType, setCurveType] = useState<CurveType>('power');
  const [factor, setFactor] = useState(1.6);
  const [growth, setGrowth] = useState(1.12);
  const [logScale, setLogScale] = useState(180);
  const [base, setBase] = useState(100);
  const [slope, setSlope] = useState(25);
  const [intercept, setIntercept] = useState(75);
  const [sigmoidMid, setSigmoidMid] = useState(15);
  const [sigmoidK, setSigmoidK] = useState(0.25);
  const [sigmoidMax, setSigmoidMax] = useState(1200);
  const [sigmoidMin, setSigmoidMin] = useState(50);
  const [scale, setScale] = useState(1);

  const curve = calcCurve(curveType, levels, { factor, growth, logScale, base, slope, intercept, sigmoidMid, sigmoidK, sigmoidMax, sigmoidMin, scale });
  const cumulative = curve.reduce<number[]>((acc,xp,i)=>{ acc.push((acc[i-1]||0)+xp); return acc; },[]);

  // UX helpers
  const chartRef = useRef<HTMLCanvasElement|null>(null);
  const [hoverIdx, setHoverIdx] = useState<number|null>(null);
  const { copied: copiedCsv, copy: copyCsv } = useCopy(900);
  const { copied: copiedLink, copy: copyLink } = useCopy(900);
  const [showHelp, setShowHelp] = useState(true);

  // Time metrics
  const [xpPerMinute, setXpPerMinute] = useState(300);
  const [showTimeCol, setShowTimeCol] = useState(false);
  const [targetLevel, setTargetLevel] = useState(20);
  const [targetHours, setTargetHours] = useState(5);
  const levelMinutes = curve.map(xp => xpPerMinute>0? (xp / xpPerMinute) : 0);
  const cumulativeMinutes = levelMinutes.reduce<number[]>((acc,m,i)=>{ acc.push((acc[i-1]||0)+m); return acc; },[]);

  // Compare snapshot
  const [savedA, setSavedA] = useState<{ cfg:any; curve:number[]; cumulative:number[] }|null>(null);
  const [importError, setImportError] = useState<string|undefined>();
  // Presets & overlays
  const [preset, setPreset] = useState<'linear'|'quadratic'|'exponential'|'logarithmic'|'sigmoid'|'custom'>('custom');
  const overlayColors = ['#74c0fc','#fca311','#2ec4b6','#e76f51','#8e44ad'];
  const [overlays, setOverlays] = useState<Array<{ id:string; name:string; curve:number[]; cumulative:number[]; color:string }>>([]);
  // Inverse lookup
  const [xpQuery, setXpQuery] = useState<number>(0);
  const [levelQuery, setLevelQuery] = useState<number>(1);

  // Deep-linking helpers
  function makeConfig(){
    return { levels, curveType, params:{ factor, growth, logScale, base, slope, intercept, sigmoidMid, sigmoidK, sigmoidMax, sigmoidMin, scale }, xpPerMinute, showTimeCol, targetLevel, targetHours };
  }
  function applyConfig(o:any){
    try{
      if(!o || typeof o!=='object') return;
      if(isFinite(o.levels)) setLevels(Number(o.levels));
      if(typeof o.curveType==='string') setCurveType(o.curveType);
      if(o.params){
        if(isFinite(o.params.factor)) setFactor(Number(o.params.factor));
        if(isFinite(o.params.growth)) setGrowth(Number(o.params.growth));
        if(isFinite(o.params.logScale)) setLogScale(Number(o.params.logScale));
        if(isFinite(o.params.base)) setBase(Number(o.params.base));
        if(isFinite(o.params.slope)) setSlope(Number(o.params.slope));
        if(isFinite(o.params.intercept)) setIntercept(Number(o.params.intercept));
        if(isFinite(o.params.sigmoidMid)) setSigmoidMid(Number(o.params.sigmoidMid));
        if(isFinite(o.params.sigmoidK)) setSigmoidK(Number(o.params.sigmoidK));
        if(isFinite(o.params.sigmoidMax)) setSigmoidMax(Number(o.params.sigmoidMax));
        if(isFinite(o.params.sigmoidMin)) setSigmoidMin(Number(o.params.sigmoidMin));
        if(isFinite(o.params.scale)) setScale(Number(o.params.scale));
      }
      if(isFinite(o.xpPerMinute)) setXpPerMinute(Number(o.xpPerMinute));
      if(typeof o.showTimeCol==='boolean') setShowTimeCol(!!o.showTimeCol);
      if(isFinite(o.targetLevel)) setTargetLevel(Number(o.targetLevel));
      if(isFinite(o.targetHours)) setTargetHours(Number(o.targetHours));
    }catch{}
  }
  useEffect(()=>{ try{ const cfg = decodeCfgFromHash(window.location.hash); if(cfg) applyConfig(cfg); const sh=localStorage.getItem('xp_show_help'); if(sh!=null) setShowHelp(sh==='1'); }catch{} },[]);
  // Load overlays from storage
  useEffect(()=>{
    try{
      const raw = localStorage.getItem('xp_overlays');
      if(raw){
        const arr = JSON.parse(raw);
        if(Array.isArray(arr)){
          const safe = arr.filter((o:any)=> o && typeof o.id==='string' && typeof o.name==='string' && Array.isArray(o.curve) && Array.isArray(o.cumulative) && typeof o.color==='string');
          if(safe.length) setOverlays(safe);
        }
      }
    }catch{}
  },[]);
  useEffect(()=>{
    const onHash = () => { try{ const cfg = decodeCfgFromHash(window.location.hash); if(cfg) applyConfig(cfg); }catch{} };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return ()=> { window.removeEventListener('hashchange', onHash); window.removeEventListener('popstate', onHash); };
  },[]);
  useEffect(()=>{ try{ localStorage.setItem('xp_show_help', showHelp? '1':'0'); }catch{} },[showHelp]);
  // Persist overlays
  useEffect(()=>{ try{ localStorage.setItem('xp_overlays', JSON.stringify(overlays)); }catch{} }, [overlays]);

  // Preset apply
  function applyPresetKind(){
    if(preset==='custom') return;
    if(preset==='linear'){
      setCurveType('linear'); setSlope(25); setIntercept(75); setScale(1); setBase(100);
    } else if(preset==='quadratic'){
      setCurveType('power'); setFactor(2.0); setBase(5); setScale(1);
    } else if(preset==='exponential'){
      setCurveType('exponential'); setGrowth(1.12); setBase(100); setScale(1);
    } else if(preset==='logarithmic'){
      setCurveType('logarithmic'); setLogScale(180); setBase(100); setScale(1);
    } else if(preset==='sigmoid'){
      setCurveType('sigmoid'); setSigmoidMid(Math.ceil(levels/2)); setSigmoidK(0.25); setSigmoidMin(50); setSigmoidMax(1200); setScale(1);
    }
  }

  // Inverse lookups
  const fromXP = (()=>{
    const xp = Math.max(0, xpQuery||0);
    let lvl = 0; let prevCum = 0; let nextCum = 0;
    for(let i=0;i<cumulative.length;i++){
      if(cumulative[i] >= xp){ lvl = i+1; prevCum = cumulative[i-1]||0; nextCum = cumulative[i]; break; }
    }
    if(lvl===0 && cumulative.length>0){ lvl = cumulative.length; prevCum = cumulative[cumulative.length-2]||0; nextCum = cumulative[cumulative.length-1]; }
    const toNext = Math.max(0, nextCum - xp);
    return { xp, lvl, prevCum, nextCum, toNext };
  })();
  const fromLevel = (()=>{
    const lvl = Math.max(1, Math.min(levels, levelQuery|0));
    const xp = curve[lvl-1]||0; const cum = cumulative[lvl-1]||0; const next = cumulative[lvl]||cum;
    return { lvl, xp, cum, toNext: Math.max(0, next - cum) };
  })();

  function exportOverlaysCsv(){
    const sanitize = (s:string)=> s.replace(/[^a-zA-Z0-9_\-]+/g,'_');
    const maxLen = Math.max(curve.length, ...overlays.map(o=> o.curve.length));
    const headers = ['Level','XP','Cum', ...overlays.flatMap((o,i)=> [`${sanitize(o.name)||`S${i+1}`}_XP`, `${sanitize(o.name)||`S${i+1}`}_Cum`])];
    const lines = [headers.join(',')];
    for(let i=0;i<maxLen;i++){
      const row: (string|number)[] = [i+1, (curve[i]??''), (cumulative[i]??'')];
      overlays.forEach(o=> { row.push(o.curve[i]??'', o.cumulative[i]??''); });
      lines.push(row.join(','));
    }
    try{
      const blob = new Blob([lines.join('\n')], { type:'text/csv' });
      const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='xp_overlays.csv'; a.click(); setTimeout(()=> URL.revokeObjectURL(url), 1000);
    }catch{}
  }

  // Fit: adjust scale so time to reach targetLevel ~= targetHours
  function fitScaleToTarget(){
    const lvl = Math.max(1, Math.min(levels, targetLevel));
    const targetMinutes = Math.max(0.1, targetHours * 60);
    const targetXP = xpPerMinute * targetMinutes;
    let lo = 0.0001, hi = 10000, best = scale;
    for(let i=0;i<40;i++){
      const mid = Math.sqrt(lo*hi);
      const test = calcCurve(curveType, lvl, { factor, growth, logScale, base, slope, intercept, sigmoidMid, sigmoidK, sigmoidMax, sigmoidMin, scale: mid });
      const cum = test.reduce((a,x)=> a+x, 0);
      if(cum < targetXP){ lo = mid; best = mid; } else { hi = mid; best = mid; }
    }
  setScale(Number(best.toFixed(6)));
  award('fit_target', 3, 30000);
  }

  // Draw chart
  useEffect(()=>{
    const canvas = chartRef.current; if(!canvas) return; const ctx = canvas.getContext('2d'); if(!ctx) return;
  const dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  const cssW = 480, cssH = 200;
  canvas.width = cssW * dpr; canvas.height = cssH * dpr; canvas.style.width = cssW+'px'; canvas.style.height = cssH+'px';
    ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.scale(dpr, dpr);
  const padL=36, padB=24, padT=12, padR=8;
    const innerW = cssW - padL - padR; const innerH = cssH - padT - padB;
    const maxXP = Math.max(...curve,1);
    const barW = innerW / curve.length * 0.7;
    ctx.font='10px monospace'; ctx.textBaseline='middle'; ctx.lineWidth=1;
    // grid lines
    for(let g=0; g<=4; g++){
      const gy = padT + innerH - (g/4)*innerH;
  ctx.strokeStyle = '#333'; ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(cssW-padR, gy); ctx.stroke();
      const labelVal = Math.round((g/4)*maxXP);
      ctx.fillStyle='#888'; ctx.fillText(labelVal.toString(), 2, gy);
    }
    // bars
    curve.forEach((xp,i)=>{
      const xCenter = padL + (i+0.5) * (innerW / curve.length);
      const barH = (xp / maxXP) * innerH;
      const x = xCenter - barW/2; const y = padT + innerH - barH;
      ctx.fillStyle = hoverIdx===i ? '#fffd82' : '#f5d742';
      ctx.fillRect(x,y,barW,barH);
    });
    // cumulative line (current)
    ctx.strokeStyle='#ff7bf2'; ctx.lineWidth=2; ctx.beginPath();
    cumulative.forEach((c,i)=>{
      const xCenter = padL + (i+0.5) * (innerW / curve.length);
      const norm = c / cumulative[cumulative.length-1];
      const y = padT + innerH - norm*innerH;
      if(i===0) ctx.moveTo(xCenter,y); else ctx.lineTo(xCenter,y);
    });
    ctx.stroke();
    // cumulative line (saved A)
    if(savedA){
      ctx.strokeStyle = '#74c0fc'; ctx.lineWidth = 1.5; ctx.beginPath();
      savedA.cumulative.forEach((c,i)=>{
        const xCenter = padL + (i+0.5) * (innerW / savedA.cumulative.length);
        const norm = c / savedA.cumulative[savedA.cumulative.length-1];
        const y = padT + innerH - norm*innerH;
        if(i===0) ctx.moveTo(xCenter,y); else ctx.lineTo(xCenter,y);
      });
      ctx.stroke();
    }
    // cumulative lines (overlays)
    overlays.forEach((ov)=>{
      ctx.strokeStyle = ov.color; ctx.lineWidth = 1.5; ctx.beginPath();
      ov.cumulative.forEach((c,i)=>{
        const xCenter = padL + (i+0.5) * (innerW / ov.cumulative.length);
        const norm = c / ov.cumulative[ov.cumulative.length-1];
        const y = padT + innerH - norm*innerH; if(i===0) ctx.moveTo(xCenter,y); else ctx.lineTo(xCenter,y);
      });
      ctx.stroke();
    });
    // hover tooltip
    if(hoverIdx!=null){
      const xp = curve[hoverIdx]; const cum = cumulative[hoverIdx];
      const xCenter = padL + (hoverIdx+0.5) * (innerW / curve.length);
      const tooltip = `L${hoverIdx+1} XP:${xp} Cum:${cum}`;
      const tw = ctx.measureText(tooltip).width + 8; const th=16;
  let tx = xCenter - tw/2; if(tx < padL) tx = padL; if(tx+tw > cssW-padR) tx = cssW-padR - tw;
      const ty = padT + 4;
      ctx.fillStyle='rgba(0,0,0,0.7)'; ctx.fillRect(tx, ty, tw, th);
      ctx.fillStyle='#fff'; ctx.textBaseline='middle'; ctx.fillText(tooltip, tx+4, ty+th/2);
    }
  },[curve, cumulative, hoverIdx, savedA]);

  function handleMove(e:React.MouseEvent){
    const canvas = chartRef.current; if(!canvas) return; const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left; const wCss = rect.width; const padL=36, padR=8; const innerW = wCss - padL - padR;
    if(x < padL || x > wCss-padR){ setHoverIdx(null); return; }
    const rel = (x - padL)/innerW; const idx = Math.min(curve.length-1, Math.max(0, Math.floor(rel * curve.length)));
    setHoverIdx(idx);
  }
  function clearHover(){ setHoverIdx(null); }

  function exportCSV(){
    const rows = ['Level,XP,Cumulative']; curve.forEach((xp,i)=> rows.push(`${i+1},${xp},${cumulative[i]}`));
    const blob = new Blob([rows.join('\n')], { type:'text/csv' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download='xp-curve.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  award('export_csv', 2, 30000);
  }
  function copyCSV(){
    const rows = ['Level,XP,Cumulative']; curve.forEach((xp,i)=> rows.push(`${i+1},${xp},${cumulative[i]}`));
  copyCsv(rows.join('\n'));
  award('copy_csv', 1, 20000);
  }
  function copyJSON(){
    const data = curve.map((xp,i)=> ({ level:i+1, xp, cumulative: cumulative[i] }));
  copyCsv(JSON.stringify({ curveType, params:{ factor, growth, logScale, base, slope, intercept, sigmoidMid, sigmoidK, sigmoidMax, sigmoidMin, scale, levels }, data }));
  award('copy_json', 2, 30000);
  }
  function exportPNG(){
    if(!chartRef.current) return; const url = chartRef.current.toDataURL('image/png');
    const a=document.createElement('a'); a.href=url; a.download='xp-curve.png'; document.body.appendChild(a); a.click(); a.remove();
    award('export_png', 2, 30000);
  }
  function copyLinkUrl(){ try{ const u = new URL(window.location.href); u.hash=''; copyLink(u.toString()); }catch{} }
  function copyFullLink(){ try{ const u = new URL(window.location.href); u.hash = encodeCfgToHash(makeConfig()); copyLink(u.toString()); award('copy_full_link', 2, 30000); }catch{} }

  return (
    <div className="flex flex-col gap-4 hud-panel p-4">
      <h1 className="font-pixel text-retro-accent text-sm">XP Curve Visualiser</h1>
      <div className="bg-retro-panel border border-gray-700 p-2">
        <div className="flex items-center justify-between">
          <div className="text-gray-300">How To Use</div>
          <Button onClick={()=> setShowHelp(v=> !v)} variant={showHelp? 'primary':'secondary'}>{showHelp? 'Hide Help':'Show Help'}</Button>
        </div>
        {showHelp && (
          <div className="text-[10px] leading-5 bg-black/40 border border-gray-700 p-3 mt-2">
            Pick a <b>Curve</b> and tweak parameters. Set <b>XP/min</b> to translate into time and use <b>Fit Target</b> to auto-scale so reaching <b>Level N</b> takes <b>H hours</b>.
            Save <b>Snapshot A</b> to compare, and share your setup with <b>Copy Full Link</b>.
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-4 text-xs items-end">
        <label className="flex flex-col">Curve <InfoPopover label="Curve Type">Choose the mathematical shape of per-level XP.</InfoPopover>
          <select value={curveType} onChange={e=> setCurveType(e.target.value as CurveType)} className="bg-retro-panel border border-gray-700 px-2 py-1">
            <option value="linear">Linear</option>
            <option value="power">Power</option>
            <option value="exponential">Exponential</option>
            <option value="logarithmic">Logarithmic</option>
            <option value="sigmoid">Sigmoid</option>
          </select>
        </label>
        <label className="flex flex-col">Levels
          <input type="number" value={levels} min={1} max={300} onChange={(e)=> setLevels(parseInt(e.target.value)||1)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
        </label>
        <label className="flex flex-col">Base
          <input type="number" value={base} min={1} step={10} onChange={(e)=> setBase(parseFloat(e.target.value)||1)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
        </label>
        {curveType==='linear' && (
          <>
            <label className="flex flex-col">Slope
              <input type="number" step="1" value={slope} onChange={(e)=> setSlope(parseFloat(e.target.value)||0)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
            </label>
            <label className="flex flex-col">Intercept
              <input type="number" step="1" value={intercept} onChange={(e)=> setIntercept(parseFloat(e.target.value)||0)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
            </label>
          </>
        )}
        {curveType==='power' && (
          <label className="flex flex-col">Factor
            <input type="number" step="0.1" value={factor} onChange={(e)=> setFactor(parseFloat(e.target.value)||1)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
          </label>
        )}
        {curveType==='exponential' && (
          <label className="flex flex-col">Growth
            <input type="number" step="0.01" value={growth} onChange={(e)=> setGrowth(parseFloat(e.target.value)||1.01)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
          </label>
        )}
        {curveType==='logarithmic' && (
          <label className="flex flex-col">Log Scale
            <input type="number" step="10" value={logScale} onChange={(e)=> setLogScale(parseFloat(e.target.value)||1)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
          </label>
        )}
        {curveType==='sigmoid' && (
          <>
            <label className="flex flex-col">Mid Lvl
              <input type="number" step="1" value={sigmoidMid} onChange={(e)=> setSigmoidMid(parseFloat(e.target.value)||1)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
            </label>
            <label className="flex flex-col">Steepness
              <input type="number" step="0.01" value={sigmoidK} onChange={(e)=> setSigmoidK(parseFloat(e.target.value)||0.01)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
            </label>
            <label className="flex flex-col">Min XP
              <input type="number" step="1" value={sigmoidMin} onChange={(e)=> setSigmoidMin(parseFloat(e.target.value)||0)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
            </label>
            <label className="flex flex-col">Max XP
              <input type="number" step="10" value={sigmoidMax} onChange={(e)=> setSigmoidMax(parseFloat(e.target.value)||0)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
            </label>
          </>
        )}
        <label className="flex flex-col">Scale <InfoPopover label="Scale">Global multiplier applied to per-level XP. Use <b>Fit Target</b> to set this automatically.</InfoPopover>
          <input type="number" step="0.01" value={scale} onChange={(e)=> setScale(parseFloat(e.target.value)||1)} className="bg-retro-panel border border-gray-700 px-2 py-1" />
        </label>
        <button onClick={exportCSV} className="px-3 py-2 bg-retro-accent text-black font-pixel text-[10px]">CSV</button>
        <button onClick={copyCSV} className="px-3 py-2 bg-retro-accent text-black font-pixel text-[10px]">{copiedCsv? 'Copied!' : 'Copy CSV'}</button>
        <button onClick={copyJSON} className="px-3 py-2 bg-retro-accent2 text-black font-pixel text-[10px]">Copy JSON</button>
        <button onClick={exportPNG} className="px-3 py-2 bg-retro-accent text-black font-pixel text-[10px]">PNG</button>
        <button onClick={copyLinkUrl} className="px-3 py-2 bg-black/40 border border-gray-700 text-white font-pixel text-[10px]" title="Copy a link with current page URL">Copy Link</button>
        <button onClick={copyFullLink} className="px-3 py-2 bg-black/40 border border-gray-700 text-white font-pixel text-[10px]" title="Copy a full-state link (#cfg hash)">Copy Full Link</button>
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2 text-xs">
        <div className="text-gray-300 mb-1 flex items-center gap-2">Targets &amp; Fitting <InfoPopover label="Targets">Set a play rate (XP/min) and a goal like reaching Level N in H hours. Use Fit Target to automatically set the global Scale.</InfoPopover></div>
        <div className="flex flex-wrap gap-3 items-end">
          <label className="flex flex-col">XP per minute
            <input type="number" value={xpPerMinute} onChange={(e)=> setXpPerMinute(Math.max(1, parseFloat(e.target.value)||0))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" />
          </label>
          <label className="flex flex-col">Target Level
            <input type="number" value={targetLevel} onChange={(e)=> setTargetLevel(Math.max(1, parseInt(e.target.value)||1))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" />
          </label>
          <label className="flex flex-col">Target Hours
            <input type="number" step={0.25} value={targetHours} onChange={(e)=> setTargetHours(Math.max(0.25, parseFloat(e.target.value)||0.25))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" />
          </label>
          <button onClick={fitScaleToTarget} className="px-3 py-2 bg-retro-accent text-black font-pixel text-[10px]">Fit Target</button>
          <label className="flex items-center gap-2 ml-4">Show time columns
            <input type="checkbox" checked={showTimeCol} onChange={(e)=> setShowTimeCol(e.target.checked)} />
          </label>
        </div>
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2 text-xs">
        <div className="flex items-center justify-between">
          <div className="text-gray-300 flex items-center gap-2">Compare Snapshot <InfoPopover label="Compare">Save a snapshot of the current curve as A, tweak parameters, and visually compare in chart/table.</InfoPopover></div>
          <div className="flex gap-2">
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> setSavedA({ cfg: makeConfig(), curve:[...curve], cumulative:[...cumulative] })}>{savedA? 'Update A' : 'Save A'}</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> setSavedA(null)} disabled={!savedA}>Clear A</button>
          </div>
        </div>
      </div>
      <div className="flex flex-col lg:flex-row gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-pixel uppercase tracking-wide">Curve Preview</span>
          <canvas ref={chartRef} onMouseMove={handleMove} onMouseLeave={clearHover} className="bg-black/40 border border-gray-700 w-[480px] h-[200px]" />
          <div className="text-[9px] font-pixel flex gap-4 flex-wrap">
            <span><span className="inline-block w-3 h-3 bg-retro-accent" /> Level XP</span>
            <span><span className="inline-block w-3 h-3 bg-retro-accent2" /> Cumulative Line</span>
            {savedA && <span><span className="inline-block w-3 h-3" style={{ background:'#74c0fc' }} /> A (saved)</span>}
            {overlays.map((o,i)=> (
              <span key={o.id}><span className="inline-block w-3 h-3" style={{ background:o.color }} /> {o.name}</span>
            ))}
            {hoverIdx!=null && <span>Hover L{hoverIdx+1}: XP {curve[hoverIdx]} | Cum {cumulative[hoverIdx]}</span>}
          </div>
        </div>
        <div className="overflow-x-auto w-full">
          <table className="text-[10px] w-full border-collapse min-w-[560px]">
            <caption className="text-left mb-1 text-gray-400">XP per level ({curveType}). Cumulative total included. {showTimeCol? 'Time columns shown using XP/min input.' : ''}</caption>
            <thead>
              <tr className="bg-retro-panel">
                <th scope="col" className="border border-gray-700 px-2 py-1">Lvl</th>
                <th scope="col" className="border border-gray-700 px-2 py-1">XP</th>
                <th scope="col" className="border border-gray-700 px-2 py-1">Cum</th>
                {savedA && <>
                  <th scope="col" className="border border-gray-700 px-2 py-1">XP (A)</th>
                  <th scope="col" className="border border-gray-700 px-2 py-1">ΔXP</th>
                </>}
                {showTimeCol && <>
                  <th scope="col" className="border border-gray-700 px-2 py-1">Min/Level</th>
                  <th scope="col" className="border border-gray-700 px-2 py-1">Cum Hours</th>
                </>}
              </tr>
            </thead>
            <tbody>
              {curve.map((xp,i)=>{
                const aXp = savedA? savedA.curve[i] : undefined;
                const d = aXp!=null? (xp - aXp) : undefined;
                const mins = levelMinutes[i];
                const hoursCum = (cumulativeMinutes[i]||0)/60;
                return (
                  <tr key={i} className={`odd:bg-gray-800 even:bg-gray-900 ${hoverIdx===i? 'outline outline-1 outline-retro-accent': ''}`}>
                    <td className="border border-gray-800 px-2 py-1">{i+1}</td>
                    <td className="border border-gray-800 px-2 py-1">{xp}</td>
                    <td className="border border-gray-800 px-2 py-1">{cumulative[i]}</td>
                    {savedA && <>
                      <td className="border border-gray-800 px-2 py-1">{aXp!=null? aXp : ''}</td>
                      <td className={`border border-gray-800 px-2 py-1 ${d!=null? (d>0? 'text-red-300' : d<0? 'text-green-300':'') : ''}`}>{d!=null? (d>0? `+${d}` : `${d}`) : ''}</td>
                    </>}
                    {showTimeCol && <>
                      <td className="border border-gray-800 px-2 py-1">{mins? mins.toFixed(2): '—'}</td>
                      <td className="border border-gray-800 px-2 py-1">{hoursCum? hoursCum.toFixed(2): '—'}</td>
                    </>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2 text-xs">
        <div className="flex items-center justify-between">
          <div className="text-gray-300 flex items-center gap-2">Presets & Overlays</div>
          <div className="flex gap-2">
            <label className="flex items-center gap-2">Preset
              <select value={preset} onChange={(e)=> setPreset(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-2 py-1">
                <option value="custom">Custom</option>
                <option value="linear">Linear</option>
                <option value="quadratic">Quadratic</option>
                <option value="exponential">Exponential</option>
                <option value="logarithmic">Logarithmic</option>
                <option value="sigmoid">Sigmoid</option>
              </select>
            </label>
            <button onClick={applyPresetKind} className="px-2 py-1 bg-retro-accent text-black text-[10px]">Apply Preset</button>
            <button onClick={()=> setOverlays(ovs=> [...ovs, { id: Date.now()+""+Math.random(), name: `S${ovs.length+1}`, curve:[...curve], cumulative:[...cumulative], color: overlayColors[ovs.length % overlayColors.length] }])} className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]">Add Overlay</button>
            <button onClick={()=> setOverlays([])} className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" disabled={overlays.length===0}>Clear Overlays</button>
            <button onClick={exportOverlaysCsv} className="px-2 py-1 bg-retro-accent2 text-black text-[10px]" disabled={overlays.length===0 && curve.length===0}>Export CSV (overlays)</button>
          </div>
        </div>
        {overlays.length>0 && (
          <div className="mt-2 grid sm:grid-cols-3 gap-2">
            {overlays.map((o,idx)=> (
              <div key={o.id} className="flex items-center justify-between bg-black/30 border border-gray-700 px-2 py-1">
                <span className="text-[10px] flex items-center gap-2"><span className="inline-block w-3 h-3" style={{ background:o.color }} />
                  <input value={o.name} onChange={(e)=> setOverlays(list=> list.map(it=> it.id===o.id? { ...it, name:e.target.value }: it))} className="bg-transparent border-b border-gray-700 w-20" />
                </span>
                <button className="text-[10px] bg-black/40 border border-gray-700 px-2 py-0.5" onClick={()=> setOverlays(list=> list.filter(it=> it.id!==o.id))}>remove</button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2 text-xs">
        <div className="text-gray-300 mb-1">Inverse Lookup</div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <div className="text-gray-400 mb-1">Level for Total XP</div>
            <div className="flex items-end gap-2">
              <label className="flex flex-col">Total XP<input type="number" value={xpQuery} onChange={(e)=> setXpQuery(parseFloat(e.target.value)||0)} className="bg-retro-panel border border-gray-700 px-2 py-1 w-32" /></label>
              <div className="text-[10px] font-mono">Lvl {fromXP.lvl} • prev {fromXP.prevCum} • next {fromXP.nextCum} • toNext {fromXP.toNext}</div>
            </div>
          </div>
          <div>
            <div className="text-gray-400 mb-1">XP for Level</div>
            <div className="flex items-end gap-2">
              <label className="flex flex-col">Level<input type="number" value={levelQuery} onChange={(e)=> setLevelQuery(parseInt(e.target.value)||1)} className="bg-retro-panel border border-gray-700 px-2 py-1 w-24" /></label>
              <div className="text-[10px] font-mono">xp {fromLevel.xp} • cum {fromLevel.cum} • toNext {fromLevel.toNext}</div>
            </div>
          </div>
        </div>
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2 text-xs">
        <div className="flex items-center justify-between">
          <div className="text-gray-300 flex items-center gap-2">Export / Import <InfoPopover label="Export / Import">Copy JSON with configuration and series, download, or upload to restore. A Full Link shares the same config via URL hash.</InfoPopover></div>
          <div className="flex gap-2">
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> { copyCsv(JSON.stringify(makeConfig(), null, 2)); award('export_copy_json', 2, 30000); }}>{copiedCsv? 'Copied!' : 'Copy JSON'}</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=>{ try{ const blob=new Blob([JSON.stringify(makeConfig(),null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='xp-curve-config.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(url), 1000);}catch{} }}>Download JSON</button>
            <label className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px] cursor-pointer">Upload JSON
              <input type="file" accept="application/json" className="hidden" onChange={async (e)=>{ const f=e.target.files?.[0]; if(!f) return; setImportError(undefined); try{ const txt=await f.text(); const o=JSON.parse(txt);
                const ok = o && typeof o==='object' && typeof o.curveType==='string' && o.params && typeof o.params==='object' && isFinite(o.levels);
                if(!ok){ setImportError('Invalid config: missing required fields.'); return; }
                applyConfig(o);
              }catch{ setImportError('Could not parse JSON file.'); } }} />
            </label>
          </div>
          {importError && <div className="text-[10px] text-red-300 mt-1">{importError}</div>}
        </div>
      </div>
    </div>
  );
}
