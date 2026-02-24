"use client";
import { useState } from 'react';
import ImageDropZone from '@/components/ImageDropZone';
import Button from '@/components/ui/Button';
import Toggle from '@/components/ui/Toggle';
import Panel from '@/components/ui/Panel';
import useXpAwarder from '@/hooks/useXpAwarder';

export default function Client() {
  const [result, setResult] = useState<string>('');
  const [batch, setBatch] = useState<{ name:string; data:string }[]>([]);
  const [scale, setScale] = useState(2);
  const [posterize, setPosterize] = useState(false);
  const [levels, setLevels] = useState(16);
  const award = useXpAwarder('pixel-art-resizer');

  function applyPosterize(ctx:CanvasRenderingContext2D, w:number, h:number){
    if(!posterize) return;
    const imgData = ctx.getImageData(0,0,w,h);
    const data = imgData.data;
    const step = 255 / (levels-1);
    for(let i=0;i<data.length;i+=4){
      const a=data[i+3]; if(a<16) continue;
      data[i] = Math.round(Math.round(data[i]/step)*step);
      data[i+1] = Math.round(Math.round(data[i+1]/step)*step);
      data[i+2] = Math.round(Math.round(data[i+2]/step)*step);
    }
    ctx.putImageData(imgData,0,0);
  }

  function processSingle(img: HTMLImageElement, name='image'){
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    applyPosterize(ctx, canvas.width, canvas.height);
    return canvas.toDataURL();
  }
  function process(img: HTMLImageElement){
    const data = processSingle(img);
  if(data){ setResult(data); setBatch([]); award('single', 2, 15000); }
  }

  async function processBatch(files: FileList){
    const arr: { name:string; data:string }[] = [];
    for(const f of Array.from(files)){
      const url = URL.createObjectURL(f);
      const img = document.createElement('img');
      await new Promise(res=> { img.onload=()=> res(null); img.src=url; });
      const data = processSingle(img, f.name.replace(/\.[^.]+$/,''));
      if(data) arr.push({ name:f.name.replace(/\.[^.]+$/,''), data });
      URL.revokeObjectURL(url);
    }
    setBatch(arr);
    setResult('');
  if(arr.length) award('batch', 8, 20000);
  }

  function downloadImage(){
    if(!result) return;
    const a = document.createElement('a');
    a.href = result; a.download = 'resized.png';
    document.body.appendChild(a); a.click(); a.remove();
    award('download', 2, 15000);
  }
  return (
    <div className="flex flex-col gap-4 hud-panel p-4">
      <h1 className="font-pixel text-retro-accent text-sm">Pixel Art Resizer</h1>
      <Panel className="p-3">
        <div className="flex flex-wrap items-end gap-4 text-[10px] font-pixel">
          <label className="flex flex-col gap-1">Scale
            <input type="number" min={1} max={10} value={scale} onChange={(e)=> setScale(parseInt(e.target.value)||1)} className="bg-retro-panel border border-gray-600 px-2 py-1 w-20" />
          </label>
          <Toggle checked={posterize} onChange={setPosterize} label={<span>Posterize</span>} className="mt-5" />
          {posterize && (
            <label className="flex flex-col gap-1">Levels
              <input type="number" min={2} max={64} value={levels} onChange={(e)=> setLevels(Math.max(2, Math.min(64, parseInt(e.target.value)||16)))} className="bg-retro-panel border border-gray-600 px-2 py-1 w-24" />
            </label>
          )}
          <div className="flex flex-col gap-1 w-full max-w-sm">
            <span>Batch Files</span>
            <ImageDropZone multiple onFiles={(files)=> processBatch(files)} />
          </div>
        </div>
      </Panel>
  <ImageDropZone onImage={(img)=> process(img)} />
      {result && (
        <div className="flex flex-col gap-2">
          <img src={result} alt="resized" style={{ imageRendering:'pixelated' }} className="max-w-xs" />
          <Button variant="primary" onClick={downloadImage}>Download</Button>
        </div>
      )}
      {batch.length>0 && (
        <div className="flex flex-col gap-2 w-full">
          <div className="text-[10px] font-pixel text-gray-300">Batch ({batch.length})</div>
          <div className="grid gap-2 grid-cols-4 sm:grid-cols-6 md:grid-cols-8">
            {batch.map((b,i)=>(
              <img key={i} src={b.data} alt={b.name} className="w-16 h-16 object-contain" style={{ imageRendering:'pixelated' }} />
            ))}
          </div>
          <Button variant="accent2" onClick={async ()=> {
            if(!batch.length) return;
            const { default: JSZip } = await import('jszip');
            const zip = new JSZip();
            batch.forEach(b=>{ const base=b.data.split(',')[1]; zip.file(`${b.name}.png`, base!, { base64:true }); });
            const blob = await zip.generateAsync({ type:'blob' });
            const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='resized_batch.zip'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
            award('download-zip', 6, 20000);
          }}>Download ZIP</Button>
        </div>
      )}
    </div>
  );
}
