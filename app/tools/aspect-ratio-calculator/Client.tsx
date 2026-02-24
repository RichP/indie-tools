"use client";
import { useEffect, useMemo, useState } from 'react';
import useCopy from '@/hooks/useCopy';
import InfoPopover from '@/components/InfoPopover';
import { encodeCfgToHash, decodeCfgFromHash } from '@/lib/hashcfg';
import useXpAwarder from '@/hooks/useXpAwarder';
import useHashConfig from '@/hooks/useHashConfig';
import Button from '@/components/ui/Button';

function simplify(w: number, h: number) {
  if(!isFinite(w) || !isFinite(h) || w<=0 || h<=0) return [0,0];
  const decs = (n:number)=>{
    const s = String(n);
    const i = s.indexOf('.');
    return i>=0? Math.min(6, s.length - i - 1) : 0;
  };
  const d = Math.max(decs(w), decs(h));
  const f = Math.pow(10, d);
  const W = Math.round(w * f);
  const H = Math.round(h * f);
  function gcd(a: number, b: number): number { a=Math.abs(a); b=Math.abs(b); return b===0? a : gcd(b, a%b); }
  const g = gcd(W,H) || 1;
  return [Math.floor(W/g), Math.floor(H/g)];
}

export default function Client() {
  const award = useXpAwarder('aspect-ratio-calculator');
  const { setHash } = useHashConfig<any>(applyConfig);
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [lock, setLock] = useState(true);
  const [containerW, setContainerW] = useState(1920);
  const [containerH, setContainerH] = useState(1080);
  const [ratioInput, setRatioInput] = useState('');
  const [ratioError, setRatioError] = useState<string|null>(null);
  const [driver, setDriver] = useState<'width'|'height'>('width');
  const [dpi, setDpi] = useState(96);
  const [safeTopPct, setSafeTopPct] = useState(0);
  const [safeRightPct, setSafeRightPct] = useState(0);
  const [safeBottomPct, setSafeBottomPct] = useState(0);
  const [safeLeftPct, setSafeLeftPct] = useState(0);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [gridOpen, setGridOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [altWidth, setAltWidth] = useState(1280);
  const [altHeight, setAltHeight] = useState(720);
  const [altLock, setAltLock] = useState(true);
  const [gridCustom, setGridCustom] = useState<null | Array<{label:string,w:number,h:number}>>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [configText, setConfigText] = useState('');
  const [configError, setConfigError] = useState<string|null>(null);
  const [gridProfile, setGridProfile] = useState<'pc'|'mobile'|'console'|'custom'>('pc');
  const [showHelp, setShowHelp] = useState(true);
  // InfoPopover is shared now
  const defaultGrids = useMemo(()=>({
    pc: [
      { label:'1080p 16:9', w:1920, h:1080},
      { label:'1440p 16:9', w:2560, h:1440},
      { label:'4K 16:9', w:3840, h:2160},
      { label:'Ultrawide 21:9', w:3440, h:1440},
      { label:'Super UW 32:9', w:5120, h:1440},
      { label:'Steam Deck 16:10', w:1280, h:800},
    ],
    mobile: [
      { label:'iPhone 14 Pro', w:2556, h:1179},
      { label:'iPhone 15 Pro Max', w:1290, h:2796},
      { label:'Pixel 8 Pro', w:1344, h:2992},
      { label:'Galaxy S23 Ultra', w:1440, h:3088},
      { label:'Android QHD+', w:1440, h:3200},
      { label:'Vertical FHD', w:1080, h:1920},
      { label:'iPad Pro 12.9', w:2732, h:2048},
      { label:'iPad Air 10.9', w:2360, h:1640},
    ],
    console: [
      { label:'PS5 4K', w:3840, h:2160},
      { label:'PS5 1440p', w:2560, h:1440},
      { label:'Xbox Series X 4K', w:3840, h:2160},
      { label:'Xbox Series X 1440p', w:2560, h:1440},
      { label:'Switch Docked', w:1920, h:1080},
      { label:'Switch Handheld', w:1280, h:720},
    ],
    custom: [] as Array<{label:string,w:number,h:number}>,
  }),[]);
  const currentGrid = useMemo(()=> (gridCustom ?? defaultGrids[gridProfile]), [gridCustom, defaultGrids, gridProfile]);
  // Config helpers for share/import
  function makeConfig(){
    return {
      w: width, h: height,
      aw: altWidth, ah: altHeight, altLock,
      cw: containerW, ch: containerH,
      lock,
      drv: (driver==='width'?'w':'h'),
      dpi,
      safe: { t: safeTopPct, r: safeRightPct, b: safeBottomPct, l: safeLeftPct },
      gridProfile,
      grid: gridCustom,
    };
  }
  function applyConfig(o:any){
    try{
      if(o && typeof o==='object'){
        if(isFinite(o.w)) setWidth(Number(o.w)); if(isFinite(o.h)) setHeight(Number(o.h));
        if(isFinite(o.aw)) setAltWidth(Number(o.aw)); if(isFinite(o.ah)) setAltHeight(Number(o.ah));
        if(typeof o.altLock==='boolean') setAltLock(!!o.altLock);
        if(isFinite(o.cw)) setContainerW(Number(o.cw)); if(isFinite(o.ch)) setContainerH(Number(o.ch));
        if(typeof o.lock==='boolean') setLock(!!o.lock);
        if(o.drv==='w' || o.drv==='h') setDriver(o.drv==='w'? 'width':'height');
        if(isFinite(o.dpi)) setDpi(Number(o.dpi));
        if(o.safe){ if(isFinite(o.safe.t)) setSafeTopPct(Number(o.safe.t)); if(isFinite(o.safe.r)) setSafeRightPct(Number(o.safe.r)); if(isFinite(o.safe.b)) setSafeBottomPct(Number(o.safe.b)); if(isFinite(o.safe.l)) setSafeLeftPct(Number(o.safe.l)); }
        if(typeof o.gridProfile==='string' && (['pc','mobile','console','custom'] as any).includes(o.gridProfile)) setGridProfile(o.gridProfile);
        if(Array.isArray(o.grid)){
          const g = o.grid.filter((x:any)=> x && typeof x.label==='string' && isFinite(x.w) && isFinite(x.h)).map((x:any)=> ({ label:String(x.label), w:Number(x.w), h:Number(x.h) }));
          setGridCustom(g.length>0? g : null);
        }
      }
    }catch{}
  }
  // Using shared base64url helpers
  // Load persisted
  useEffect(()=>{
    try{
      const w = localStorage.getItem('ar_width'); if(w) setWidth(parseFloat(w));
      const h = localStorage.getItem('ar_height'); if(h) setHeight(parseFloat(h));
      const l = localStorage.getItem('ar_lock'); if(l!==null) setLock(l==='1');
      const cw = localStorage.getItem('ar_cw'); if(cw) setContainerW(parseFloat(cw));
      const ch = localStorage.getItem('ar_ch'); if(ch) setContainerH(parseFloat(ch));
  const dr = localStorage.getItem('ar_driver'); if(dr==='width'||dr==='height') setDriver(dr as any);
  const pd = localStorage.getItem('ar_dpi'); if(pd) setDpi(parseFloat(pd));
  const sf = localStorage.getItem('ar_safe'); if(sf){ try{ const o = JSON.parse(sf); setSafeTopPct(o.t||0); setSafeRightPct(o.r||0); setSafeBottomPct(o.b||0); setSafeLeftPct(o.l||0);}catch{} }
    }catch{}
  },[]);
  useEffect(()=>{ try{ localStorage.setItem('ar_width', String(width)); }catch{} }, [width]);
  useEffect(()=>{ try{ localStorage.setItem('ar_height', String(height)); }catch{} }, [height]);
  useEffect(()=>{ try{ localStorage.setItem('ar_lock', lock? '1':'0'); }catch{} }, [lock]);
  useEffect(()=>{ try{ localStorage.setItem('ar_cw', String(containerW)); }catch{} }, [containerW]);
  useEffect(()=>{ try{ localStorage.setItem('ar_ch', String(containerH)); }catch{} }, [containerH]);
  useEffect(()=>{ try{ localStorage.setItem('ar_driver', driver); }catch{} }, [driver]);
  useEffect(()=>{ try{ localStorage.setItem('ar_dpi', String(dpi)); }catch{} }, [dpi]);
  useEffect(()=>{ try{ localStorage.setItem('ar_safe', JSON.stringify({ t: safeTopPct, r: safeRightPct, b: safeBottomPct, l: safeLeftPct })); }catch{} }, [safeTopPct, safeRightPct, safeBottomPct, safeLeftPct]);
  // Parse URL to restore basic settings
  useEffect(()=>{
    try{
      const u = new URL(window.location.href);
      const s = u.searchParams;
  const qw=s.get('w'), qh=s.get('h'), qcw=s.get('cw'), qch=s.get('ch'), ql=s.get('lock'), qd=s.get('drv');
  const qdpi = s.get('dpi');
  const qst = s.get('st'), qsr = s.get('sr'), qsb = s.get('sb'), qsl = s.get('sl');
  const qaw=s.get('aw'), qah=s.get('ah');
      if(qw) setWidth(parseFloat(qw)); if(qh) setHeight(parseFloat(qh));
  if(qaw) setAltWidth(parseFloat(qaw)); if(qah) setAltHeight(parseFloat(qah));
      if(qcw) setContainerW(parseFloat(qcw)); if(qch) setContainerH(parseFloat(qch));
      if(ql) setLock(ql==='1'); if(qd==='w'||qd==='h') setDriver(qd==='w'? 'width':'height');
  if(qdpi) { const v=parseFloat(qdpi); if(isFinite(v) && v>0) setDpi(v); }
  if(qst!==null) { const v=parseFloat(qst||'0'); if(isFinite(v) && v>=0) setSafeTopPct(v); }
  if(qsr!==null) { const v=parseFloat(qsr||'0'); if(isFinite(v) && v>=0) setSafeRightPct(v); }
  if(qsb!==null) { const v=parseFloat(qsb||'0'); if(isFinite(v) && v>=0) setSafeBottomPct(v); }
  if(qsl!==null) { const v=parseFloat(qsl||'0'); if(isFinite(v) && v>=0) setSafeLeftPct(v); }
  // If hash contains a full config, apply it last to override
  const cfg = decodeCfgFromHash(u.hash);
  if(cfg) applyConfig(cfg);
    }catch{}
  },[]);
  const ratio = useMemo(()=> simplify(width, height), [width, height]);
  // Persist help toggle
  useEffect(()=>{
    try{ const sh = localStorage.getItem('ar_show_help'); if(sh!=null) setShowHelp(sh==='1'); }catch{}
  },[]);
  useEffect(()=>{ try{ localStorage.setItem('ar_show_help', showHelp? '1':'0'); }catch{} },[showHelp]);
  function onWidth(val: number) {
    if(!isFinite(val) || val<=0) { setWidth(0); return; }
    if (lock && driver==='width') { const r = ratio[1]/Math.max(1,ratio[0]); setWidth(val); setHeight(Math.round(val * r)); }
    else setWidth(val);
  }
  function onHeight(val: number) {
    if(!isFinite(val) || val<=0) { setHeight(0); return; }
    if (lock && driver==='height') { const r = ratio[0]/Math.max(1,ratio[1]); setHeight(val); setWidth(Math.round(val * r)); }
    else setHeight(val);
  }
  const decimalRatio = useMemo(()=> (height>0? (width/height) : 0), [width,height]);
  const altDecimalRatio = useMemo(()=> (altHeight>0? (altWidth/altHeight) : 0), [altWidth,altHeight]);
  const standards = useMemo(()=>[
    { label:'16:9', w:16, h:9 },
    { label:'4:3', w:4, h:3 },
    { label:'21:9', w:21, h:9 },
    { label:'9:16', w:9, h:16 },
    { label:'1:1', w:1, h:1 },
    { label:'3:2', w:3, h:2 },
    { label:'2.39:1', w:2.39, h:1 },
    { label:'2.35:1', w:2.35, h:1 },
    { label:'5:4', w:5, h:4 },
  ],[]);
  const closest = useMemo(()=>{
    const r = decimalRatio || 0;
    return standards.map(s=> { const rs=s.w/s.h; const err = Math.abs(rs - r)/(r||1); return { ...s, err }; }).sort((a,b)=> a.err-b.err).slice(0,3);
  },[decimalRatio, standards]);
  const previewDims = useMemo(()=>{
    const maxW = 240, maxH = 140;
    if(width<=0 || height<=0) return { w: 0, h: 0 };
    const s = Math.min(maxW/width, maxH/height);
    return { w: Math.round(width*s), h: Math.round(height*s)};
  },[width,height]);
  function onAltWidth(val: number){
    if(!isFinite(val) || val<=0) { setAltWidth(0); return; }
    const r = altHeight>0? (altWidth/altHeight) : (ratio[0]/Math.max(1,ratio[1]));
    if(altLock){ setAltWidth(val); setAltHeight(Math.round(val / r)); } else setAltWidth(val);
  }
  function onAltHeight(val: number){
    if(!isFinite(val) || val<=0) { setAltHeight(0); return; }
    const r = altHeight>0? (altWidth/altHeight) : (ratio[0]/Math.max(1,ratio[1]));
    if(altLock){ setAltHeight(val); setAltWidth(Math.round(val * r)); } else setAltHeight(val);
  }
  const containFit = useMemo(()=>{
    if(width<=0 || height<=0 || containerW<=0 || containerH<=0) return { w:0,h:0, scale:0, padX:0, padY:0 };
    const s = Math.min(containerW/width, containerH/height);
    const w = Math.round(width*s), h = Math.round(height*s);
    return { w, h, scale: s, padX: Math.max(0, Math.round((containerW - w)/2)), padY: Math.max(0, Math.round((containerH - h)/2)) };
  },[width,height,containerW,containerH]);
  const coverFit = useMemo(()=>{
    if(width<=0 || height<=0 || containerW<=0 || containerH<=0) return { w:0,h:0, scale:0, cropX:0, cropY:0 };
    const s = Math.max(containerW/width, containerH/height);
    const w = Math.round(width*s), h = Math.round(height*s);
    return { w, h, scale: s, cropX: Math.max(0, Math.round((w - containerW)/2)), cropY: Math.max(0, Math.round((h - containerH)/2)) };
  },[width,height,containerW,containerH]);
  const { copy, copied } = useCopy();
  function copyLink(){
    try{
      const u = new URL(window.location.href);
  const sp = u.searchParams; sp.set('w', String(width)); sp.set('h', String(height)); sp.set('aw', String(altWidth)); sp.set('ah', String(altHeight)); sp.set('cw', String(containerW)); sp.set('ch', String(containerH)); sp.set('lock', lock? '1':'0'); sp.set('drv', driver==='width'? 'w':'h');
  sp.set('dpi', String(dpi));
  sp.set('st', String(safeTopPct)); sp.set('sr', String(safeRightPct)); sp.set('sb', String(safeBottomPct)); sp.set('sl', String(safeLeftPct));
  sp.set('gp', gridProfile);
      u.search = sp.toString();
  copy(u.toString());
  award('copy_link', 2, 20000);
    }catch{}
  }
  function copyFullLink(){
    try{
      const u = new URL(window.location.href);
      u.hash = encodeCfgToHash(makeConfig());
  copy(u.toString());
  award('copy_full_link', 3, 30000);
    }catch{}
  }
  function onDimKey(e: any, which:'w'|'h'){
    const delta = (e.shiftKey? 10 : 1) * (e.key==='ArrowUp'? 1 : e.key==='ArrowDown'? -1 : 0);
    if(!delta) return; e.preventDefault();
    if(which==='w') onWidth(Math.max(1, width + delta)); else onHeight(Math.max(1, height + delta));
  }
  const safeContent = useMemo(()=>{
    const left = Math.round(width * (safeLeftPct/100));
    const right = Math.round(width * (safeRightPct/100));
    const top = Math.round(height * (safeTopPct/100));
    const bottom = Math.round(height * (safeBottomPct/100));
    const w = Math.max(0, width - left - right);
    const h = Math.max(0, height - top - bottom);
    return { w, h, ratio: h>0? w/h : 0 };
  },[width,height,safeTopPct,safeRightPct,safeBottomPct,safeLeftPct]);
  return (
    <div className="flex flex-col gap-4 hud-panel p-4">
      <h1 className="font-pixel text-retro-accent text-sm">Aspect Ratio Calculator</h1>
      <div className="bg-retro-panel border border-gray-700 p-2">
        <div className="flex items-center justify-between">
          <div className="text-gray-300">How To Use</div>
          <button className={`px-2 py-1 border border-gray-600 ${showHelp? 'bg-retro-accent text-black':'bg-black/40 text-white'}`} onClick={()=> setShowHelp(v=> !v)} aria-expanded={showHelp} aria-controls="ar-help">{showHelp? 'Hide Help':'Show Help'}</button>
        </div>
        {showHelp && (
          <div id="ar-help" className="text-[10px] leading-5 bg-black/40 border border-gray-700 p-3 mt-2">
            <div className="mb-2">Quick start: set <b>Target Width/Height</b> or pick a <b>Resolution Preset</b>. Keep <b>Lock aspect</b> on and choose a <b>Driver</b> to decide which dimension controls the other.</div>
            <ul className="list-disc ml-4 space-y-1">
              <li><b>Ratio Preset</b>: applies common ratios; height updates from width when locked.</li>
              <li><b>Driver</b>: Width→Height or Height→Width when locked.</li>
              <li><b>Arrow keys</b> on inputs nudge by 1; hold Shift for 10.</li>
              <li><b>Copy Link</b>: compact URL params. <b>Copy Full Link</b>: full state via <code>#cfg</code> (includes grid and safe areas).</li>
              <li><b>Fit Calculator</b>: enter container size to see <i>contain</i>/<i>cover</i>, scale %, and letterbox/crop.</li>
              <li><b>Density & Units</b>: set DPI/PPI to derive inches/mm; “Set by Width (in)” back-computes pixels.</li>
              <li><b>Safe Areas</b>: inset UI by % from each edge; use presets like Console Overscan 5–10%.</li>
              <li><b>Preview Grid</b>: compare how this aspect fits across PC/Mobile/Console targets; supports custom grids.</li>
              <li><b>Compare</b>: toggle an alternate resolution to view side-by-side grid/metrics.</li>
              <li><b>Export / Import</b>: copy/download JSON, upload to restore or share configurations.</li>
              <li><b>Snippets</b>: ready-to-copy CSS / Unity / Unreal / Godot helpers.</li>
              <li><b>Batch Table</b>: paste many sizes to get simplified ratios and closest standards.</li>
            </ul>
          </div>
        )}
      </div>
      <div className="flex gap-4 flex-wrap text-xs items-end">
        <label className="flex flex-col"><span className="flex items-center gap-1">Target Width (px) <InfoPopover label="Target Width">Pixel width of your target content. With <b>Lock aspect</b> on, the other dimension updates based on the selected <b>Driver</b>.</InfoPopover></span>
          <input type="number" value={width} onChange={(e)=> onWidth(parseFloat(e.target.value)||0)} onKeyDown={(e)=> onDimKey(e, 'w')} className="bg-retro-panel border border-gray-700 px-2 py-1" />
        </label>
        <label className="flex flex-col"><span className="flex items-center gap-1">Target Height (px) <InfoPopover label="Target Height">Pixel height of your target content. When locked, it follows width or drives width depending on <b>Driver</b>.</InfoPopover></span>
          <input type="number" value={height} onChange={(e)=> onHeight(parseFloat(e.target.value)||0)} onKeyDown={(e)=> onDimKey(e, 'h')} className="bg-retro-panel border border-gray-700 px-2 py-1" />
        </label>
        <label className="flex items-center gap-2">Lock aspect
          <input type="checkbox" checked={lock} onChange={(e)=> setLock(e.target.checked)} />
          <InfoPopover label="Lock aspect">When enabled, the aspect ratio stays constant. Changes to the driver dimension will automatically update the other dimension.</InfoPopover>
        </label>
        <label className="flex items-center gap-2">Ratio Preset
          <select className="bg-retro-panel border border-gray-700 px-1" defaultValue="" onChange={(e)=> {
            const val = e.target.value; if(!val) return; const [rw,rh] = val.split(':').map(Number);
            if(!rw||!rh) return; setHeight(Math.round(width * rh/rw)); setRatioInput(val); e.currentTarget.value='';
          }}>
            <option value="" disabled>Choose…</option>
            <option value="16:9">16:9 (HD/FullHD/4K)</option>
            <option value="4:3">4:3 (Classic)</option>
            <option value="21:9">21:9 (Ultrawide)</option>
            <option value="9:16">9:16 (Vertical)</option>
            <option value="1:1">1:1 (Square)</option>
            <option value="3:2">3:2</option>
            <option value="2.39:1">2.39:1 (CinemaScope)</option>
          </select>
          <InfoPopover label="Ratio Preset">Quickly apply a standard aspect ratio. With <b>Lock aspect</b> on, the height will be recalculated from the current width.</InfoPopover>
        </label>
        <label className="flex items-center gap-2">Ratio
          <input type="text" placeholder="W:H (e.g., 16:9)" value={ratioInput} onChange={(e)=> { setRatioInput(e.target.value); setRatioError(null); }} onBlur={()=>{
            const m = ratioInput.replace(/\s+/g,'').match(/^([0-9]*\.?[0-9]+):([0-9]*\.?[0-9]+)$/);
            if(!m){ setRatioError('Invalid format. Use W:H, e.g., 16:9 or 2.39:1'); return; }
            const rw=parseFloat(m[1]), rh=parseFloat(m[2]); if(rw>0&&rh>0){ setHeight(Math.round(width * rh/rw)); setRatioError(null); }
            else { setRatioError('Values must be > 0'); }
          }} className="bg-retro-panel border border-gray-700 px-2 py-1 w-32" />
          <InfoPopover label="Custom Ratio">Type any ratio like 16:9, 2.39:1, or 3:2. When locked, height is recalculated from width.</InfoPopover>
        </label>
        <label className="flex items-center gap-2">Resolution Preset
          <select className="bg-retro-panel border border-gray-700 px-1" defaultValue="" onChange={(e)=> { const v=e.target.value; if(!v) return; const [w,h]=v.split('x').map(Number); if(w&&h){ setWidth(w); setHeight(h);} e.currentTarget.value=''; }}>
            <option value="" disabled>Choose…</option>
            <option value="1920x1080">1080p (1920×1080)</option>
            <option value="2560x1440">1440p (2560×1440)</option>
            <option value="3840x2160">4K (3840×2160)</option>
            <option value="1080x1920">Vertical FHD (1080×1920)</option>
            <option value="2556x1179">iPhone 14 Pro (2556×1179)</option>
            <option value="1290x2796">iPhone 15 Pro Max (1290×2796)</option>
            <option value="1440x3200">Android QHD+ (1440×3200)</option>
            <option value="1280x800">Steam Deck (1280×800)</option>
            <option value="1920x1200">Steam Deck Docked (1920×1200)</option>
            <option value="1280x720">Nintendo Switch Handheld (1280×720)</option>
            <option value="1920x1080">Nintendo Switch Docked (1920×1080)</option>
            <option value="3440x1440">Ultrawide 21:9 (3440×1440)</option>
            <option value="5120x1440">Super Ultrawide 32:9 (5120×1440)</option>
            <option value="2732x2048">iPad Pro 12.9 (2732×2048)</option>
            <option value="2360x1640">iPad Air 10.9 (2360×1640)</option>
            <option value="1344x2992">Pixel 8 Pro (1344×2992)</option>
            <option value="1440x3088">Galaxy S23 Ultra (1440×3088)</option>
            <option value="2560x1440">PS5 1440p (2560×1440)</option>
            <option value="3840x2160">PS5 4K (3840×2160)</option>
            <option value="2560x1440">Xbox Series X 1440p (2560×1440)</option>
            <option value="3840x2160">Xbox Series X 4K (3840×2160)</option>
          </select>
          <InfoPopover label="Resolution Preset">Sets exact pixel resolution for popular devices and targets.</InfoPopover>
        </label>
        <label className="flex items-center gap-2">Driver
          <select className="bg-retro-panel border border-gray-700 px-1" value={driver} onChange={(e)=> setDriver(e.target.value as any)}>
            <option value="width">Width→Height</option>
            <option value="height">Height→Width</option>
          </select>
          <InfoPopover label="Driver">Determines which dimension controls the other while locked. Width→Height means changing width recalculates height, and vice versa.</InfoPopover>
        </label>
  <Button onClick={copyLink} aria-label="Copy link with current settings" title="Copy a link with current settings (URL params)">Copy Link</Button>
  <Button onClick={copyFullLink} aria-label="Copy full-state link" title="Copy a full-state link (#cfg hash)">Copy Full Link</Button>
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2">
        <div className="flex items-center justify-between">
          <div className="text-gray-300">Compare</div>
          <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> setCompareOpen(v=> !v)}>{compareOpen? 'Hide' : 'Show'}</button>
        </div>
        {compareOpen && (
          <div className="mt-2 flex gap-4 flex-wrap items-end text-xs">
            <label className="flex flex-col">Alt Width
              <input type="number" value={altWidth} onChange={(e)=> onAltWidth(parseFloat(e.target.value)||0)} className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" />
            </label>
            <label className="flex flex-col">Alt Height
              <input type="number" value={altHeight} onChange={(e)=> onAltHeight(parseFloat(e.target.value)||0)} className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" />
            </label>
            <label className="flex items-center gap-2">Lock Ratio
              <input type="checkbox" checked={altLock} onChange={(e)=> setAltLock(e.target.checked)} />
            </label>
            <div className="text-[10px] text-gray-400">Alt Decimal: {altDecimalRatio? altDecimalRatio.toFixed(6) : '—'} : 1</div>
          </div>
        )}
      </div>
      <div className="text-xs flex items-center gap-2">Simplified: {ratio[0]} : {ratio[1]}
  <button onClick={()=> { copy(`${ratio[0]}:${ratio[1]}`); award('copy_ratio', 1, 15000); }} className="px-2 py-1 bg-retro-accent text-black font-pixel text-[9px]">{copied? 'Copied!' : 'Copy'}</button>
        <span className="text-gray-400">Decimal:</span> {decimalRatio? decimalRatio.toFixed(6) : '—'} : 1
  <button onClick={()=> { copy(`aspect-ratio: ${ratio[0]} / ${ratio[1]};`); award('copy_css', 1, 15000); }} className="px-2 py-1 bg-retro-accent2 text-black font-pixel text-[9px]">Copy CSS</button>
      </div>
      {ratioError && <div className="text-[10px] text-red-400">{ratioError}</div>}
      <div className="text-[10px] text-gray-400">Closest standard: {closest.map(c=> `${c.label} (${(c.err*100).toFixed(2)}% err)`).join(', ')}</div>
      <div className="flex gap-6 flex-wrap items-start text-xs">
        <div className="bg-retro-panel border border-gray-700 p-2">
          <div className="text-gray-300 mb-1">Preview</div>
          <div className="w-[260px] h-[160px] bg-black/40 border border-gray-700 flex items-center justify-center">
            <div style={{ width: previewDims.w, height: previewDims.h }} className="bg-retro-accent/40 border border-retro-accent" />
          </div>
          <div className="mt-1 text-gray-400">Scaled preview within 260×160</div>
        </div>
        <div className="bg-retro-panel border border-gray-700 p-2">
          <div className="text-gray-300 mb-1 flex items-center gap-2">Fit Calculator <InfoPopover label="Fit Calculator">Compare your content inside a container (e.g., window or viewport). <b>Contain</b> fits entirely with letterbox/pillarbox; <b>Cover</b> fills and crops overflow.</InfoPopover></div>
          <div className="flex gap-2 flex-wrap">
            <label className="flex flex-col">Container W
              <input type="number" value={containerW} onChange={(e)=> setContainerW(Math.max(1, parseFloat(e.target.value)||0))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" />
            </label>
            <label className="flex flex-col">Container H
              <input type="number" value={containerH} onChange={(e)=> setContainerH(Math.max(1, parseFloat(e.target.value)||0))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" />
            </label>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="bg-black/40 border border-gray-700 p-2">
              <div className="font-pixel text-retro-accent">Contain</div>
              <div>Size: {containFit.w}×{containFit.h}</div>
              <div>Scale: {(containFit.scale*100).toFixed(2)}%</div>
              <div>Letterbox: {containFit.padX}×{containFit.padY}</div>
            </div>
            <div className="bg-black/40 border border-gray-700 p-2">
              <div className="font-pixel text-retro-accent">Cover</div>
              <div>Size: {coverFit.w}×{coverFit.h}</div>
              <div>Scale: {(coverFit.scale*100).toFixed(2)}%</div>
              <div>Crop: {coverFit.cropX}×{coverFit.cropY}</div>
            </div>
          </div>
        </div>
        <div className="bg-retro-panel border border-gray-700 p-2">
          <div className="text-gray-300 mb-1 flex items-center gap-2">Density & Units <InfoPopover label="DPI/PPI">Use your display&apos;s DPI/PPI to convert pixel sizes to inches/mm. &quot;Set by Width (in)&quot; lets you back-calculate pixels at the current ratio.</InfoPopover></div>
          <label className="flex items-center gap-2">DPI/PPI
            <input type="number" value={dpi} onChange={(e)=> setDpi(Math.max(1, parseFloat(e.target.value)||0))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-24" />
          </label>
          <div className="grid grid-cols-2 gap-2 mt-2 text-[10px]">
            <div className="bg-black/40 border border-gray-700 p-2">
              <div className="font-pixel text-retro-accent">From Pixels</div>
              <div>Width: {(width/ dpi).toFixed(2)} in · {(width*25.4/dpi).toFixed(1)} mm</div>
              <div>Height: {(height/ dpi).toFixed(2)} in · {(height*25.4/dpi).toFixed(1)} mm</div>
            </div>
            <div className="bg-black/40 border border-gray-700 p-2">
              <div className="font-pixel text-retro-accent">Set by Width (in)</div>
              <label className="flex items-center gap-2">Target width (in)
                <input type="number" step={0.01} onChange={(e)=>{ const inch=parseFloat(e.target.value)||0; if(inch<=0) return; const px=Math.round(inch*dpi); onWidth(px); }} className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" />
              </label>
              <div className="text-gray-400">Uses current ratio and DPI to derive height.</div>
            </div>
          </div>
        </div>
        <div className="bg-retro-panel border border-gray-700 p-2">
          <div className="text-gray-300 mb-1 flex items-center gap-2">Safe Areas <InfoPopover label="Safe Areas">Inset UI content by a percentage of each edge to avoid notches/overscan. Use presets for iOS notches or console overscan.</InfoPopover></div>
          <div className="flex gap-2 flex-wrap items-end">
            <label className="flex flex-col">Top %
              <input type="number" value={safeTopPct} onChange={(e)=> setSafeTopPct(Math.max(0, parseFloat(e.target.value)||0))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-24" />
            </label>
            <label className="flex flex-col">Right %
              <input type="number" value={safeRightPct} onChange={(e)=> setSafeRightPct(Math.max(0, parseFloat(e.target.value)||0))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-24" />
            </label>
            <label className="flex flex-col">Bottom %
              <input type="number" value={safeBottomPct} onChange={(e)=> setSafeBottomPct(Math.max(0, parseFloat(e.target.value)||0))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-24" />
            </label>
            <label className="flex flex-col">Left %
              <input type="number" value={safeLeftPct} onChange={(e)=> setSafeLeftPct(Math.max(0, parseFloat(e.target.value)||0))} className="bg-retro-panel border border-gray-700 px-2 py-1 w-24" />
            </label>
            <label className="flex items-center gap-2">Preset
              <select className="bg-retro-panel border border-gray-700 px-1" defaultValue="" onChange={(e)=>{ const v=e.target.value; if(v==='iosP'){ setSafeTopPct(5.4); setSafeBottomPct(4.2); setSafeLeftPct(0); setSafeRightPct(0);} else if(v==='iosL'){ setSafeTopPct(0); setSafeBottomPct(0); setSafeLeftPct(6); setSafeRightPct(6);} else if(v==='overscan5'){ setSafeTopPct(5); setSafeRightPct(5); setSafeBottomPct(5); setSafeLeftPct(5);} else if(v==='overscan10'){ setSafeTopPct(10); setSafeRightPct(10); setSafeBottomPct(10); setSafeLeftPct(10);} else if(v==='none'){ setSafeTopPct(0); setSafeRightPct(0); setSafeBottomPct(0); setSafeLeftPct(0);} e.currentTarget.value=''; }}>
                <option value="" disabled>Choose…</option>
                <option value="iosP">iOS Notch Portrait</option>
                <option value="iosL">iOS Notch Landscape</option>
                <option value="overscan5">Console Overscan 5%</option>
                <option value="overscan10">Console Overscan 10%</option>
                <option value="none">None</option>
              </select>
            </label>
          </div>
          <div className="mt-2 text-[10px]">Safe content: {safeContent.w}×{safeContent.h} • AR {safeContent.ratio? safeContent.ratio.toFixed(4) : '—'}:1</div>
        </div>
        <div className="bg-retro-panel border border-gray-700 p-2">
          <div className="text-gray-300 mb-1 flex items-center gap-2">Snippets <InfoPopover label="Code Snippets">Copy ready-made snippets for CSS and common engines based on the current ratio and safe area.</InfoPopover></div>
          <div className="grid grid-cols-1 gap-1">
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> { copy(`aspect-ratio: ${ratio[0]} / ${ratio[1]};`); award('snippet_css_aspect', 1, 15000); }}>Copy CSS aspect-ratio</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> { copy(`.box { position: relative; width: 100%; }\n.box::before { content:''; display:block; padding-top: ${(ratio[1]/ratio[0]*100).toFixed(6)}%; }\n.box > * { position:absolute; inset:0; }`); award('snippet_css_padding', 1, 15000); }}>Copy padding-top hack</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> { copy(`<img src=\"...\" style=\"width:100%;height:100%;object-fit:contain;aspect-ratio:${ratio[0]} / ${ratio[1]};\" />`); award('snippet_contain', 1, 15000); }}>Copy object-fit: contain</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> { copy(`<img src=\"...\" style=\"width:100%;height:100%;object-fit:cover;aspect-ratio:${ratio[0]} / ${ratio[1]};\" />`); award('snippet_cover', 1, 15000); }}>Copy object-fit: cover</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" title="Unity C# script to letterbox the Camera to the target aspect" onClick={()=>{
              const ta = ratio[0]/Math.max(1,ratio[1]);
              const code = `using UnityEngine;\n// Attach to main Camera to enforce ${ratio[0]}:${ratio[1]} (${ta.toFixed(6)}:1)\n[RequireComponent(typeof(Camera))]\npublic class LetterboxAspect : MonoBehaviour {\n  void Start(){ Apply(); }\n  void OnEnable(){ Apply(); }\n  void OnValidate(){ Apply(); }\n  void Apply(){\n    var cam = GetComponent<Camera>();\n    float target = ${ta.toFixed(8)}f;\n    float window = (float)Screen.width / Screen.height;\n    float scale = window / target;\n    if(scale < 1f){ // add letterbox top/bottom\n      float h = scale;\n      cam.rect = new Rect(0f, (1f-h)*0.5f, 1f, h);\n    } else { // add pillarbox left/right\n      float w = 1f/scale;\n      cam.rect = new Rect((1f-w)*0.5f, 0f, w, 1f);\n    }\n  }\n}`;
              copy(code);
              award('snippet_unity_letterbox', 2, 30000);
            }}>Copy Unity: Letterbox Camera</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" title="Unity Safe Area anchors using current safe-area percentages" onClick={()=>{
              const l = (safeLeftPct/100).toFixed(6), r = (safeRightPct/100).toFixed(6), t=(safeTopPct/100).toFixed(6), b=(safeBottomPct/100).toFixed(6);
              const code = `using UnityEngine;\nusing UnityEngine.UI;\n// Attach to a top-level RectTransform to constrain UI within safe area\npublic class ApplySafeArea : MonoBehaviour {\n  void Start(){ Apply(); }\n  void OnValidate(){ Apply(); }\n  void Apply(){\n    var rt = GetComponent<RectTransform>();\n    if(rt==null) return;\n    // Percent of screen edges (current): top ${safeTopPct.toFixed(2)}%, right ${safeRightPct.toFixed(2)}%, bottom ${safeBottomPct.toFixed(2)}%, left ${safeLeftPct.toFixed(2)}%\n    Vector2 min = new Vector2(${l}f, ${b}f);\n    Vector2 max = new Vector2(${(1 - safeRightPct/100).toFixed(6)}f, ${(1 - safeTopPct/100).toFixed(6)}f);\n    rt.anchorMin = min;\n    rt.anchorMax = max;\n    rt.offsetMin = Vector2.zero;\n    rt.offsetMax = Vector2.zero;\n  }\n}`;
              copy(code);
              award('snippet_unity_safe_area', 2, 30000);
            }}>Copy Unity: Safe Area (Anchors)</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" title="Unity orthographic camera: maintain width across aspect ratios" onClick={()=>{
              const target = (ratio[0]/Math.max(1, ratio[1])).toFixed(6);
              const code = `using UnityEngine;\n// Keep design width constant by adjusting orthographic size based on aspect (${ratio[0]}:${ratio[1]} target ${target}:1)\n[RequireComponent(typeof(Camera))]\npublic class OrthoWidthLock : MonoBehaviour {\n  public float designOrthoSize = 5f; // at target aspect\n  void LateUpdate(){\n    var cam = GetComponent<Camera>();\n    if(!cam.orthographic) return;\n    float targetAspect = ${target}f;\n    float currentAspect = (float)Screen.width / Screen.height;\n    float scale = targetAspect / Mathf.Max(0.0001f, currentAspect);\n    cam.orthographicSize = designOrthoSize * scale;\n  }\n}`;
              copy(code);
              award('snippet_unity_ortho_width', 2, 30000);
            }}>Copy Unity: Ortho Maintain Width</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" title="Godot script to apply safe area margins using current percentages" onClick={()=>{
              const lpx = (safeLeftPct/100), rpx = (safeRightPct/100), tpx=(safeTopPct/100), bpx=(safeBottomPct/100);
              const code = `# Godot 4.x GDScript\n# Attach to a Control node to inset content by screen percentages\nextends Control\nfunc _ready():\n    var size = get_viewport().get_visible_rect().size\n    var w = size.x\n    var h = size.y\n    var left = ${lpx.toFixed(6)} * w\n    var right = ${rpx.toFixed(6)} * w\n    var top = ${tpx.toFixed(6)} * h\n    var bottom = ${bpx.toFixed(6)} * h\n    add_theme_constant_override("margin_left", int(left))\n    add_theme_constant_override("margin_right", int(right))\n    add_theme_constant_override("margin_top", int(top))\n    add_theme_constant_override("margin_bottom", int(bottom))`;
              copy(code);
              award('snippet_godot_safe_area', 2, 30000);
            }}>Copy Godot: Safe Area (Control)</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" title="Unreal DefaultGameUserSettings.ini for target resolution and letterbox" onClick={()=>{
              const code = `[\n/Script/Engine.GameUserSettings\n]\n; Target ${width}x${height} (${ratio[0]}:${ratio[1]})\nResolutionSizeX=${width}\nResolutionSizeY=${height}\nLastUserConfirmedResolutionSizeX=${width}\nLastUserConfirmedResolutionSizeY=${height}\nFullscreenMode=1\nPreferredFullscreenMode=1\n\n[/Script/Engine.RendererSettings]\nr.BlackBorders=1`;
              copy(code);
              award('snippet_unreal_gameusersettings', 2, 30000);
            }}>Copy Unreal: GameUserSettings.ini</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" title="Unreal UMG anchors for safe area" onClick={()=>{
              const l = (safeLeftPct/100).toFixed(6), r = (safeRightPct/100).toFixed(6), t=(safeTopPct/100).toFixed(6), b=(safeBottomPct/100).toFixed(6);
              const code = `// C++ example to set UMG Canvas Panel Slot anchors to safe area\nUCanvasPanelSlot* Slot = Cast<UCanvasPanelSlot>(Widget->Slot);\nif(Slot){\n  Slot->SetAnchors(FAnchors(${l}f, ${b}f, ${(1-safeRightPct/100).toFixed(6)}f, ${(1-safeTopPct/100).toFixed(6)}f));\n  Slot->SetOffsets(FMargin(0,0,0,0));\n}`;
              copy(code);
              award('snippet_unreal_umg_safe', 2, 30000);
            }}>Copy Unreal: UMG Safe Anchors</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" title="Unreal Blueprint: Execute Console Command (enable black borders)" onClick={()=>{
              const code = `// Blueprint: Use 'Execute Console Command' with input\n// r.BlackBorders 1\n// Optionally also: r.BlackBordersColor 0 0 0 1`;
              copy(code);
              award('snippet_unreal_blackborders', 1, 20000);
            }}>Copy Unreal BP: BlackBorders</button>
          </div>
        </div>
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2">
        <div className="flex items-center justify-between">
          <div className="text-gray-300 flex items-center gap-2">Preview Grid <InfoPopover label="Preview Grid">Visualize how this aspect fits across multiple target resolutions. Profiles cover PC, Mobile, Consoles; load custom grids via Export/Import.</InfoPopover></div>
          <div className="flex items-center gap-2">
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> setGridOpen(v=> !v)}>{gridOpen? 'Hide' : 'Show'}</button>
            <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" title="Reset to default grid" onClick={()=> { setGridCustom(null); setGridProfile('pc'); }}>Reset Grid</button>
          </div>
        </div>
        {gridOpen && (
          <>
          <div className="mt-2 flex gap-2 text-[10px]">
            {(['pc','mobile','console','custom'] as const).map(p=> (
              <button key={p} className={`px-2 py-1 border ${gridProfile===p? 'bg-retro-accent text-black border-retro-accent' : 'bg-black/40 text-white border-gray-700'}`} onClick={()=> setGridProfile(p)}>
                {p==='pc'? 'PC' : p==='mobile'? 'Mobile' : p==='console'? 'Consoles' : 'Custom'}
              </button>
            ))}
          </div>
          <div className="mt-2 text-[10px] text-gray-400">Profile: {gridProfile.toUpperCase()} {gridProfile==='custom' && (!gridCustom || gridCustom.length===0) ? '• No custom grid loaded yet' : ''}</div>
          <div className="mt-2 grid grid-cols-2 md:grid-cols-3 gap-3">
            {currentGrid.map((d,idx)=>{
              const s = Math.min(d.w/Math.max(1,width), d.h/Math.max(1,height));
              const fitW = Math.round(width * s), fitH = Math.round(height * s);
              const padX = Math.max(0, Math.round((d.w - fitW)/2));
              const padY = Math.max(0, Math.round((d.h - fitH)/2));
              const scalePct = (s*100).toFixed(2);
              const s2 = Math.min(d.w/Math.max(1,altWidth), d.h/Math.max(1,altHeight));
              const fitW2 = Math.round(altWidth * s2), fitH2 = Math.round(altHeight * s2);
              const padX2 = Math.max(0, Math.round((d.w - fitW2)/2));
              const padY2 = Math.max(0, Math.round((d.h - fitH2)/2));
              const scalePct2 = (s2*100).toFixed(2);
              return (
                <div key={idx} className="bg-black/40 border border-gray-700 p-2 text-[10px]">
                  <div className="text-gray-300">{d.label}</div>
                  <div className="w-full h-24 bg-black/50 border border-gray-700 flex items-center justify-center">
                    <div className="bg-retro-accent/40 border border-retro-accent" style={{ width: Math.max(2, Math.round(100 * fitW/Math.max(1,d.w))) + '%', height: Math.max(2, Math.round(100 * fitH/Math.max(1,d.h))) + '%' }} />
                  </div>
                  <div className="mt-1">Contain: {fitW}×{fitH} • Scale {scalePct}%</div>
                  <div className="text-gray-400">Letterbox: {padX}×{padY}</div>
                  {compareOpen && (
                    <div className="mt-1 border-t border-gray-700 pt-1">
                      <div>Alt Contain: {fitW2}×{fitH2} • Scale {scalePct2}%</div>
                      <div className="text-gray-400">Alt Letterbox: {padX2}×{padY2}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          </>
        )}
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2">
        <div className="flex items-center justify-between">
          <div className="text-gray-300 flex items-center gap-2">Export / Import <InfoPopover label="Export / Import">Save or share your setup as JSON. Apply or upload JSON to restore state, including custom grids.</InfoPopover></div>
          <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=>{
            const cfg = {
              w: width, h: height, aw: altWidth, ah: altHeight,
              cw: containerW, ch: containerH, lock, drv: (driver==='width'?'w':'h'), dpi,
              safe: { t: safeTopPct, r: safeRightPct, b: safeBottomPct, l: safeLeftPct },
              gridProfile,
              grid: currentGrid
            };
            setConfigText(JSON.stringify(cfg, null, 2));
            setConfigOpen(true);
          }}>{configOpen? 'Hide' : 'Show'}</button>
        </div>
        {configOpen && (
          <div className="mt-2">
            <div className="text-[10px] text-gray-400">Copy, save, or paste to restore. Includes preview grid.</div>
            <textarea className="w-full h-40 bg-black/40 border border-gray-700 p-2 text-[10px] font-mono" value={configText} onChange={(e)=> setConfigText(e.target.value)} />
            {configError && <div className="text-[10px] text-red-400 mt-1">{configError}</div>}
            <div className="mt-2 flex gap-2">
              <button className="px-2 py-1 bg-retro-accent text-black font-pixel text-[10px]" onClick={()=> { copy(configText || ''); award('export_copy_json', 2, 30000); }}>Copy JSON</button>
              <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=>{
                try{
                  const blob = new Blob([configText || ''], { type:'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a'); a.href = url; a.download = 'aspect-ratio-config.json'; a.click();
                  setTimeout(()=> URL.revokeObjectURL(url), 1000);
                }catch{}
                award('export_download_json', 2, 30000);
              }}>Download JSON</button>
              <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=>{
                try{
                  setConfigError(null);
                  const o = JSON.parse(configText || '{}');
                  if(!o || typeof o!== 'object') throw new Error('Config must be a JSON object');
                  if('grid' in o){
                    if(!Array.isArray((o as any).grid)) throw new Error('grid must be an array when provided');
                    const ok = (o as any).grid.every((x:any)=> x && typeof x.label==='string' && isFinite(x.w) && isFinite(x.h));
                    if(!ok) throw new Error('grid entries must have label (string), w (number), h (number)');
                  }
                  // Apply using existing guards
                  if(isFinite((o as any).w)) setWidth(Number((o as any).w)); if(isFinite((o as any).h)) setHeight(Number((o as any).h));
                  if(isFinite((o as any).aw)) setAltWidth(Number((o as any).aw)); if(isFinite((o as any).ah)) setAltHeight(Number((o as any).ah));
                  if(isFinite((o as any).cw)) setContainerW(Number((o as any).cw)); if(isFinite((o as any).ch)) setContainerH(Number((o as any).ch));
                  if(typeof (o as any).lock==='boolean') setLock(!!(o as any).lock);
                  if((o as any).drv==='w' || (o as any).drv==='h') setDriver((o as any).drv==='w'? 'width':'height');
                  if(isFinite((o as any).dpi)) setDpi(Number((o as any).dpi));
                  if((o as any).safe){ const s=(o as any).safe; if(isFinite(s.t)) setSafeTopPct(Number(s.t)); if(isFinite(s.r)) setSafeRightPct(Number(s.r)); if(isFinite(s.b)) setSafeBottomPct(Number(s.b)); if(isFinite(s.l)) setSafeLeftPct(Number(s.l)); }
                  if(typeof (o as any).gridProfile==='string' && (['pc','mobile','console','custom'] as any).includes((o as any).gridProfile)) setGridProfile((o as any).gridProfile);
                  if(Array.isArray((o as any).grid)){
                    const g = (o as any).grid.map((x:any)=> ({ label:String(x.label), w:Number(x.w), h:Number(x.h) }));
                    setGridCustom(g.length>0? g : null);
                  }
                }catch(err:any){ setConfigError(err?.message || 'Invalid JSON'); }
              }}>Apply JSON</button>
              <label className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px] cursor-pointer">
                Upload JSON
                <input type="file" accept="application/json" className="hidden" onChange={async (e)=>{
                  const f = e.target.files?.[0]; if(!f) return; try{ const txt = await f.text(); setConfigText(txt); setConfigError(null); JSON.parse(txt); }catch{ setConfigError('Invalid JSON file'); }
                }} />
              </label>
            </div>
          </div>
        )}
      </div>
      <div className="bg-retro-panel border border-gray-700 p-2">
        <div className="flex items-center justify-between">
          <div className="text-gray-300 flex items-center gap-2">Batch Table <InfoPopover label="Batch Table">Paste many resolutions (one per line) to get simplified ratios, decimal values, and closest standard aspects.</InfoPopover></div>
          <button className="px-2 py-1 bg-black/40 border border-gray-700 text-white text-[10px]" onClick={()=> setBatchOpen(v=> !v)}>{batchOpen? 'Hide' : 'Show'}</button>
        </div>
        {batchOpen && (
          <div className="mt-2">
            <div className="text-[10px] text-gray-400">Paste sizes like &quot;1920x1080&quot;, &quot;1080 1920&quot; or &quot;800,600&quot; (one per line)</div>
            <textarea value={batchText} onChange={(e)=> setBatchText(e.target.value)} className="w-full h-28 bg-black/40 border border-gray-700 p-2 text-[10px] font-mono" placeholder={`1920x1080\n1080x1920\n800 600`}></textarea>
            <div className="mt-2 overflow-auto max-h-48">
              <table className="text-[10px] w-full min-w-[440px]">
                <thead><tr className="text-gray-400"><th className="text-left">Input</th><th className="text-right">Simplified</th><th className="text-right">Decimal</th><th className="text-right">Closest</th></tr></thead>
                <tbody>
                  {batchText.split(/\n+/).map((line,idx)=>{
                    const m = line.trim().match(/^(\d+(?:\.\d+)?)\s*[x,\s]\s*(\d+(?:\.\d+)?)/i);
                    if(!m) return null; const w = parseFloat(m[1]), h = parseFloat(m[2]);
                    const [sw,sh]=simplify(w,h); const dec = h>0? (w/h):0; const c = standards.map(s=> ({...s, err: Math.abs((s.w/s.h)-dec)/(dec||1)})).sort((a,b)=> a.err-b.err)[0];
                    return <tr key={idx} className="odd:bg-gray-800 even:bg-gray-900"><td>{line.trim()}</td><td className="text-right">{sw}:{sh}</td><td className="text-right">{dec? dec.toFixed(6): '—'}</td><td className="text-right">{c? `${c.label} (${(c.err*100).toFixed(2)}%)` : '—'}</td></tr>
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
