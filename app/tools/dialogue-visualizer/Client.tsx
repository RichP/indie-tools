"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';

export type Node = {
  id: string;
  text: string;
  options: { text: string; to: string }[];
};

function layout(nodes:Node[], startId?:string){
  // simple layered layout by BFS depth
  const map = new Map(nodes.map(n=> [n.id, n] as const));
  const root = (startId && map.has(startId)) ? startId : nodes[0]?.id;
  const depth = new Map<string, number>();
  const q = [root];
  depth.set(root, 0);
  for(let i=0;i<q.length;i++){
    const id = q[i]!; const d = depth.get(id)!; const n = map.get(id);
    if(!n) continue;
    for(const o of n.options){
      if(!depth.has(o.to)){ depth.set(o.to, d+1); q.push(o.to); }
    }
  }
  const byDepth = new Map<number, string[]>();
  for(const [id,d] of depth) byDepth.set(d, [...(byDepth.get(d)||[]), id]);
  const pos = new Map<string, {x:number,y:number}>();
  for(const [d, ids] of byDepth){
    ids.forEach((id,i)=>{
      pos.set(id, { x: d*260, y: i*110 });
    });
  }
  return pos;
}

function analyze(nodes:Node[], startId?:string){
  const idSet = new Set(nodes.map(n=> n.id));
  const adj = new Map<string, string[]>();
  nodes.forEach(n=> adj.set(n.id, n.options.map(o=> o.to)));
  const start = (startId && idSet.has(startId)) ? startId : nodes[0]?.id;
  const reachable = new Set<string>();
  if(start){
    const q=[start]; reachable.add(start);
    for(let i=0;i<q.length;i++){
      const u = q[i]!; const outs = adj.get(u)||[];
      for(const v of outs){ if(!reachable.has(v) && idSet.has(v)){ reachable.add(v); q.push(v); } }
    }
  }
  const invalidEdges: Array<{ from:string; to:string; text:string }>=[];
  nodes.forEach(n=> n.options.forEach(o=> { if(!idSet.has(o.to)) invalidEdges.push({ from:n.id, to:o.to, text:o.text }); }));
  const terminals = nodes.filter(n=> n.options.length===0);
  const hasReachableTerminal = terminals.some(n=> reachable.has(n.id));
  // cycles detection
  const cycleNodes = new Set<string>();
  const color = new Map<string, number>(); // 0 unvisited, 1 visiting, 2 done
  function dfs(u:string){
    color.set(u,1);
    for(const v of adj.get(u)||[]){
      if(!idSet.has(v)) continue;
      const c = color.get(v)||0;
      if(c===1){ cycleNodes.add(u); cycleNodes.add(v); }
      else if(c===0) dfs(v);
    }
    color.set(u,2);
  }
  if(start){ dfs(start); }
  const unreachable = nodes.filter(n=> !reachable.has(n.id)).map(n=> n.id);
  const hasEndNode = idSet.has('end') && reachable.has('end');
  return { start, reachable, unreachable, invalidEdges, hasReachableTerminal, hasEndNode, cycleNodes };
}

export default function Client(){
  const [nodes, setNodes] = useState<Node[]>([
    { id:'start', text:'Hello, hero!', options:[ { text:'Hi!', to:'a' }, { text:'Leave', to:'end' } ] },
    { id:'a', text:'Quest?', options:[ { text:'Yes', to:'b' }, { text:'No', to:'end' } ] },
    { id:'b', text:'Good luck!', options:[ { text:'Thanks', to:'end' } ] },
    { id:'end', text:'Farewell.', options:[] }
  ]);
  const [selected, setSelected] = useState<string|null>(null);
  const [startId, setStartId] = useState<string>('start');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const isPanningRef = useRef(false);
  const lastPtRef = useRef<{x:number,y:number}|null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nodeRowRefs = useRef<Record<string, HTMLDivElement|null>>({});

  const [positions, setPositions] = useState<Map<string, {x:number,y:number}>>(new Map());
  useEffect(()=>{
    const lay = layout(nodes, startId);
    setPositions(prev => {
      const next = new Map(prev);
      const ids = new Set(nodes.map(n=> n.id));
      // prune removed nodes
      for(const k of Array.from(next.keys())){ if(!ids.has(k)) next.delete(k); }
      // seed new nodes from auto-layout if missing
      for(const n of nodes){ if(!next.has(n.id)){ const p = lay.get(n.id); if(p) next.set(n.id, { x:p.x, y:p.y }); } }
      return next;
    });
  }, [nodes, startId]);
  const report = useMemo(()=> analyze(nodes, startId), [nodes, startId]);

  const canvasRef = useRef<HTMLCanvasElement|null>(null);
  const miniRef = useRef<HTMLCanvasElement|null>(null);
  const draw = useCallback(()=>{
    const c = canvasRef.current; if(!c) return; const ctx = c.getContext('2d'); if(!ctx) return;
    const rect = c.getBoundingClientRect(); const dpr = Math.max(1, Math.floor(window.devicePixelRatio||1));
    c.width = Math.max(1, Math.floor(rect.width * dpr)); c.height = Math.max(1, Math.floor((rect.height||400) * dpr));
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle = '#0b0e13'; ctx.fillRect(0,0,c.width,c.height);
    ctx.scale(dpr, dpr); ctx.translate(pan.x, pan.y); ctx.scale(zoom, zoom);
  const maxX = Math.max(...nodes.map(n=> positions.get(n.id)?.x||0), 0);
  const maxY = Math.max(...nodes.map(n=> positions.get(n.id)?.y||0), 0);
    // edges first
    ctx.lineWidth = 1.5;
    nodes.forEach(n=> {
      const p = positions.get(n.id); if(!p) return;
      n.options.forEach(o=>{
        const q = positions.get(o.to); if(!q) return;
        const sx = p.x+200, sy = p.y+45; const tx = q.x, ty = q.y+45;
        const cx = (sx+tx)/2; const cy = sy;
        const invalid = !nodes.some(nn=> nn.id===o.to);
        ctx.strokeStyle = invalid? '#ff6b6b' : '#4fa9f6';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cx, cy, tx, ty);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx-8, ty-4); ctx.lineTo(tx,ty); ctx.lineTo(tx-8, ty+4); ctx.stroke();
      });
    });
    // nodes
    nodes.forEach(n=>{
      const p = positions.get(n.id); if(!p) return;
      const isSel = selected===n.id;
      const isStart = report.start===n.id;
      const isUnreach = report.unreachable.includes(n.id);
      const inCycle = report.cycleNodes.has(n.id);
      ctx.fillStyle = isSel? '#16263a' : '#111827';
      ctx.strokeStyle = isUnreach? '#ff6b6b' : inCycle? '#f59e0b' : isSel? '#90cdf4' : '#374151';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, 200, 90, 8);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d1e9ff';
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
      const lines = wrapText(ctx, n.text, 180);
      lines.forEach((t, i)=> ctx.fillText(t, p.x+10, p.y+18 + i*14));
      ctx.fillStyle = '#9cc3ff';
      n.options.forEach((o,i)=> ctx.fillText(`- ${o.text}`, p.x+10, p.y+60 + i*14));
      if(isStart){ ctx.fillStyle = '#a7f3d0'; ctx.fillText('START', p.x+140, p.y+14); }
    });

    // mini-map
    const mini = miniRef.current; if(mini){
      const mctx = mini.getContext('2d'); if(mctx){
        const mw = 160, mh = 120; mini.width = mw; mini.height = mh;
        mctx.fillStyle = '#0b0e13'; mctx.fillRect(0,0,mw,mh);
        const worldW = maxX+300, worldH = maxY+160;
        const sx = worldW>0? mw/worldW : 1; const sy = worldH>0? mh/worldH : 1; const s = Math.min(sx, sy);
        mctx.fillStyle = '#9cc3ff';
        nodes.forEach(n=>{ const p = positions.get(n.id); if(!p) return; const x = p.x*s; const y=p.y*s; mctx.fillRect(x/1.5, y/1.5, 6, 4); });
        const rectW = (rect.width/zoom) * s; const rectH = (rect.height/zoom) * s;
        const vx = (-pan.x)*s; const vy = (-pan.y)*s;
        mctx.strokeStyle = '#f5d742'; mctx.strokeRect(vx/1.5, vy/1.5, rectW/1.5, rectH/1.5);
      }
    }
  }, [nodes, positions, selected, pan.x, pan.y, zoom, report.start, report.unreachable, report.cycleNodes]);

  function wrapText(ctx:CanvasRenderingContext2D, text:string, maxWidth:number){
    const words = text.split(' ');
    const lines:string[] = [];
    let line = '';
    for(const w of words){
      const test = line? `${line} ${w}` : w;
      if(ctx.measureText(test).width > maxWidth){
        if(line) lines.push(line);
        line = w;
      } else line = test;
    }
    if(line) lines.push(line);
    return lines;
  }

  // draw when positions or nodes change
  useEffect(()=>{ draw(); }, [draw]);

  function onWheel(e:React.WheelEvent){
    e.preventDefault();
    const c = canvasRef.current; if(!c) return; const rect = c.getBoundingClientRect();
    const mx = e.clientX - rect.left; const my = e.clientY - rect.top;
    const delta = -e.deltaY * 0.001;
    const newZoom = Math.max(0.25, Math.min(3, zoom * (1 + delta)));
    // zoom around cursor
    const wx = (mx - pan.x) / zoom; const wy = (my - pan.y) / zoom;
    const nx = wx * newZoom + pan.x; const ny = wy * newZoom + pan.y;
    setPan({ x: pan.x + (mx - nx), y: pan.y + (my - ny) });
    setZoom(newZoom);
  }
  const draggingNodeRef = useRef<{ id:string; offX:number; offY:number }|null>(null);
  function screenToWorld(clientX:number, clientY:number){
    const c = canvasRef.current; if(!c) return { x:0, y:0 };
    const rect = c.getBoundingClientRect();
    const mx = clientX - rect.left; const my = clientY - rect.top;
    const wx = (mx - pan.x) / zoom; const wy = (my - pan.y) / zoom;
    return { x: wx, y: wy };
  }
  function hitNode(wx:number, wy:number){
    for(let i=nodes.length-1;i>=0;i--){
      const n = nodes[i]; const p = positions.get(n.id); if(!p) continue;
      if(wx>=p.x && wx<=p.x+200 && wy>=p.y && wy<=p.y+90) return { id:n.id, p };
    }
    return null;
  }
  function onMouseDown(e:React.MouseEvent){
    const isAltPan = e.altKey || e.metaKey || e.button===1 || e.button===2 || e.shiftKey;
    const { x:wx, y:wy } = screenToWorld(e.clientX, e.clientY);
    if(e.button===0 && !isAltPan){
      const hit = hitNode(wx, wy);
      if(hit){
        const offX = wx - hit.p.x; const offY = wy - hit.p.y;
        draggingNodeRef.current = { id: hit.id, offX, offY };
        setSelected(hit.id);
        return;
      }
      // click on empty space clears selection
      setSelected(null);
    }
    isPanningRef.current = true; lastPtRef.current = { x: e.clientX, y: e.clientY };
  }
  function onMouseMove(e:React.MouseEvent){
    if(draggingNodeRef.current){
      const { x:wx, y:wy } = screenToWorld(e.clientX, e.clientY);
      const { id, offX, offY } = draggingNodeRef.current;
      const nx = wx - offX; const ny = wy - offY;
      setPositions(prev=>{ const m = new Map(prev); const cur = m.get(id)||{x:0,y:0}; if(cur.x===nx && cur.y===ny) return prev; m.set(id,{ x:nx, y:ny }); return m; });
      return;
    }
    if(!isPanningRef.current) return; const lp = lastPtRef.current; if(!lp) return; const dx=e.clientX-lp.x, dy=e.clientY-lp.y; setPan(p=> ({ x:p.x+dx, y:p.y+dy })); lastPtRef.current={ x:e.clientX, y:e.clientY };
  }
  function onMouseUp(){ isPanningRef.current = false; lastPtRef.current=null; draggingNodeRef.current = null; }

  // Auto-scroll Nodes panel to selected row
  useEffect(()=>{
    if(!selected) return;
    const el = nodeRowRefs.current[selected];
    if(el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selected, nodes]);

  // Center/zoom graph on selected node
  useEffect(()=>{
    if(!selected) return;
    if(draggingNodeRef.current) return; // don't fight dragging
    const p = positions.get(selected); if(!p) return;
    const c = canvasRef.current; if(!c) return;
    const rect = c.getBoundingClientRect();
    const targetZoom = zoom < 0.75 ? 1 : zoom;
    const wx = p.x + 100; const wy = p.y + 45;
    const newPan = { x: rect.width/2 - wx*targetZoom, y: rect.height/2 - wy*targetZoom };
    setPan(newPan);
    if(targetZoom !== zoom) setZoom(targetZoom);
  }, [selected, positions]);

  function exportJSON(){ const blob=new Blob([JSON.stringify(nodes,null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='dialogue.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); }
  function importJSON(){ fileRef.current?.click(); }
  function onImportChange(e:React.ChangeEvent<HTMLInputElement>){ const f=e.target.files?.[0]; if(!f) return; f.text().then(txt=>{ try{ const arr = JSON.parse(txt); if(Array.isArray(arr) && arr.every(n=> n && typeof n.id==='string' && typeof n.text==='string' && Array.isArray(n.options))){ setNodes(arr); const sid = arr[0]?.id||'start'; setStartId(sid); } }catch{} }).finally(()=> { if(e.currentTarget) e.currentTarget.value=''; }); }
  function exportPNG(){ const c=canvasRef.current; if(!c) return; c.toBlob(b=>{ if(!b) return; const url=URL.createObjectURL(b); const a=document.createElement('a'); a.href=url; a.download='dialogue.png'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); }); }
  function exportSVG(){
    const pad=20; const maxX = Math.max(...nodes.map(n=> positions.get(n.id)?.x||0), 0); const maxY = Math.max(...nodes.map(n=> positions.get(n.id)?.y||0), 0);
    const w = maxX+300, h = maxY+160;
    const esc = (s:string)=> s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:#0b0e13">`;
    // edges
    nodes.forEach(n=>{ const p=positions.get(n.id); if(!p) return; n.options.forEach(o=>{ const q=positions.get(o.to); if(!q) return; const sx=p.x+200, sy=p.y+45, tx=q.x, ty=q.y+45; const cx=(sx+tx)/2, cy=sy; svg += `<path d="M${sx},${sy} Q${cx},${cy} ${tx},${ty}" stroke="#4fa9f6" stroke-width="1.5" fill="none"/>`; svg += `<path d="M${tx-8},${ty-4} L${tx},${ty} L${tx-8},${ty+4}" stroke="#4fa9f6" stroke-width="1.5" fill="none"/>`; }); });
    // nodes
    nodes.forEach(n=>{ const p=positions.get(n.id); if(!p) return; const isUn=report.unreachable.includes(n.id); const inC=report.cycleNodes.has(n.id); const stroke=isUn? '#ff6b6b' : inC? '#f59e0b' : '#374151'; svg += `<rect x="${p.x}" y="${p.y}" rx="8" ry="8" width="200" height="90" fill="#111827" stroke="${stroke}" stroke-width="1.5"/>`; svg += `<text x="${p.x+10}" y="${p.y+18}" fill="#d1e9ff" font-family="monospace" font-size="12">${esc(n.text)}</text>`; });
    svg += `</svg>`;
    const blob=new Blob([svg],{type:'image/svg+xml'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='dialogue.svg'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportMermaid(){
    let m = 'flowchart LR\n';
    nodes.forEach(n=>{ m += `${n.id}["${n.text.replace(/"/g,'\\"')}"]\n`; });
    nodes.forEach(n=> n.options.forEach(o=> { m += `${n.id} -->|${o.text.replace(/\|/g,'\\|')}| ${o.to}\n`; }));
    const blob=new Blob([m],{type:'text/plain'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='dialogue.mmd'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  return (
    <div className="hud-panel p-4 flex flex-col gap-4">
      <h1 className="font-pixel text-retro-accent text-sm">Dialogue Visualizer</h1>
  <div className="flex flex-col sm:flex-row gap-6 items-start">
  <div className="flex flex-col gap-2 w-full sm:w-80 sm:flex-shrink-0 sm:sticky sm:top-2 z-10 text-[10px] font-pixel">
          <Panel className="p-2 flex flex-col gap-2">
            <div className="uppercase opacity-70">Nodes</div>
            {nodes.map((n, idx)=> (
              <div
                key={n.id}
                ref={el => { nodeRowRefs.current[n.id] = el; }}
                className={`flex flex-col gap-2 border p-2 ${selected===n.id ? 'border-retro-accent bg-retro-accent/10' : 'border-gray-700'}`}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <input className="bg-retro-panel border border-gray-700 px-2 py-1 min-w-0 flex-1" value={n.id} onChange={e=> { const val=e.target.value; setNodes(arr=> arr.map((x,i)=> i===idx? {...x, id:val}: x)); if(startId===n.id) setStartId(val); }} />
                  <div className="flex items-center gap-2">
                    <button
                      className={`text-[10px] border px-2 ${selected===n.id ? 'bg-retro-accent/20 border-retro-accent text-retro-accent' : 'border-gray-700'}`}
                      aria-pressed={selected===n.id}
                      onClick={()=> setSelected(n.id)}
                    >
                      Select
                    </button>
                    <button className="text-[10px] border px-2" onClick={()=> setStartId(n.id)} disabled={startId===n.id}>{startId===n.id? 'Start' : 'Set Start'}</button>
                    <button className="text-[10px] border px-2" onClick={()=> setNodes(arr=> arr.filter((_,i)=> i!==idx))}>Del</button>
                  </div>
                </div>
                <textarea className="bg-retro-panel border border-gray-700 px-2 py-1" value={n.text} onChange={e=> setNodes(arr=> arr.map((x,i)=> i===idx? {...x, text:e.target.value}: x))} />
                <div className="flex flex-col gap-1">
                  {n.options.map((o, ii)=> (
                    <div key={ii} className="flex items-center gap-2 flex-wrap">
                      <input className="bg-retro-panel border border-gray-700 px-2 py-1 min-w-0 flex-1" placeholder="Option text" value={o.text} onChange={e=> setNodes(arr=> arr.map((x,i)=> i===idx? {...x, options: x.options.map((y,j)=> j===ii? {...y, text:e.target.value}: y)}: x))} />
                      <input className="bg-retro-panel border border-gray-700 px-2 py-1 w-28" placeholder="to" value={o.to} onChange={e=> setNodes(arr=> arr.map((x,i)=> i===idx? {...x, options: x.options.map((y,j)=> j===ii? {...y, to:e.target.value}: y)}: x))} />
                      <button className="text-[10px] border px-2" onClick={()=> setNodes(arr=> arr.map((x,i)=> i===idx? {...x, options: x.options.filter((_,j)=> j!==ii)}: x))}>Del</button>
                    </div>
                  ))}
                  <button className="text-[10px] border px-2 w-max" onClick={()=> setNodes(arr=> arr.map((x,i)=> i===idx? {...x, options: [...x.options, { text:'...', to: nodes[0]?.id||'start' }]}: x))}>+ Add Option</button>
                </div>
              </div>
            ))}
            <button className="text-[10px] border px-2 w-max" onClick={()=> setNodes(arr=> [...arr, { id:`n${arr.length+1}`, text:'...', options:[] }])}>+ Add Node</button>
          </Panel>
          <Panel className="p-2 flex flex-col gap-2">
            <div className="uppercase opacity-70">Validity</div>
            <div className="text-[10px]">
              <div>Start: <span className="text-retro-accent">{report.start||'—'}</span></div>
              {report.unreachable.length>0 ? <div className="text-red-300">Unreachable: {report.unreachable.join(', ')}</div> : <div className="text-green-300">All reachable</div>}
              {report.invalidEdges.length>0 && <div className="text-red-300">Invalid edges: {report.invalidEdges.length}</div>}
              {!report.hasReachableTerminal && <div className="text-orange-300">No reachable terminal nodes</div>}
              {!report.hasEndNode && <div className="text-orange-300">Node &#39;end&#39; not reachable or missing</div>}
              {report.cycleNodes.size>0 && <div className="text-yellow-300">Cycles detected: {report.cycleNodes.size} nodes</div>}
            </div>
          </Panel>
          <Panel className="p-2 flex flex-col gap-2">
            <div className="uppercase opacity-70">Import / Export</div>
            <div className="flex flex-wrap gap-2">
              <Button size="xs" variant="primary" onClick={exportJSON}>Export JSON</Button>
              <Button size="xs" variant="accent2" onClick={importJSON}>Import JSON</Button>
              <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={onImportChange} />
              <Button size="xs" onClick={exportPNG}>PNG</Button>
              <Button size="xs" onClick={exportSVG}>SVG</Button>
              <Button size="xs" onClick={exportMermaid}>Mermaid</Button>
            </div>
          </Panel>
        </div>
        <div className="flex flex-col gap-2 w-full sm:flex-1">
          <Panel className="p-2">
            <div className="uppercase text-[10px] opacity-70 mb-2 flex items-center justify-between">Graph
              <div className="flex items-center gap-2 text-[10px]">
                <span>Zoom {(zoom*100).toFixed(0)}%</span>
                <input type="range" min={0.25} max={3} step={0.05} value={zoom} onChange={e=> setZoom(parseFloat(e.target.value))} />
                <Button size="xs" onClick={()=> { setPan({x:0,y:0}); setZoom(1); }}>Reset</Button>
              </div>
            </div>
            <div className="relative">
              <canvas ref={canvasRef} className="w-full h-[400px] border border-gray-800" onWheel={onWheel} onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp}></canvas>
              <canvas ref={miniRef} className="absolute right-2 bottom-2 opacity-80 border border-gray-700" width={160} height={120} />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
