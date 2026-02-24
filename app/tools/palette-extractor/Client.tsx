"use client";
import { useEffect, useRef, useState } from 'react';
import useCopy from '@/hooks/useCopy';
import ImageDropZone from '@/components/ImageDropZone';
import Button from '@/components/ui/Button';
import Toggle from '@/components/ui/Toggle';
import Panel from '@/components/ui/Panel';
import useXpAwarder from '@/hooks/useXpAwarder';

function getPalette(data: Uint8ClampedArray, max = 8): string[] {
  const map = new Map<string, number>();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i+1], b = data[i+2], a = data[i+3];
    if (a < 128) continue;
    const key = r+','+g+','+b;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].sort((a,b)=> b[1]-a[1]).slice(0,max).map(([k])=> '#'+k.split(',').map(x=> (+x).toString(16).padStart(2,'0')).join(''));
}

export default function Client() {
  const [colors, setColors] = useState<string[]>([]);
  const [paletteSize, setPaletteSize] = useState(8);
  const { copied: copiedOne, copy: copyOne } = useCopy(900);
  const { copied: copiedAll, copy: copyAll } = useCopy(900);
  const [algorithm, setAlgorithm] = useState<'frequency'|'median-cut'>('frequency');
  const [locked, setLocked] = useState<string[]>([]);
  const [ignoreExtremes, setIgnoreExtremes] = useState(true);
  const [img, setImg] = useState<HTMLImageElement|null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [previewScale, setPreviewScale] = useState(0.5);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const [mappingMode, setMappingMode] = useState<'rgb'|'lab'>('lab');
  const [dither, setDither] = useState(false);
  const [ditherStrength, setDitherStrength] = useState(0.4);
  const award = useXpAwarder('palette-extractor');
  function isExtreme(hex:string){
    const h = hex.replace('#','');
    const r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
    const lum = 0.2126*r + 0.7152*g + 0.0722*b; // perceived brightness
    return lum < 20 || lum > 235; // near black or near white
  }
  function applyFrequency(data: Uint8ClampedArray){
    const base = getPalette(data, paletteSize + locked.length);
    return base.filter(c=> !locked.includes(c) && (!ignoreExtremes || !isExtreme(c)));
  }
  function applyMedianCut(data: Uint8ClampedArray){
    // Simple median cut implementation (sampling for performance)
    const colors: number[][] = [];
    const step = Math.max(1, Math.floor(data.length / (4*5000))); // sample up to ~5000 pixels
    for(let i=0;i<data.length;i+=4*step){
      const a = data[i+3]; if(a<128) continue;
      colors.push([data[i], data[i+1], data[i+2]]);
    }
    type Box = { colors:number[][] };
    const boxes: Box[] = [{ colors }];
    function channelRange(cols:number[][]){
      const mins=[255,255,255], maxs=[0,0,0];
      cols.forEach(c=>{ for(let k=0;k<3;k++){ if(c[k]<mins[k]) mins[k]=c[k]; if(c[k]>maxs[k]) maxs[k]=c[k]; } });
      return { mins, maxs, ranges: [0,1,2].map(k=> maxs[k]-mins[k]) };
    }
    while(boxes.length < (paletteSize + locked.length) && boxes.some(b=> b.colors.length>1)){
      // pick box with largest range
      boxes.sort((a,b)=> {
        const ra = Math.max(...channelRange(a.colors).ranges);
        const rb = Math.max(...channelRange(b.colors).ranges);
        return rb - ra;
      });
      const box = boxes.shift(); if(!box) break;
      const { ranges, mins } = channelRange(box.colors);
      const ch = ranges.indexOf(Math.max(...ranges));
      box.colors.sort((a,b)=> a[ch]-b[ch]);
      const mid = Math.floor(box.colors.length/2);
      boxes.push({ colors: box.colors.slice(0,mid) });
      boxes.push({ colors: box.colors.slice(mid) });
    }
  const result = boxes.map(b=>{
      const len = b.colors.length||1; const sum=[0,0,0];
      b.colors.forEach(c=> { sum[0]+=c[0]; sum[1]+=c[1]; sum[2]+=c[2]; });
      return '#'+ sum.map(v=> Math.round(v/len).toString(16).padStart(2,'0')).join('');
  }).filter(c=> !locked.includes(c) && (!ignoreExtremes || !isExtreme(c)));
    return result.slice(0, paletteSize + locked.length);
  }
  function process(img: HTMLImageElement){
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0,0,canvas.width, canvas.height);
    let derived: string[] = [];
    if(algorithm==='frequency') derived = applyFrequency(data);
    else derived = applyMedianCut(data);
    // merge locked at front (maintain existing locked order)
    const merged = [...locked, ...derived.filter(c=> !locked.includes(c))];
  setColors(merged.slice(0, paletteSize));
  award('extract', 2, 15000);
  }

  function hexToRgb(hex:string){
    const h = hex.replace('#','');
    return { r: parseInt(h.slice(0,2),16), g: parseInt(h.slice(2,4),16), b: parseInt(h.slice(4,6),16) };
  }
  // sRGB -> XYZ -> Lab (D65)
  function srgbToLinear(u:number){ u/=255; return (u<=0.04045)? u/12.92 : Math.pow((u+0.055)/1.055, 2.4); }
  function xyzFn(t:number){ return t>0.008856 ? Math.cbrt(t) : (7.787*t + 16/116); }
  function rgbToLab(r:number,g:number,b:number){
    const R=srgbToLinear(r), G=srgbToLinear(g), B=srgbToLinear(b);
    // D65 matrix
    const X = R*0.4124 + G*0.3576 + B*0.1805;
    const Y = R*0.2126 + G*0.7152 + B*0.0722;
    const Z = R*0.0193 + G*0.1192 + B*0.9505;
    // Reference white D65
    const xr = X/0.95047, yr = Y/1.00000, zr = Z/1.08883;
    const fx = xyzFn(xr), fy = xyzFn(yr), fz = xyzFn(zr);
    const L = 116*fy - 16, a = 500*(fx - fy), b2 = 200*(fy - fz);
    return { L, a, b: b2 };
  }
  function nearestColorIndex(r:number,g:number,b:number, paletteLab?: {L:number,a:number,b:number}[]){
    if(colors.length===0) return -1;
    let best = 0, bestD = Infinity;
    if(mappingMode==='lab'){
      const { L, a, b:bb } = rgbToLab(r,g,b);
      for(let i=0;i<colors.length;i++){
        const p = paletteLab![i]; const dL=L-p.L, da=a-p.a, db=bb-p.b; const d = dL*dL + da*da + db*db;
        if(d<bestD){ bestD=d; best=i; }
      }
    } else {
      for(let i=0;i<colors.length;i++){
        const { r:cr, g:cg, b:cb } = hexToRgb(colors[i]);
        const dr=r-cr, dg=g-cg, db=b-cb; const d = dr*dr + dg*dg + db*db;
        if(d<bestD){ bestD=d; best=i; }
      }
    }
    return best;
  }
  function renderPreview(){
    if(!showPreview || !img || colors.length===0) return;
    const cvs = previewRef.current; if(!cvs) return;
    const scale = Math.max(0.05, Math.min(4, previewScale || 1));
    const w = img.width|0, h = img.height|0;
    cvs.width = Math.max(1, Math.floor(w));
    cvs.height = Math.max(1, Math.floor(h));
    const ctx = cvs.getContext('2d'); if(!ctx) return;
    // Draw source to an offscreen canvas to get pixels
    const off = document.createElement('canvas'); off.width=w; off.height=h; const octx = off.getContext('2d'); if(!octx) return;
    octx.drawImage(img, 0, 0);
    const imgData = octx.getImageData(0,0,w,h);
    const data = imgData.data;
    const palLab = mappingMode==='lab' ? colors.map(c=> { const {r,g,b} = hexToRgb(c); return rgbToLab(r,g,b); }) : undefined;
    const bayer4 = [
      [0, 8, 2,10],
      [12,4,14,6],
      [3,11,1, 9],
      [15,7,13,5],
    ];
    for(let i=0;i<data.length; i+=4){
      const a = data[i+3]; if(a<128) continue;
      let r = data[i], g = data[i+1], b = data[i+2];
      if(dither){
        const p = (i/4)|0; const x = p % w; const y = (p / w)|0;
        const m = (bayer4[y&3][x&3] - 7.5) / 16; // -0.468..+0.468
        const k = Math.max(0, Math.min(1, ditherStrength));
        const adj = m * 64 * k; // adjust in 0..255 domain
        r = Math.max(0, Math.min(255, r + adj));
        g = Math.max(0, Math.min(255, g + adj));
        b = Math.max(0, Math.min(255, b + adj));
      }
      const ni = nearestColorIndex(r, g, b, palLab);
      if(ni>=0){ const { r,g,b } = hexToRgb(colors[ni]); data[i]=r; data[i+1]=g; data[i+2]=b; }
    }
    ctx.putImageData(imgData, 0, 0);
    // Scale via CSS for crisp preview
    cvs.style.width = Math.round(w*scale)+'px';
    cvs.style.height = Math.round(h*scale)+'px';
  }
  useEffect(()=>{ renderPreview(); }, [showPreview, previewScale, colors, img]);

  function downloadPalette(){
    if(!colors.length) return;
    const text = colors.join('\n');
    const blob = new Blob([text], { type:'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'palette.txt';
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    award('download', 2, 20000);
  }
  function downloadGPL(){
    if(!colors.length) return;
    const header = `GIMP Palette\nName: Extracted Palette\nColumns: 0\n#\n`;
    function hexToRgb(hex:string){
      const h = hex.replace('#','');
      const r = parseInt(h.substring(0,2),16);
      const g = parseInt(h.substring(2,4),16);
      const b = parseInt(h.substring(4,6),16);
      return { r,g,b };
    }
    const lines = colors.map((c, i)=>{
      const { r,g,b } = hexToRgb(c);
      return `${r} ${g} ${b} Color ${i+1}`;
    }).join('\n');
    const blob = new Blob([header + lines + '\n'], { type:'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='palette.gpl'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    award('download-gpl', 2, 20000);
  }
  function copyCssVars(){
    if(!colors.length) return;
    const css = colors.map((c,i)=> `--color-${i+1}: ${c};`).join('\n');
    copyAll(css);
    award('copy-css-vars', 2, 15000);
  }
  return (
    <div className="flex flex-col gap-4 hud-panel p-4">
      <h1 className="font-pixel text-retro-accent text-sm">Palette Extractor</h1>
      <Panel className="p-3">
        <div className="flex flex-wrap gap-4 items-end">
          <label className="text-[10px] font-pixel flex flex-col gap-1">
            Palette Size
            <input type="number" min={2} max={64} value={paletteSize} onChange={(e)=> setPaletteSize(Math.max(2, Math.min(64, parseInt(e.target.value)||8)))} className="bg-retro-panel border border-gray-600 px-2 py-1 text-[10px] w-24" />
          </label>
          <label className="text-[10px] font-pixel flex flex-col gap-1">
            Algorithm
            <select value={algorithm} onChange={(e)=> setAlgorithm(e.target.value as any)} className="bg-retro-panel border border-gray-600 px-2 py-1 text-[10px] w-32">
              <option value="frequency">Frequency</option>
              <option value="median-cut">Median Cut</option>
            </select>
          </label>
          <label className="text-[10px] font-pixel flex items-center gap-2 mt-2"><input type="checkbox" checked={ignoreExtremes} onChange={e=> setIgnoreExtremes(e.target.checked)} /><span>Ignore near-black/near-white</span></label>
          <label className="text-[10px] font-pixel flex flex-col gap-1">
            Mapping
            <select value={mappingMode} onChange={e=> setMappingMode(e.target.value as any)} className="bg-retro-panel border border-gray-600 px-2 py-1 text-[10px] w-32">
              <option value="lab">Lab (perceptual)</option>
              <option value="rgb">RGB (fast)</option>
            </select>
          </label>
          <Button variant="primary" onClick={()=> {
            const imgEl = document.querySelector<HTMLImageElement>('#__last_uploaded_palette');
            if(imgEl){ process(imgEl); }
          }}>Re-extract</Button>
          <Toggle checked={locked.length>0} onChange={()=> { /* noop to show state */ }} label={<span className="opacity-70">Locked: {locked.length}</span>} />
        </div>
      </Panel>
  <ImageDropZone onImage={(img)=> { img.id='__last_uploaded_palette'; setImg(img); process(img); }} />
      <Panel className="p-3">
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-[10px] font-pixel flex items-center gap-2"><input type="checkbox" checked={showPreview} onChange={e=> setShowPreview(e.target.checked)} /><span>Preview Recolored Image</span></label>
          <label className="text-[10px] font-pixel flex items-center gap-2">
            <span>Scale</span>
            <input type="range" min={0.1} max={3} step={0.1} value={previewScale} onChange={e=> setPreviewScale(parseFloat(e.target.value))} />
            <span>{Math.round(previewScale*100)}%</span>
          </label>
          <label className="text-[10px] font-pixel flex items-center gap-2">
            <input type="checkbox" checked={dither} onChange={e=> setDither(e.target.checked)} />
            <span>Dither</span>
          </label>
          {dither && (
            <label className="text-[10px] font-pixel flex items-center gap-2">
              <span>Strength</span>
              <input
                type="range" min={0} max={1} step={0.05} value={ditherStrength}
                onChange={e=> { const v = parseFloat(e.target.value); setDither(v >= 0); setDitherStrength(v); }}
              />
              <span>{Math.round(ditherStrength*100)}%</span>
            </label>
          )}
        </div>
        {showPreview && (
          <div className="mt-3 overflow-auto">
            {!img && <div className="text-[10px] opacity-60">Upload an image to preview.</div>}
            {img && colors.length===0 && <div className="text-[10px] opacity-60">Extract a palette to preview.</div>}
            <canvas ref={previewRef} className="bg-black/30 border border-gray-700" />
          </div>
        )}
      </Panel>
  <div className="flex gap-2 flex-wrap">
        {colors.map((c,i)=>(
          <div key={i} className="relative group">
            <Button
              type="button"
              onClick={()=> { copyOne(c); award('copy-one', 1, 8000); }}
              title="Copy color"
              style={{ background:c }}
      className="w-16 h-12 border border-gray-700 flex items-center justify-center text-[10px] font-mono hover:border-retro-accent transition-colors"
            >
              {copiedOne ? 'OK' : c}
            </Button>
            <div className="absolute -top-2 -right-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button size="xs" onClick={()=> {
                setLocked(l=> l.includes(c)? l.filter(x=> x!==c): [...l, c]);
              }} className={`w-5 h-5 text-[10px] font-pixel ${locked.includes(c)?'bg-retro-accent text-black':'bg-gray-800 text-gray-300'} border border-gray-600`}>★</Button>
              <div className="flex flex-col">
                <Button size="xs" disabled={i===0} onClick={()=> {
                  if(i===0) return; const arr=[...colors]; const tmp=arr[i-1]; arr[i-1]=arr[i]; arr[i]=tmp; setColors(arr);
                }} className="w-5 h-5 text-[9px] bg-gray-800 text-gray-300 border border-gray-600 disabled:opacity-30">↑</Button>
                <Button size="xs" disabled={i===colors.length-1} onClick={()=> {
                  if(i===colors.length-1) return; const arr=[...colors]; const tmp=arr[i+1]; arr[i+1]=arr[i]; arr[i]=tmp; setColors(arr);
                }} className="w-5 h-5 text-[9px] bg-gray-800 text-gray-300 border border-gray-600 disabled:opacity-30">↓</Button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {colors.length>0 && (
        <div className="flex gap-2 flex-wrap items-center">
          <p className="text-[10px] font-mono text-gray-300">Colors: {colors.length}</p>
          <Button variant="primary" onClick={downloadPalette}>Download Palette</Button>
          <Button variant="accent2" onClick={()=> { copyAll(colors.join('\n')); award('copy-all', 2, 15000); }}>{copiedAll? 'Copied!' : 'Copy All'}</Button>
          <Button variant="accent2" onClick={downloadGPL}>Download .gpl</Button>
          <Button variant="accent2" onClick={copyCssVars}>Copy CSS Variables</Button>
          {locked.length>0 && (<span className="text-[10px] font-pixel text-gray-400">Locked: {locked.length}</span>)}
        </div>
      )}
    </div>
  );
}
