"use client";
import { useState, useEffect, useRef, useCallback } from 'react';
import ImageDropZone from '@/components/ImageDropZone';
import InfoPopover from '@/components/InfoPopover';
import Button from '@/components/ui/Button';
import Toggle from '@/components/ui/Toggle';
import Panel from '@/components/ui/Panel';
import useXpAwarder from '@/hooks/useXpAwarder';
import { computeTrimBox as computeTrimBoxLib, packMaxRects, nextPow2, Rect } from '@/lib/spritesheet';
import SlicingPanel from './components/SlicingPanel';
import NamingPresetsPanel from './components/NamingPresetsPanel';
import PreviewHeader from './components/PreviewHeader';
import AtlasRepackPanel from './components/AtlasRepackPanel';
import ExportsPanel from './components/ExportsPanel';
import PreviewLegend from './components/PreviewLegend';

export default function Client() {
  const [frames, setFrames] = useState<string[]>([]);
  const [meta, setMeta] = useState<{ index:number; x:number; y:number; w:number; h:number; }[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [frameW, setFrameW] = useState(32);
  const [frameH, setFrameH] = useState(32);
  const [overrideCols, setOverrideCols] = useState<number|''>('');
  const [overrideRows, setOverrideRows] = useState<number|''>('');
  const [trim, setTrim] = useState(true);
  const [alphaThreshold, setAlphaThreshold] = useState(4);
  const [sheetPreview, setSheetPreview] = useState<string>('');
  const [sheetW, setSheetW] = useState(0);
  const [sheetH, setSheetH] = useState(0);
  const [dispW, setDispW] = useState(0);
  const [dispH, setDispH] = useState(0);
  const [warnRemX, setWarnRemX] = useState(0);
  const [warnRemY, setWarnRemY] = useState(0);
  const [hoverIdx, setHoverIdx] = useState<number|null>(null);
  const [hoverPos, setHoverPos] = useState<{x:number;y:number}|null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number|null>(null);
  const [overlayVisible, setOverlayVisible] = useState(true);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedSet, setSelectedSet] = useState<Set<number>>(new Set());
  const [skippedBlanks, setSkippedBlanks] = useState(0);
  const [filenamePattern, setFilenamePattern] = useState('frame_{i}.png');
  const [startIndex, setStartIndex] = useState(0);
  const [lastClickedIdx, setLastClickedIdx] = useState<number|null>(null);
  const [fastBlankCheck, setFastBlankCheck] = useState(false);
  const [pickOriginMode, setPickOriginMode] = useState(false);
  const checkerBg: React.CSSProperties = {
    backgroundColor: '#111827',
    backgroundImage:
      'linear-gradient(45deg, rgba(255,255,255,0.08) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.08) 75%, rgba(255,255,255,0.08)), ' +
      'linear-gradient(45deg, rgba(255,255,255,0.08) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.08) 75%, rgba(255,255,255,0.08))',
    backgroundSize: '6px 6px',
    backgroundPosition: '0 0, 3px 3px',
  };
  const [originOffsetX, setOriginOffsetX] = useState(0);
  const [originOffsetY, setOriginOffsetY] = useState(0);
  const svgRef = useRef<SVGSVGElement|null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{x:number;y:number}|null>(null);
  const [dragEnd, setDragEnd] = useState<{x:number;y:number}|null>(null);
  const [dragSubtract, setDragSubtract] = useState(false);
  const [lastOrigin, setLastOrigin] = useState<{x:number;y:number}>({ x:0, y:0 });
  const [lastOriginBase, setLastOriginBase] = useState<{x:number;y:number}>({ x:0, y:0 });
  const [presets, setPresets] = useState<{ name:string; cfg:any }[]>([]);
  const [presetName, setPresetName] = useState('');
  const [showHelp, setShowHelp] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(true);
  const [showTour, setShowTour] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [toast, setToast] = useState<string|null>(null);
  const [thumbSize, setThumbSize] = useState(32);
  const [calcCols, setCalcCols] = useState(0);
  const [calcRows, setCalcRows] = useState(0);
  const [atlasPadding, setAtlasPadding] = useState(2);
  const [atlasMaxSize, setAtlasMaxSize] = useState(2048);
  const [atlasPow2, setAtlasPow2] = useState(true);
  const award = useXpAwarder('sprite-sheet-cutter');

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(()=> setToast(null), 1500);
  }

  // Persist zoom and thumb size
  useEffect(()=>{
    try {
      const z = localStorage.getItem('ssc_zoom');
      const ts = localStorage.getItem('ssc_thumb');
      if(z!=null){ const v = parseFloat(z); if(!Number.isNaN(v) && v>0) setPreviewZoom(v); }
      if(ts!=null){ const v = parseInt(ts); if(!Number.isNaN(v) && v>=12) setThumbSize(v); }
    } catch {}
  },[]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_zoom', String(previewZoom)); }catch{} },[previewZoom]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_thumb', String(thumbSize)); }catch{} },[thumbSize]);

  // Persist overlay/selection/origin settings
  useEffect(()=>{
    try {
      const ov = localStorage.getItem('ssc_overlay');
      const sm = localStorage.getItem('ssc_selection_mode');
      const ox = localStorage.getItem('ssc_origin_x');
      const oy = localStorage.getItem('ssc_origin_y');
      const fw = localStorage.getItem('ssc_frame_w');
      const fh = localStorage.getItem('ssc_frame_h');
      const tr = localStorage.getItem('ssc_trim');
      const at = localStorage.getItem('ssc_alpha');
      const oc = localStorage.getItem('ssc_cols');
      const or = localStorage.getItem('ssc_rows');
      const np = localStorage.getItem('ssc_name_pattern');
      const si = localStorage.getItem('ssc_start_index');
  const fb = localStorage.getItem('ssc_fast_blank');
  const pr = localStorage.getItem('ssc_presets');
  const sh = localStorage.getItem('ssc_show_help');
  const ss = localStorage.getItem('ssc_show_shortcuts');
  const td = localStorage.getItem('ssc_tour_done');
  const ap = localStorage.getItem('ssc_atlas_pad');
  const am = localStorage.getItem('ssc_atlas_max');
  const az = localStorage.getItem('ssc_atlas_pow2');
      if(ov!=null) setOverlayVisible(ov==='1');
      if(sm!=null) setSelectionMode(sm==='1');
      if(ox!=null) setOriginOffsetX(parseInt(ox)||0);
      if(oy!=null) setOriginOffsetY(parseInt(oy)||0);
      if(fw!=null) setFrameW(parseInt(fw)||32);
      if(fh!=null) setFrameH(parseInt(fh)||32);
      if(tr!=null) setTrim(tr==='1');
      if(at!=null) setAlphaThreshold(parseInt(at)||4);
      if(oc!=null) setOverrideCols(oc===''? '': (parseInt(oc)||1));
      if(or!=null) setOverrideRows(or===''? '': (parseInt(or)||1));
      if(np!=null) setFilenamePattern(np);
      if(si!=null) setStartIndex(parseInt(si)||0);
  if(fb!=null) setFastBlankCheck(fb==='1');
  if(pr){ try{ setPresets(JSON.parse(pr)); } catch{} }
  if(sh!=null) setShowHelp(sh==='1');
  if(ss!=null) setShowShortcuts(ss==='1');
  if(!td) setShowTour(true);
  if(ap!=null) setAtlasPadding(parseInt(ap)||0);
  if(am!=null) setAtlasMaxSize(parseInt(am)||2048);
  if(az!=null) setAtlasPow2(az==='1');
    } catch {}
  },[]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_overlay', overlayVisible? '1':'0'); }catch{} },[overlayVisible]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_selection_mode', selectionMode? '1':'0'); }catch{} },[selectionMode]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_origin_x', String(originOffsetX)); }catch{} },[originOffsetX]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_origin_y', String(originOffsetY)); }catch{} },[originOffsetY]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_fast_blank', fastBlankCheck? '1':'0'); }catch{} },[fastBlankCheck]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_frame_w', String(frameW)); }catch{} },[frameW]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_frame_h', String(frameH)); }catch{} },[frameH]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_trim', trim? '1':'0'); }catch{} },[trim]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_alpha', String(alphaThreshold)); }catch{} },[alphaThreshold]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_cols', overrideCols===''? '': String(overrideCols)); }catch{} },[overrideCols]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_rows', overrideRows===''? '': String(overrideRows)); }catch{} },[overrideRows]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_name_pattern', filenamePattern); }catch{} },[filenamePattern]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_start_index', String(startIndex)); }catch{} },[startIndex]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_show_help', showHelp? '1':'0'); }catch{} },[showHelp]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_show_shortcuts', showShortcuts? '1':'0'); }catch{} },[showShortcuts]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_atlas_pad', String(atlasPadding)); }catch{} },[atlasPadding]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_atlas_max', String(atlasMaxSize)); }catch{} },[atlasMaxSize]);
  useEffect(()=>{ try{ localStorage.setItem('ssc_atlas_pow2', atlasPow2? '1':'0'); }catch{} },[atlasPow2]);

  function resetDefaults(){
    setFrameW(32); setFrameH(32);
    setOriginOffsetX(0); setOriginOffsetY(0);
    setOverrideCols(''); setOverrideRows('');
    setTrim(true); setAlphaThreshold(4);
    setOverlayVisible(true); setSelectionMode(false);
    setFastBlankCheck(false); setPickOriginMode(false);
    setFilenamePattern('frame_{i}.png'); setStartIndex(0);
    setPresetName(''); setSelectedSet(new Set()); setSelectedIdx(null);
  }

  // Auto re-cut effect declared after processImage

  // Keyboard navigation in modal
  useEffect(()=>{
    if(selectedIdx===null) return;
    function onKey(e:KeyboardEvent){
      if(selectedIdx===null) return;
      if(e.key==='Escape'){ setSelectedIdx(null); return; }
      if(e.key==='ArrowLeft'){
        e.preventDefault(); const n=frames.length; if(n){ setSelectedIdx((selectedIdx-1+n)%n); }
      } else if(e.key==='ArrowRight'){
        e.preventDefault(); const n=frames.length; if(n){ setSelectedIdx((selectedIdx+1)%n); }
      }
    }
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  },[selectedIdx, frames.length]);

  // Keyboard shortcuts for selection mode
  useEffect(()=>{
    if(!selectionMode || selectedIdx!==null) return; // avoid when modal open
    function onKey(e:KeyboardEvent){
      const tag = (e.target as HTMLElement | null)?.tagName;
      if(tag && ['INPUT','TEXTAREA','SELECT'].includes(tag)) return;
      if(e.key.toLowerCase()==='a' && (e.metaKey || e.ctrlKey)){
        e.preventDefault(); setSelectedSet(new Set(frames.map((_,i)=> i))); showToast(`Selected ${frames.length} frames`);
      } else if(e.key==='Escape'){
        if(selectedSet.size>0){ setSelectedSet(new Set()); showToast('Cleared selection'); }
      }
    }
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  },[selectionMode, selectedIdx, frames, selectedSet.size]);

  // Global preview shortcuts: zoom +/- , thumbs 1-9, copy hover info with 'c'
  useEffect(()=>{
    if(selectedIdx!==null) return; // ignore when modal open
    function onKey(e:KeyboardEvent){
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if(tag && ['INPUT','TEXTAREA','SELECT'].includes(tag)) return;
      if(e.key==='+' || (e.key==='=' && e.shiftKey)){
        e.preventDefault(); setPreviewZoom(z=> Math.min(2, Math.round((z+0.1)*100)/100));
      } else if(e.key==='-'){
        e.preventDefault(); setPreviewZoom(z=> Math.max(0.5, Math.round((z-0.1)*100)/100));
      } else if(/^[1-9]$/.test(e.key)){
        const map = { '1':12, '2':16, '3':20, '4':24, '5':28, '6':32, '7':40, '8':48, '9':64 } as Record<string, number>;
        setThumbSize(map[e.key]);
        showToast(`Thumbs: ${map[e.key]}px`);
      } else if(e.key.toLowerCase()==='c'){
        if(hoverIdx!==null){
          const m=meta[hoverIdx];
          navigator.clipboard?.writeText(`#${hoverIdx} @ ${m.x},${m.y} ${m.w}x${m.h}`);
          showToast('Frame info copied');
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  },[selectedIdx, hoverIdx, meta]);

  // Atlas repacking helpers and action
  async function repackAtlas(){
    if(!frames.length) return;
    const sel = selectedSet.size? Array.from(selectedSet).sort((a,b)=> a-b) : frames.map((_,i)=> i);
    const pad = Math.max(0, atlasPadding|0);
    const rects: Rect[] = sel.map(i=> ({ id:i, w: meta[i].w + pad*2, h: meta[i].h + pad*2 }));
    const totalArea = rects.reduce((s,r)=> s + r.w*r.h, 0);
    const maxSide = Math.min(atlasMaxSize, 8192);
    let side = Math.ceil(Math.sqrt(totalArea));
    if(atlasPow2){ side = nextPow2(side); }
    side = Math.min(Math.max(side, Math.max(...rects.map(r=> Math.max(r.w, r.h)))), maxSide);
    let W = side, H = side;
    let placements: ReturnType<typeof packMaxRects> | null = null;
    function tryPack(w:number,h:number){ return packMaxRects(rects, w, h); }
    while(true){
      placements = tryPack(W,H);
      if(placements){ break; }
      if(W<=H){ W = atlasPow2? Math.min(maxSide, nextPow2(W+1)) : Math.min(maxSide, W + 64); }
      else { H = atlasPow2? Math.min(maxSide, nextPow2(H+1)) : Math.min(maxSide, H + 64); }
      if(W===maxSide && H===maxSide){ showToast('Repack failed: increase max size'); return; }
    }
    const usedW = Math.max(...placements.map(p=> p.x + p.w));
    const usedH = Math.max(...placements.map(p=> p.y + p.h));
    const outW = atlasPow2? nextPow2(usedW) : usedW;
    const outH = atlasPow2? nextPow2(usedH) : usedH;
    const canvas = document.createElement('canvas'); canvas.width = outW; canvas.height = outH; const ctx = canvas.getContext('2d'); if(!ctx) return;
    ctx.clearRect(0,0,outW,outH);
    for(const p of placements){
      const i = p.id; const img = new Image(); img.src = frames[i];
      await new Promise<void>((resolve)=> { img.onload = ()=> resolve(); img.onerror = ()=> resolve(); });
      ctx.drawImage(img, p.x + pad, p.y + pad);
    }
    const framesObj: Record<string, any> = {};
    for(const p of placements){
      const i=p.id; const m=meta[i];
      const name = formatName(i, m).replace(/\.png$/i, '.png');
      framesObj[name] = {
        frame: { x: p.x + pad, y: p.y + pad, w: m.w, h: m.h },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: m.w, h: m.h },
        sourceSize: { w: m.w, h: m.h }
      };
    }
    const pngBlob: Blob = await new Promise(resolve=> canvas.toBlob(b=> resolve(b!), 'image/png'));
    const pngURL = URL.createObjectURL(pngBlob);
    const pngName = 'atlas.png';
    const a1 = document.createElement('a'); a1.href=pngURL; a1.download=pngName; document.body.appendChild(a1); a1.click(); a1.remove(); URL.revokeObjectURL(pngURL);
    const jsonObj = { frames: framesObj, meta: { app:'indie-game-dev-tools-hub', version:'1.0', image: pngName, size:{ w: outW, h: outH }, scale: '1' } };
    const jsonBlob = new Blob([JSON.stringify(jsonObj, null, 2)], { type:'application/json' });
    const jsonURL = URL.createObjectURL(jsonBlob);
    const a2 = document.createElement('a'); a2.href=jsonURL; a2.download='atlas.json'; document.body.appendChild(a2); a2.click(); a2.remove(); URL.revokeObjectURL(jsonURL);
    showToast('Repacked atlas downloaded');
    award('repack-atlas', 8, 20000);
  }

  async function repackAtlasZip(){
    if(!frames.length) return;
    const sel = selectedSet.size? Array.from(selectedSet).sort((a,b)=> a-b) : frames.map((_,i)=> i);
    const pad = Math.max(0, atlasPadding|0);
    const rects: Rect[] = sel.map(i=> ({ id:i, w: meta[i].w + pad*2, h: meta[i].h + pad*2 }));
    const totalArea = rects.reduce((s,r)=> s + r.w*r.h, 0);
    const maxSide = Math.min(atlasMaxSize, 8192);
    let side = Math.ceil(Math.sqrt(totalArea));
    if(atlasPow2){ side = nextPow2(side); }
    side = Math.min(Math.max(side, Math.max(...rects.map(r=> Math.max(r.w, r.h)))), maxSide);
    let W = side, H = side; let placements: ReturnType<typeof packMaxRects> | null = null;
    while(true){
      placements = packMaxRects(rects, W, H);
      if(placements){ break; }
      if(W<=H){ W = atlasPow2? Math.min(maxSide, nextPow2(W+1)) : Math.min(maxSide, W + 64); }
      else { H = atlasPow2? Math.min(maxSide, nextPow2(H+1)) : Math.min(maxSide, H + 64); }
      if(W===maxSide && H===maxSide){ showToast('Repack failed: increase max size'); return; }
    }
    const usedW = Math.max(...placements.map(p=> p.x + p.w));
    const usedH = Math.max(...placements.map(p=> p.y + p.h));
    const outW = atlasPow2? nextPow2(usedW) : usedW;
    const outH = atlasPow2? nextPow2(usedH) : usedH;
    const canvas = document.createElement('canvas'); canvas.width = outW; canvas.height = outH; const ctx = canvas.getContext('2d'); if(!ctx) return;
    ctx.clearRect(0,0,outW,outH);
    for(const p of placements){ const i = p.id; const img = new Image(); img.src = frames[i]; await new Promise<void>((resolve)=> { img.onload = ()=> resolve(); img.onerror = ()=> resolve(); }); ctx.drawImage(img, p.x + pad, p.y + pad); }
    const pngBlob: Blob = await new Promise(resolve=> canvas.toBlob(b=> resolve(b || new Blob()), 'image/png')) as Blob;
    const framesObj: Record<string, any> = {};
    for(const p of placements){ const i=p.id; const m=meta[i]; const name = formatName(i, m).replace(/\.png$/i, '.png'); framesObj[name] = { frame: { x: p.x + pad, y: p.y + pad, w: m.w, h: m.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: m.w, h: m.h }, sourceSize: { w: m.w, h: m.h } }; }
    const jsonObj = { frames: framesObj, meta: { app:'indie-game-dev-tools-hub', version:'1.0', image: 'atlas.png', size:{ w: outW, h: outH }, scale: '1' } };
    const jsonText = JSON.stringify(jsonObj, null, 2);
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    zip.file('atlas.png', pngBlob);
    zip.file('atlas.json', jsonText);
    const blob = await zip.generateAsync({ type:'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'atlas.zip'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    showToast('Repacked atlas ZIP downloaded');
    award('repack-zip', 10, 20000);
  }

  const computeTrimBox = useCallback((img: HTMLImageElement)=>{
    if(!trim) return { x:0, y:0, w: img.width, h: img.height };
    return computeTrimBoxLib(img, alphaThreshold);
  }, [trim, alphaThreshold]);

  const processImage = useCallback((img: HTMLImageElement) => {
    if(frameW <= 0 || frameH <= 0){ return; }
    setProcessing(true); setProgress(0); setFrames([]); setMeta([]); setSelectedSet(new Set()); setSelectedIdx(null); setSkippedBlanks(0);
    const baseW = img.width; const baseH = img.height;
    const gridAligned = (baseW % frameW === 0) && (baseH % frameH === 0);
    const useTrim = trim && !gridAligned;
    let trimBox = useTrim ? computeTrimBox(img) : { x:0, y:0, w: baseW, h: baseH };
    // Snap trimming to the frame grid to avoid partial frames
    if(useTrim){
      const snapX = Math.max(0, Math.floor(trimBox.x / frameW) * frameW);
      const snapY = Math.max(0, Math.floor(trimBox.y / frameH) * frameH);
      const right = trimBox.x + trimBox.w;
      const bottom = trimBox.y + trimBox.h;
      const snapRight = Math.min(baseW, Math.floor((right - snapX) / frameW) * frameW + snapX);
      const snapBottom = Math.min(baseH, Math.floor((bottom - snapY) / frameH) * frameH + snapY);
      trimBox = { x: snapX, y: snapY, w: Math.max(frameW, snapRight - snapX), h: Math.max(frameH, snapBottom - snapY) };
    }
  const originBaseX = trimBox.x; const originBaseY = trimBox.y;
  const sheetWRegion = trimBox.w; const sheetHRegion = trimBox.h;
  // Apply grid origin offsets, normalized to [0, frame)
  const normOffX = ((originOffsetX % frameW) + frameW) % frameW;
  const normOffY = ((originOffsetY % frameH) + frameH) % frameH;
  const originX = originBaseX + normOffX;
  const originY = originBaseY + normOffY;
  setLastOrigin({ x: originX, y: originY });
  const availW = Math.max(0, sheetWRegion - (originX - originBaseX));
  const availH = Math.max(0, sheetHRegion - (originY - originBaseY));
  const cols = overrideCols!=='' ? Number(overrideCols) : Math.floor(availW / frameW);
  const rows = overrideRows!=='' ? Number(overrideRows) : Math.floor(availH / frameH);
  setCalcCols(cols); setCalcRows(rows);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = frameW;
    canvas.height = frameH;
    const out: string[] = [];
    const metaOut: { index:number; x:number; y:number; w:number; h:number; }[] = [];
    const tiles: Array<{sx:number; sy:number}> = [];
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) tiles.push({ sx: originX + x*frameW, sy: originY + y*frameH });
    const total = tiles.length;
    let skipped = 0;
    const BATCH = 64;
    const runBatch = (start:number)=>{
      const end = Math.min(total, start + BATCH);
      for(let idx=start; idx<end; idx++){
        const { sx, sy } = tiles[idx];
        if(sx + frameW > originX + sheetWRegion || sy + frameH > originY + sheetHRegion) continue;
        ctx.clearRect(0, 0, frameW, frameH);
        ctx.drawImage(img, sx, sy, frameW, frameH, 0, 0, frameW, frameH);
        const data = ctx.getImageData(0,0,frameW,frameH).data;
        let hasPixel=false;
        if(fastBlankCheck){
          for(let yy=0; yy<frameH && !hasPixel; yy+=2){
            for(let xx=0; xx<frameW; xx+=2){
              const a = data[(yy*frameW + xx)*4 + 3];
              if(a >= alphaThreshold){ hasPixel=true; break; }
            }
          }
        } else {
          for(let i=3;i<data.length;i+=4){ if(data[i] >= alphaThreshold){ hasPixel=true; break; } }
        }
        if(!hasPixel){ skipped++; continue; }
        out.push(canvas.toDataURL());
        metaOut.push({ index: out.length-1, x: sx, y: sy, w: frameW, h: frameH });
      }
      setProgress(Math.round(end/Math.max(1,total)*100));
      if(end < total){ setTimeout(()=> runBatch(end), 0); }
      else {
        setProgress(100); setFrames(out); setMeta(metaOut); setSkippedBlanks(skipped);
        const usedW = cols * frameW + (originX - originBaseX); const usedH = rows * frameH + (originY - originBaseY);
        const remX = Math.max(0, sheetWRegion - usedW);
        const remY = Math.max(0, sheetHRegion - usedH);
        setWarnRemX(remX); setWarnRemY(remY);
  award('slice', 4, 15000);
        setTimeout(()=> setProcessing(false), 300);
      }
    };
    runBatch(0);
  }, [frameW, frameH, trim, alphaThreshold, originOffsetX, originOffsetY, overrideCols, overrideRows, fastBlankCheck, computeTrimBox, award]);

  // Auto re-cut (debounced) when key params change and image is loaded
  useEffect(()=>{
    if(!sheetPreview) return;
    const t = setTimeout(()=>{
      const imgEl = document.querySelector<HTMLImageElement>('#__last_uploaded_sprite');
      if(imgEl) processImage(imgEl);
    }, 200);
    return ()=> clearTimeout(t);
  }, [processImage, sheetPreview]);

  function formatName(i:number, m:{x:number;y:number;w:number;h:number}){
    const relX = Math.max(0, m.x - lastOrigin.x);
    const relY = Math.max(0, m.y - lastOrigin.y);
    const col = Math.floor(relX / frameW);
    const row = Math.floor(relY / frameH);
    const safe = (s:string)=> s.replace(/[^a-zA-Z0-9._-]+/g,'_');
  const rep = (s:string, k:string, v:string)=> s.replace(new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), v);
  let name = filenamePattern;
  name = rep(name, '{i}', String(startIndex + i));
  name = rep(name, '{row}', String(row));
  name = rep(name, '{col}', String(col));
  name = rep(name, '{x}', String(m.x));
  name = rep(name, '{y}', String(m.y));
  name = rep(name, '{w}', String(m.w));
  name = rep(name, '{h}', String(m.h));
    if(!/\.[a-zA-Z0-9]+$/.test(name)) name += '.png';
    return safe(name);
  }

  async function downloadZip(){
    if(!frames.length) return;
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    frames.forEach((data,i)=>{
      const base = data.split(',')[1];
      const name = formatName(i, meta[i]);
      zip.file(name, base!, { base64: true });
    });
    zip.file('metadata.json', JSON.stringify({ frames: meta }, null, 2));
    const blob = await zip.generateAsync({ type:'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'spritesheet_frames.zip'; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    award('download-zip', 8, 20000);
    showToast(`Downloading ${frames.length} frames…`);
  }

  async function downloadSelectedZip(){
    if(!frames.length || selectedSet.size===0) return;
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    const sel = Array.from(selectedSet).sort((a,b)=> a-b);
    sel.forEach((i)=>{
      const data = frames[i];
      const base = data.split(',')[1];
      const name = formatName(i, meta[i]);
      zip.file(name, base!, { base64: true });
    });
    zip.file('metadata.json', JSON.stringify({ frames: sel.map(i=> meta[i]) }, null, 2));
    const blob = await zip.generateAsync({ type:'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `frames_selected_${sel.length}.zip`; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    award('download-selected', 6, 20000);
    showToast(`Downloading ${sel.length} selected frames…`);
  }

  function downloadMetadata(){
    if(!meta.length) return;
    const blob = new Blob([JSON.stringify({ frames: meta }, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'metadata.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    award('download-metadata', 3, 15000);
    showToast('Metadata JSON downloaded');
  }

  function copyMetadata(){
    if(!meta.length) return;
    const txt = JSON.stringify({ frames: meta }, null, 2);
    navigator.clipboard?.writeText(txt);
  showToast('Metadata copied');
  }

  function downloadTexturePackerJSON(){
    if(!meta.length) return;
    const framesObj: Record<string, any> = {};
    meta.forEach((m, i)=>{
      const name = formatName(i, m).replace(/\.png$/i, '.png');
      framesObj[name] = {
        frame: { x: m.x, y: m.y, w: m.w, h: m.h },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: m.w, h: m.h },
        sourceSize: { w: m.w, h: m.h }
      };
    });
    const obj = { frames: framesObj, meta: { app: 'indie-game-dev-tools-hub', version: '1.0' } };
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='texturepacker.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  showToast('TexturePacker JSON downloaded');
  }

  function copyAllFilenames(){
    if(!frames.length) return;
    const names = frames.map((_, i)=> formatName(i, meta[i]));
    navigator.clipboard?.writeText(names.join('\n'));
    showToast(`Copied ${names.length} filenames`);
  }

  function copySelectedFilenames(){
    if(!frames.length || selectedSet.size===0) return;
    const sel = Array.from(selectedSet).sort((a,b)=> a-b);
    const names = sel.map(i=> formatName(i, meta[i]));
    navigator.clipboard?.writeText(names.join('\n'));
    showToast(`Copied ${names.length} selected filenames`);
  }

  return (
    <div className="flex flex-col gap-4 hud-panel p-4">
  <h1 className="retro-heading text-retro-accent text-sm text-glow">Sprite Sheet Cutter</h1>
      <div className="flex items-center gap-2 text-[10px]">
        <button className={`px-2 py-1 border border-gray-600 ${showHelp? 'bg-retro-accent text-black':'bg-black/40 text-white'}`} onClick={()=> setShowHelp(v=> !v)} aria-expanded={showHelp} aria-controls="ssc-help">{showHelp? 'Hide Help':'Show Help'}</button>
        <button className="px-2 py-1 bg-black/40 border border-gray-600 text-white" onClick={resetDefaults} title="Reset all controls to defaults">Reset Defaults</button>
        <button className={`px-2 py-1 border border-gray-600 ${showShortcuts? 'bg-retro-accent text-black':'bg-black/40 text-white'}`} onClick={()=> setShowShortcuts(v=> !v)} aria-expanded={showShortcuts} aria-controls="ssc-shortcuts">{showShortcuts? 'Hide Shortcuts':'Show Shortcuts'}</button>
        <button className="px-2 py-1 bg-black/40 border border-gray-600 text-white" onClick={()=> { setTourStep(0); setShowTour(true); }} title="Show the quick guided tour">Show Tour</button>
      </div>
      {showHelp && (
        <div id="ssc-help" className="text-[10px] leading-5 bg-black/40 border border-gray-700 p-3">
          <div className="font-pixel text-retro-accent mb-1">How To Use</div>
          <ul className="list-disc pl-4">
            <li>Drop a sprite sheet image below, or click to pick a file.</li>
            <li>Set Frame W/H. If the sheet isn’t perfectly grid-aligned, enable Trim and tune Alpha.</li>
            <li>Align the grid with Grid Offsets or the Pick Origin button in the preview header. Hold Shift while picking origin to set a fine within-frame offset.</li>
            <li>Toggle Selection Mode in the preview header to choose frames:
              - Drag to add; hold Option/Alt (or Cmd) to subtract.
              - Shift-click selects a range; click toggles a single frame.
            </li>
            <li>Preview controls: Overlay toggles boxes. Zoom slider sits next to the preview; use +/- keys. Hover a box to see index/coords; press C or use Copy to grab the info.</li>
            <li>Exports: ZIP (all/selected), Metadata JSON, TexturePacker JSON, and Atlas Repack (PNG+JSON). Use the ZIP option for atlas to get both files together. Filename pattern supports {'{i}, {row}, {col}, {x}, {y}, {w}, {h}'}</li>
            <li>Modal: Click a frame to preview. Use ←/→ to navigate; Esc to close.</li>
            <li>Performance: Fast blank check samples pixels to skip blanks faster on large sheets.</li>
          </ul>
        </div>
      )}
      <SlicingPanel
        processing={processing}
        frameW={frameW} setFrameW={setFrameW}
        frameH={frameH} setFrameH={setFrameH}
        originOffsetX={originOffsetX} setOriginOffsetX={setOriginOffsetX}
        originOffsetY={originOffsetY} setOriginOffsetY={setOriginOffsetY}
        overrideCols={overrideCols} setOverrideCols={setOverrideCols}
        overrideRows={overrideRows} setOverrideRows={setOverrideRows}
        trim={trim} setTrim={setTrim}
        alphaThreshold={alphaThreshold} setAlphaThreshold={setAlphaThreshold}
        fastBlankCheck={fastBlankCheck} setFastBlankCheck={setFastBlankCheck}
        onRecut={()=> { const imgEl = document.querySelector<HTMLImageElement>('#__last_uploaded_sprite'); if(imgEl){ processImage(imgEl); } }}
      />
      <NamingPresetsPanel
        filenamePattern={filenamePattern} setFilenamePattern={setFilenamePattern}
        startIndex={startIndex} setStartIndex={setStartIndex}
        presetName={presetName} setPresetName={setPresetName}
        presets={presets}
        setPresets={setPresets}
        onLoadPreset={(name)=>{
          const p = presets.find(pp=> pp.name===name); if(!p) return;
          const c = p.cfg;
          setFrameW(c.frameW); setFrameH(c.frameH); setTrim(c.trim); setAlphaThreshold(c.alphaThreshold);
          setOriginOffsetX(c.originOffsetX); setOriginOffsetY(c.originOffsetY);
          setOverrideCols(c.overrideCols); setOverrideRows(c.overrideRows);
          setFilenamePattern(c.filenamePattern); setStartIndex(c.startIndex);
          setFastBlankCheck(!!c.fastBlankCheck);
        }}
        onSavePreset={()=>{
          if(!presetName.trim()) return;
          const cfg = { frameW, frameH, trim, alphaThreshold, originOffsetX, originOffsetY, overrideCols, overrideRows, filenamePattern, startIndex, fastBlankCheck };
          const list = [...presets.filter(p=> p.name!==presetName), { name: presetName, cfg }];
          setPresets(list);
          try{ localStorage.setItem('ssc_presets', JSON.stringify(list)); }catch{}
        }}
      />
      {(warnRemX>0 || warnRemY>0) && (
        <div className="text-[10px] font-pixel text-yellow-300">Grid mismatch: +{warnRemX}px horizontal, +{warnRemY}px vertical region not sliced.</div>
      )}
      {sheetPreview && !processing && frames.length===0 && (
        <div className="text-[10px] font-pixel text-red-300">No frames detected. Try adjusting frame size, offsets, disable Trim, or lower Alpha.</div>
      )}
      
      {/* Status summary */}
    {sheetPreview && (
        <div className="text-[10px] font-mono text-gray-300">
      Grid: {frameW}x{frameH} | Offset: {originOffsetX},{originOffsetY} | Calculated: {calcCols}×{calcRows} | Overlay: {overlayVisible? 'on':'off'} | Selection: {selectionMode? 'on':'off'}
        </div>
      )}
  <ImageDropZone onImage={(img, _file, dataURL)=> { setSheetPreview(dataURL); setSheetW(img.width); setSheetH(img.height); setTimeout(()=>{ const el=document.getElementById('__last_uploaded_sprite') as HTMLImageElement|null; if(el){ setDispW(el.clientWidth); setDispH(el.clientHeight); } }, 0); img.id='__last_uploaded_sprite'; processImage(img); }} />
      {sheetPreview && meta.length>0 && (
        <div className="mt-2">
          <div className="flex items-center justify-between mb-1">
            <div className="text-[10px] font-pixel opacity-70">Preview with slices</div>
            <PreviewHeader
              overlayVisible={overlayVisible} setOverlayVisible={setOverlayVisible}
              selectionMode={selectionMode} setSelectionMode={setSelectionMode}
              selectionActive={selectedSet.size>0}
              onSelectAll={()=> { setSelectedSet(new Set(frames.map((_,i)=> i))); showToast(`Selected ${frames.length} frames`); }}
              onSelectNone={()=> { setSelectedSet(new Set()); showToast('Cleared selection'); }}
              onSelectInvert={()=> setSelectedSet(prev=> { const next=new Set<number>(); for(let i=0;i<frames.length;i++) if(!prev.has(i)) next.add(i); showToast(`Selected ${next.size} frames`); return next; })}
              pickOriginMode={pickOriginMode} setPickOriginMode={setPickOriginMode}
              previewZoom={previewZoom} setPreviewZoom={setPreviewZoom}
            />
          </div>
          <PreviewLegend showShortcuts={showShortcuts} />
          <div className="relative inline-block max-w-full overflow-auto">
            <div style={{ transform: `scale(${previewZoom})`, transformOrigin:'top left', display:'inline-block', position:'relative' }}>
            <img id="__last_uploaded_sprite" src={sheetPreview} alt="sheet preview" className="max-w-full h-auto" onLoad={(e)=> { const t=e.currentTarget; setDispW(t.clientWidth); setDispH(t.clientHeight); }} style={{ imageRendering:'pixelated' }} />
            {/* SVG overlay scaled to displayed size */}
            {overlayVisible && (
              <svg ref={svgRef} className="absolute left-0 top-0" width={dispW} height={dispH} viewBox={`0 0 ${sheetW||1} ${sheetH||1}`}
                style={{ outline:'1px solid rgba(0,255,0,0.2)' }}
                onMouseDown={(e)=>{
                  const rect=(e.currentTarget as SVGSVGElement).getBoundingClientRect();
                  const scaleX = (sheetW||1) / (rect.width||1);
                  const scaleY = (sheetH||1) / (rect.height||1);
                  const x = (e.clientX - rect.left) * scaleX;
                  const y = (e.clientY - rect.top) * scaleY;
                  if(pickOriginMode){
                    // Determine base trim origin consistent with processing logic
                    let baseX = 0, baseY = 0;
                    const imgEl = document.getElementById('__last_uploaded_sprite') as HTMLImageElement | null;
                    if(imgEl){
                      const gridAligned = (imgEl.naturalWidth % frameW === 0) && (imgEl.naturalHeight % frameH === 0);
                      const tb = (trim && !gridAligned) ? computeTrimBox(imgEl) : { x:0, y:0, w: imgEl.naturalWidth, h: imgEl.naturalHeight };
                      baseX = tb.x; baseY = tb.y;
                    }
                    const relX = x - baseX;
                    const relY = y - baseY;
                    if(e.shiftKey){
                      // Fine within-frame offset
                      const offX = ((Math.round(relX) % frameW) + frameW) % frameW;
                      const offY = ((Math.round(relY) % frameH) + frameH) % frameH;
                      setOriginOffsetX(offX);
                      setOriginOffsetY(offY);
                      showToast('Fine origin offset set');
                    } else {
                      // Snap to nearest frame corner relative to trimmed origin
                      const snapX = Math.floor(relX / frameW) * frameW;
                      const snapY = Math.floor(relY / frameH) * frameH;
                      const offX = ((snapX % frameW) + frameW) % frameW;
                      const offY = ((snapY % frameH) + frameH) % frameH;
                      setOriginOffsetX(offX);
                      setOriginOffsetY(offY);
                      showToast('Grid origin set');
                    }
                    setPickOriginMode(false);
                    return;
                  }
                  if(!selectionMode) return; e.preventDefault();
                  setDragging(true); setDragStart({x,y}); setDragEnd({x,y});
                  setDragSubtract((e as any).altKey || (e as any).metaKey);
                }}
                onMouseMove={(e)=>{
                  if(!selectionMode || !dragging || !dragStart) return;
                  const rect=(e.currentTarget as SVGSVGElement).getBoundingClientRect();
                  const scaleX = (sheetW||1) / (rect.width||1);
                  const scaleY = (sheetH||1) / (rect.height||1);
                  const x = (e.clientX - rect.left) * scaleX;
                  const y = (e.clientY - rect.top) * scaleY;
                  setDragEnd({x,y});
                }}
                onMouseUp={()=>{
                  if(!selectionMode || !dragging || !dragStart || !dragEnd){ setDragging(false); return; }
                  const minX = Math.min(dragStart.x, dragEnd.x);
                  const minY = Math.min(dragStart.y, dragEnd.y);
                  const maxX = Math.max(dragStart.x, dragEnd.x);
                  const maxY = Math.max(dragStart.y, dragEnd.y);
                  const intersects = (m:{x:number;y:number;w:number;h:number})=> !(m.x>maxX || (m.x+m.w)<minX || m.y>maxY || (m.y+m.h)<minY);
                  setSelectedSet(prev=>{
                    const next=new Set(prev);
                    meta.forEach((m, i)=>{ if(intersects(m)){ if(dragSubtract){ next.delete(i); } else { next.add(i); } } });
                    return next;
                  });
                  setDragging(false); setDragStart(null); setDragEnd(null);
                }}
              >
                {meta.map((m,i)=> {
                  const isSel = selectedSet.has(i);
                  const stroke = isSel? '#a3e635' : '#22c55e';
                  const sw = Math.max(1, (sheetW && dispW)? (sheetW/dispW):1);
                  const handleClick = (e: React.MouseEvent<SVGGElement>)=>{
                    if(selectionMode){
                      if(dragging) return; // ignore clicks while dragging marquee
                      setSelectedSet(prev=> { 
                        const next = new Set(prev); 
                        if(e.shiftKey && lastClickedIdx!==null){
                          const a = Math.min(lastClickedIdx, i); const b = Math.max(lastClickedIdx, i);
                          for(let k=a;k<=b;k++) next.add(k);
                        } else {
                          if(next.has(i)) next.delete(i); else next.add(i);
                        }
                        return next; 
                      });
                      setLastClickedIdx(i);
                    } else { setSelectedIdx(i); }
                  };
                  return (
                    <g key={m.index+':'+m.x+':'+m.y}
                      onMouseEnter={()=> { setHoverIdx(i); setHoverPos({ x: (m.x/sheetW)*dispW, y: (m.y/sheetH)*dispH }); }}
                      onMouseMove={()=> { setHoverPos({ x: (m.x/sheetW)*dispW, y: (m.y/sheetH)*dispH }); }}
                      onMouseLeave={()=> { setHoverIdx(null); setHoverPos(null); }}
                      onClick={handleClick}
                      style={{ cursor:'pointer' }}>
                      <rect x={m.x} y={m.y} width={m.w} height={m.h} fill="none" stroke={stroke} strokeWidth={sw} />
                    </g>
                  );
                })}
                {selectionMode && dragging && dragStart && dragEnd && (
                  <rect
                    x={Math.min(dragStart.x, dragEnd.x)}
                    y={Math.min(dragStart.y, dragEnd.y)}
                    width={Math.abs(dragEnd.x - dragStart.x)}
                    height={Math.abs(dragEnd.y - dragStart.y)}
                    fill={dragSubtract? 'rgba(239,68,68,0.18)' : 'rgba(34,197,94,0.15)'}
                    stroke={dragSubtract? '#ef4444' : '#a3e635'}
                    strokeWidth={1}
                  />
                )}
              </svg>
            )}
            {hoverIdx!==null && hoverPos && (
              <div className="absolute z-10 px-2 py-1 bg-black/80 text-green-300 text-[9px] font-mono flex items-center gap-2"
                   style={{ left: Math.min(dispW-120, hoverPos.x+8), top: Math.min(dispH-30, hoverPos.y+8) }}>
                #{hoverIdx} @ {meta[hoverIdx].x},{meta[hoverIdx].y} {meta[hoverIdx].w}x{meta[hoverIdx].h}
                <button className="px-1 py-0.5 bg-black/40 border border-green-500 text-green-300" onClick={(e)=>{ e.stopPropagation(); const m=meta[hoverIdx!]; navigator.clipboard?.writeText(`#${hoverIdx} @ ${m.x},${m.y} ${m.w}x${m.h}`); showToast('Frame info copied'); }}>Copy</button>
              </div>
            )}
          </div>
        </div>
        </div>
      )}
      {sheetPreview && frames.length>0 && (
        <AtlasRepackPanel
          padding={atlasPadding} setPadding={setAtlasPadding}
          maxSize={atlasMaxSize} setMaxSize={setAtlasMaxSize}
          pow2={atlasPow2} setPow2={setAtlasPow2}
          onPackPngJson={repackAtlas}
          onPackZip={repackAtlasZip}
        />
      )}
      {processing && (
        <div className="w-full h-3 bg-gray-700 pixel-border overflow-hidden">
          <div className="h-full bg-retro-accent transition-all" style={{ width: progress+'%' }} />
        </div>
      )}
      {frames.length>0 && (
        <ExportsPanel
          totalFrames={frames.length}
          frameW={frameW}
          frameH={frameH}
          selectedCount={selectedSet.size}
          skippedBlanks={skippedBlanks}
          thumbSize={thumbSize}
          setThumbSize={setThumbSize}
          onDownloadZip={downloadZip}
          onDownloadSelectedZip={downloadSelectedZip}
          onDownloadMetadata={downloadMetadata}
          onDownloadTexturePackerJSON={downloadTexturePackerJSON}
          onCopyMetadata={copyMetadata}
          onCopyAllFilenames={copyAllFilenames}
          onCopySelectedFilenames={copySelectedFilenames}
        />
      )}
    <div className="grid grid-cols-8 gap-2">
        {frames.map((f, i) => (
      <div key={i} className={`${selectedSet.has(i)? 'outline outline-2 outline-retro-accent2':''} border border-gray-700 rounded-sm`} style={{ ...checkerBg, width: thumbSize, height: thumbSize }}>
            <img src={f} alt={`frame-${i}`} className="w-full h-full cursor-pointer hover:brightness-125" onClick={(e)=> {
              if(selectionMode){ 
                setSelectedSet(prev=> { 
                  const next=new Set(prev); 
                  if((e as any).shiftKey && lastClickedIdx!==null){
                    const a = Math.min(lastClickedIdx, i); const b = Math.max(lastClickedIdx, i);
                    for(let k=a;k<=b;k++) next.add(k);
                  } else {
                    if(next.has(i)) next.delete(i); else next.add(i);
                  }
                  return next; 
                }); 
                setLastClickedIdx(i);
              }
              else { setSelectedIdx(i); }
            }} style={{ imageRendering:'pixelated' }} />
          </div>
        ))}
      </div>
      {selectedIdx!==null && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center" onClick={()=> setSelectedIdx(null)}>
          <div className="bg-retro-panel border border-gray-700 p-4" onClick={(e)=> e.stopPropagation()}>
            <div className="flex items-center justify-between mb-2">
              <div className="text-[10px] font-pixel text-retro-accent">Frame #{selectedIdx}</div>
              <button className="text-[10px] font-pixel px-2 py-1 bg-retro-accent text-black" onClick={()=> setSelectedIdx(null)}>Close</button>
            </div>
            <div className="w-32 h-32 p-1 border border-gray-700" style={checkerBg}>
              <img src={frames[selectedIdx]} alt={`frame-${selectedIdx}`} className="w-full h-full" style={{ imageRendering:'pixelated' }} />
            </div>
            <div className="mt-2 flex gap-2">
              <button className="px-2 py-1 bg-retro-accent text-black text-[10px] font-pixel" onClick={()=>{
                const url = frames[selectedIdx!];
                const a=document.createElement('a'); a.href=url; a.download=`frame_${selectedIdx}.png`; document.body.appendChild(a); a.click(); a.remove();
              }}>Download PNG</button>
              <button className="px-2 py-1 bg-black/40 border border-gray-600 text-white text-[10px] font-pixel" onClick={()=>{
                const name = formatName(selectedIdx!, meta[selectedIdx!]); navigator.clipboard?.writeText(name); showToast('Filename copied');
              }}>Copy Filename</button>
              <button className="px-2 py-1 bg-black/40 border border-gray-600 text-white text-[10px] font-pixel" onClick={()=> setSelectedIdx((i)=> i===null? i : Math.max(0, (i-1+frames.length)%frames.length))}>Prev</button>
              <button className="px-2 py-1 bg-black/40 border border-gray-600 text-white text-[10px] font-pixel" onClick={()=> setSelectedIdx((i)=> i===null? i : (i+1)%frames.length)}>Next</button>
            </div>
          </div>
        </div>
      )}
      {showTour && (
        <div className="fixed inset-0 z-50 pointer-events-none">
          <div className="absolute inset-0 bg-black/60" />
          <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-retro-panel border border-gray-700 p-3 w-[320px] pointer-events-auto">
            <div className="text-[10px] font-pixel text-retro-accent mb-1">Quick Tour</div>
            <div className="text-[10px] font-mono text-gray-200">
              {tourStep===0 && (<p>1/4 — Drop an image to load your sprite sheet.</p>)}
              {tourStep===1 && (<p>2/4 — Set frame width/height. Use Trim/Alpha if not grid-aligned. Offsets adjust the grid origin.</p>)}
              {tourStep===2 && (<p>3/4 — Toggle Selection Mode. Drag to add; Option/Alt to subtract; Shift-click to range-select.</p>)}
              {tourStep===3 && (<p>4/4 — Export frames, metadata, and TexturePacker JSON. Use filename tokens.</p>)}
            </div>
            <div className="mt-2 flex justify-between">
              <button className="px-2 py-1 bg-black/40 border border-gray-600 text-[10px]" onClick={()=> { setShowTour(false); try{ localStorage.setItem('ssc_tour_done','1'); }catch{} }}>Skip</button>
              <div className="flex gap-2">
                <button className="px-2 py-1 bg-black/40 border border-gray-600 text-[10px]" onClick={()=> setTourStep(s=> Math.max(0, s-1))} disabled={tourStep===0}>Back</button>
                <button className="px-2 py-1 bg-retro-accent text-black text-[10px]" onClick={()=> { if(tourStep>=3){ setShowTour(false); try{ localStorage.setItem('ssc_tour_done','1'); }catch{} } else setTourStep(s=> s+1); }}>{tourStep>=3? 'Done':'Next'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 bg-black/80 border border-gray-700 text-[10px] font-mono text-white px-3 py-1" role="status" aria-live="polite">{toast}</div>
      )}
    </div>
  );
}
