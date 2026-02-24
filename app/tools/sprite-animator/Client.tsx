"use client";
import { useEffect, useRef, useState } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import ImageDropZone from '@/components/ImageDropZone';
// Note: uses dynamic import for GIF encoder to keep initial bundle light

export default function Client(){
  const [image, setImage] = useState<HTMLImageElement|null>(null);
  const [cols, setCols] = useState(4);
  const [rows, setRows] = useState(4);
  const [fps, setFps] = useState(8);
  const [loop, setLoop] = useState(true);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [exportSeconds, setExportSeconds] = useState(3);
  const [frame, setFrame] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  function onImageDropped(img:HTMLImageElement){
    setImage(img);
  }

  useEffect(()=>{
    const cvs = canvasRef.current; if(!cvs) return;
    function tick(){
      const cv = canvasRef.current; if(!cv){ rafRef.current = requestAnimationFrame(tick); return; }
      const ctx = cv.getContext('2d'); if(!ctx){ rafRef.current = requestAnimationFrame(tick); return; }
      if(!image){ rafRef.current = requestAnimationFrame(tick); return; }
      const w = Math.floor(image.width / cols);
      const h = Math.floor(image.height / rows);
      if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
      ctx.save();
      ctx.clearRect(0,0,w,h);
      if(flipX || flipY){
        ctx.translate(flipX? w:0, flipY? h:0);
        ctx.scale(flipX? -1:1, flipY? -1:1);
      }
      const c = frame % cols; const r = Math.floor(frame / cols) % rows;
      ctx.drawImage(image, c*w, r*h, w, h, 0, 0, w, h);
      ctx.restore();
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return ()=> { if(rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [image, cols, rows, frame, flipX, flipY]);

  useEffect(()=>{
    if(!image) return;
    const id = setInterval(()=> setFrame(f => {
      const total = cols*rows; const nf = (f+1)%total; return (!loop && nf===0) ? f : nf;
    }), 1000/Math.max(1, fps));
    return ()=> clearInterval(id);
  }, [image, cols, rows, fps, loop]);

  async function downloadGif(){
    if(!image) return;
    const total = cols*rows; if(total<=0) return;
    const w = Math.floor(image.width / cols);
    const h = Math.floor(image.height / rows);
    const tmp = document.createElement('canvas'); tmp.width=w; tmp.height=h;
    const tctx = tmp.getContext('2d'); if(!tctx) return;
    const { default: GIFEncoder } = await import('gif-encoder-2');
    const enc = new GIFEncoder(w, h);
    const chunks: Uint8Array[] = [];
    enc.setDelay(Math.max(10, Math.round(1000/Math.max(1,fps))));
    enc.setRepeat(loop? 0: 1);
    enc.on('data', (b:Uint8Array)=> chunks.push(b));
    enc.start();
    for(let f=0; f<total; f++){
      const c = f % cols; const r = Math.floor(f / cols) % rows;
      tctx.save();
      tctx.clearRect(0,0,w,h);
      if(flipX || flipY){ tctx.translate(flipX? w:0, flipY? h:0); tctx.scale(flipX? -1:1, flipY? -1:1); }
      tctx.drawImage(image, c*w, r*h, w, h, 0, 0, w, h);
      tctx.restore();
      const frame = tctx.getImageData(0,0,w,h);
      enc.addFrame(frame.data);
      if(!loop && f===total-1) break;
    }
    enc.finish();
  const parts: BlobPart[] = chunks.map(c=> new Uint8Array(c));
  const blob = new Blob(parts, { type:'image/gif' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='animation.gif'; document.body.appendChild(a); a.click(); a.remove();
  }
  function downloadMp4(){
    alert('MP4 export requires a recorder; coming soon.');
  }
  function downloadWebm(){
    const canvas = canvasRef.current; if(!canvas) return;
    const capture = (canvas as any).captureStream || (canvas as any).mozCaptureStream;
    if(!capture){ alert('WebM export unsupported in this browser.'); return; }
    // 60fps capture to match smooth playback; animation is driven by fps state
    const stream: MediaStream = capture.call(canvas, 60);
    let mime = 'video/webm;codecs=vp9';
    // @ts-ignore
    if(typeof MediaRecorder === 'undefined' || !('isTypeSupported' in MediaRecorder)) mime = 'video/webm';
    // @ts-ignore
    else if(!MediaRecorder.isTypeSupported(mime)){
      mime = 'video/webm;codecs=vp8';
      // @ts-ignore
      if(!MediaRecorder.isTypeSupported(mime)) mime = 'video/webm';
    }
    // @ts-ignore
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e: BlobEvent)=> { if(e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = ()=>{
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href=url; a.download='animation.webm'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=> URL.revokeObjectURL(url), 1000);
    };
    try { recorder.start(); } catch { alert('Failed to start recorder.'); return; }
    setTimeout(()=> { try{ recorder.stop(); } catch{} }, Math.max(1, exportSeconds) * 1000);
  }

  return (
    <div className="hud-panel p-4 flex flex-col gap-4">
      <h1 className="font-pixel text-retro-accent text-sm">Sprite Animator</h1>
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div className="flex flex-col gap-2 w-full sm:w-72 sm:flex-shrink-0 text-[10px] font-pixel">
          <ImageDropZone onImage={(img)=> onImageDropped(img)} />
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Columns ({cols})</span>
            <input type="range" min={1} max={32} value={cols} onChange={e=> setCols(parseInt(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Rows ({rows})</span>
            <input type="range" min={1} max={32} value={rows} onChange={e=> setRows(parseInt(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">FPS ({fps})</span>
            <input type="range" min={1} max={60} value={fps} onChange={e=> setFps(parseInt(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Duration (s) ({exportSeconds})</span>
            <input type="range" min={1} max={10} value={exportSeconds} onChange={e=> setExportSeconds(parseInt(e.target.value))} />
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={loop} onChange={e=> setLoop(e.target.checked)} /><span>Loop</span></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={flipX} onChange={e=> setFlipX(e.target.checked)} /><span>Flip X</span></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={flipY} onChange={e=> setFlipY(e.target.checked)} /><span>Flip Y</span></label>
          <div className="flex gap-2 mt-2">
            <Button size="sm" variant="primary" onClick={downloadGif}>Export GIF</Button>
            <Button size="sm" variant="accent2" onClick={downloadWebm}>Export WebM</Button>
          </div>
        </div>
        <div className="flex flex-col gap-2 w-full sm:flex-1">
          <Panel className="p-2">
            <span className="uppercase text-[10px] opacity-70">Preview</span>
            <canvas ref={canvasRef} className="w-full max-w-full bg-black/40" />
          </Panel>
        </div>
      </div>
    </div>
  );
}
