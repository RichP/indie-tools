"use client";
import { useEffect, useMemo, useRef, useState } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import Menu, { MenuItem, MenuSeparator } from '@/components/ui/Menu';
import Accordion, { AccordionSection } from '@/components/ui/Accordion';

type TileLayer = { id:string; name:string; visible:boolean; locked:boolean; opacity:number; data:number[][] };
type TileProp = { name:string; type:'string'|'int'|'float'|'bool'|'color'; value:any };
type TilesetMeta = { firstgid:number; name:string; src:string; imageW:number; imageH:number; tileW:number; tileH:number; margin:number; spacing:number; columns:number; rows:number; tileCount:number; tileProps?: Record<number, TileProp[]> };
type Tool = 'brush'|'eraser'|'rect'|'line'|'select'|'pick';
type MapDoc = { id:string; name:string; w:number; h:number; tile:number; layers:TileLayer[]; activeLayer:number; tilesets: TilesetMeta[]; activeTileset:number; history: TileLayer[][]; future: TileLayer[][] };
const FLIPH = 0x80000000; const FLIPV = 0x40000000; const FLIPD = 0x20000000; const FLAGMASK = FLIPH|FLIPV|FLIPD;

export default function Client(){
  const [showGrid, setShowGrid] = useState(true);
  const [maps, setMaps] = useState<MapDoc[]>([{
    id:'map1', name:'Map 1', w:32, h:24, tile:16,
    layers: [{ id:'layer1', name:'Layer 1', visible:true, locked:false, opacity:1, data: Array.from({length:24}, ()=> Array(32).fill(0)) }],
    activeLayer: 0,
    tilesets: [],
    activeTileset: 0,
    history: [],
    future: [],
  }]);
  const [activeMap, setActiveMap] = useState(0);
  const doc = maps[activeMap];
  const w = doc.w, h = doc.h, tile = doc.tile;
  const layers = doc.layers; const activeLayer = doc.activeLayer; const tilesets = doc.tilesets; const activeTileset = doc.activeTileset; const history = doc.history; const future = doc.future;
  const tileset = tilesets[activeTileset];
  function updateDoc(mut:(d:MapDoc)=>MapDoc){ setMaps(prev => prev.map((m,i)=> i===activeMap? mut(m): m)); }
  function setW(v:number){ updateDoc(d=> ({...d, w: Math.max(1, Math.floor(v)) })); }
  function setH(v:number){ updateDoc(d=> ({...d, h: Math.max(1, Math.floor(v)) })); }
  function setTile(v:number){ updateDoc(d=> ({...d, tile: Math.max(1, Math.floor(v)) })); }
  function setTilesets(v:TilesetMeta[]){ updateDoc(d=> ({...d, tilesets: v})); }
  function setActiveTilesetIdx(v:number){ updateDoc(d=> ({...d, activeTileset: Math.max(0, Math.min(d.tilesets.length-1, v)) })); }
  function setActiveLayer(v:number){ updateDoc(d=> ({...d, activeLayer: Math.max(0, Math.min(d.layers.length-1, v)) })); }
  const tilesetImgRef = useRef<Array<HTMLImageElement|null>>([]);
  function recalcTilesetGrid(ts: TilesetMeta): TilesetMeta {
    const tileW = Math.max(1, Math.floor(ts.tileW));
    const tileH = Math.max(1, Math.floor(ts.tileH));
    const margin = Math.max(0, Math.floor(ts.margin));
    const spacing = Math.max(0, Math.floor(ts.spacing));
    const columns = Math.max(1, Math.floor((ts.imageW - 2 * margin + spacing) / (tileW + spacing)));
    const rows = Math.max(1, Math.floor((ts.imageH - 2 * margin + spacing) / (tileH + spacing)));
    const tileCount = columns * rows;
    return { ...ts, tileW, tileH, margin, spacing, columns, rows, tileCount };
  }
  function updateActiveTileset(patch: Partial<TilesetMeta>) {
    if(tilesets.length===0) return;
    const next = tilesets.map((ts, i) => (i === activeTileset ? recalcTilesetGrid({ ...ts, ...patch }) : ts));
    setTilesets(next);
    const ts = next[activeTileset];
    if(curGid < ts.firstgid || curGid >= ts.firstgid + ts.tileCount){
      setCurGid(Math.max(ts.firstgid, ts.firstgid + ts.tileCount - 1));
    }
  }
  const [curGid, setCurGid] = useState(1); // global gid; 0 = empty
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const importJsonRef = useRef<HTMLInputElement>(null);
  const importTmjRef = useRef<HTMLInputElement>(null);
  const importTilesetRef = useRef<HTMLInputElement>(null);
  const importingRef = useRef(false);
  const [floodMode, setFloodMode] = useState(false);
  const paintingRef = useRef(false);
  const [zoom, setZoom] = useState(1);
  const [hover, setHover] = useState<{x:number;y:number}>({x:-1,y:-1});
  // history/future are per-doc, managed via helpers
  const [tool, setTool] = useState<Tool>('brush');
  const [brushFlags, setBrushFlags] = useState(0);
  const [dragStart, setDragStart] = useState<{x:number;y:number}|null>(null);
  const [selectRect, setSelectRect] = useState<{x1:number;y1:number;x2:number;y2:number}|null>(null);
  const [copyBuf, setCopyBuf] = useState<number[][]|null>(null);
  const [pasteGhost, setPasteGhost] = useState<{buf:number[][]}|null>(null);
  const editorWrapRef = useRef<HTMLDivElement>(null);
  const [isPanning, setIsPanning] = useState(false);
  const panStateRef = useRef<{startX:number; startY:number; scrollX:number; scrollY:number} | null>(null);
  const [shiftDown, setShiftDown] = useState(false);
  const [showTilesetGrid, setShowTilesetGrid] = useState(true);
  const tilesetPreviewRef = useRef<HTMLCanvasElement|null>(null);
  const [hideEmptyTiles, setHideEmptyTiles] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [dockTools, setDockTools] = useState(false);

  // Resize map resets data for all layers (active doc)
  useEffect(()=>{
    if(importingRef.current) return; if(!doc) return;
    setMaps(prev => prev.map((m,i)=>{
      if(i!==activeMap) return m;
      const resizedLayers = m.layers.map(l=> ({...l, data: Array.from({length:m.h}, (_,yy)=> Array.from({length:m.w}, (_,xx)=> l.data[yy]?.[xx]??0)) }));
      return { ...m, layers: resizedLayers };
    }));
  }, [doc.w, doc.h, activeMap]);

  // Rendering
  useEffect(()=>{
    const cvs = canvasRef.current; if(!cvs) return; const ctx = cvs.getContext('2d'); if(!ctx) return;
    cvs.width = w*tile; cvs.height = h*tile;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0b0d12'; ctx.fillRect(0,0,cvs.width,cvs.height);
    for(const layer of layers){
      if(!layer.visible) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
      for(let y=0;y<h;y++){
        for(let x=0;x<w;x++){
          const cell = layer.data[y][x]|0; if(cell<=0) continue; const flags = cell & FLAGMASK; const gid = cell & ~FLAGMASK; if(gid<=0) continue;
          const tsi = tilesets.findIndex(ts => gid >= ts.firstgid && gid < ts.firstgid + ts.tileCount);
          const ts = tilesets[tsi];
          const img = tsi>=0 ? tilesetImgRef.current[tsi] : null;
          if(ts && img){
            const localId = gid - ts.firstgid; const col = localId % ts.columns; const row = Math.floor(localId / ts.columns);
            const sx = ts.margin + col*(ts.tileW + ts.spacing);
            const sy = ts.margin + row*(ts.tileH + ts.spacing);
            if(flags & (FLIPH|FLIPV)){
              ctx.save(); ctx.translate(x*tile, y*tile);
              const flipX = (flags & FLIPH)? -1: 1; const flipY = (flags & FLIPV)? -1: 1;
              const ox = flipX===-1? -tile: 0; const oy = flipY===-1? -tile: 0;
              ctx.scale(flipX, flipY);
              ctx.drawImage(img, sx, sy, ts.tileW, ts.tileH, ox, oy, tile, tile);
              ctx.restore();
            } else {
              ctx.drawImage(img, sx, sy, ts.tileW, ts.tileH, x*tile, y*tile, tile, tile);
            }
          } else {
            // fallback colored preview
            const hue = (gid*47)%360; ctx.fillStyle = `hsl(${hue} 60% 50%)`;
            ctx.fillRect(x*tile, y*tile, tile, tile);
          }
        }
      }
      ctx.globalAlpha = 1;
    }
    if(showGrid){
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      for(let y=0;y<=h;y++){ ctx.beginPath(); ctx.moveTo(0, y*tile+0.5); ctx.lineTo(w*tile, y*tile+0.5); ctx.stroke(); }
      for(let x=0;x<=w;x++){ ctx.beginPath(); ctx.moveTo(x*tile+0.5, 0); ctx.lineTo(x*tile+0.5, h*tile); ctx.stroke(); }
    }
  // overlays
    if(tool==='rect' && dragStart && hover.x>=0){
      let sx=dragStart.x, sy=dragStart.y, ex=hover.x, ey=hover.y;
      if(shiftDown){
        const dx = ex - sx, dy = ey - sy; const size = Math.max(Math.abs(dx), Math.abs(dy)) || 0;
        ex = sx + Math.sign(dx||1)*size; ey = sy + Math.sign(dy||1)*size;
      }
      const x1=Math.min(sx,ex), y1=Math.min(sy,ey);
      const x2=Math.max(sx,ex), y2=Math.max(sy,ey);
      ctx.strokeStyle='rgba(0,255,255,0.85)'; ctx.lineWidth=1; ctx.setLineDash([3,2]);
      ctx.strokeRect(x1*tile+0.5, y1*tile+0.5, (x2-x1+1)*tile-1, (y2-y1+1)*tile-1); ctx.setLineDash([]);
    }
    if(tool==='line' && dragStart && hover.x>=0){
      let sx=dragStart.x, sy=dragStart.y, ex=hover.x, ey=hover.y;
      if(shiftDown){
        const dx = ex - sx, dy = ey - sy; if(Math.abs(dx) >= Math.abs(dy)) ey = sy; else ex = sx;
      }
      ctx.strokeStyle='rgba(0,255,255,0.85)'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(sx*tile+tile/2, sy*tile+tile/2); ctx.lineTo(ex*tile+tile/2, ey*tile+tile/2); ctx.stroke();
    }
    if(selectRect){ const {x1,y1,x2,y2}=selectRect; ctx.strokeStyle='rgba(255,255,0,0.9)'; ctx.setLineDash([4,3]); ctx.strokeRect(x1*tile+0.5, y1*tile+0.5, (x2-x1+1)*tile-1, (y2-y1+1)*tile-1); ctx.setLineDash([]); }
    if(pasteGhost && hover.x>=0){
      const buf=pasteGhost.buf; ctx.globalAlpha=0.6;
      for(let yy=0; yy<buf.length; yy++){
        for(let xx=0; xx<buf[0].length; xx++){
          const cell = buf[yy][xx]|0; if(cell<=0) continue; const gx=hover.x+xx, gy=hover.y+yy; if(gx<0||gx>=w||gy<0||gy>=h) continue;
          const flags = cell & FLAGMASK; const gid = cell & ~FLAGMASK; if(gid<=0) continue;
          const tsi = tilesets.findIndex(ts => gid >= ts.firstgid && gid < ts.firstgid + ts.tileCount);
          const ts = tilesets[tsi]; const img = tsi>=0 ? tilesetImgRef.current[tsi] : null;
          if(ts && img){
            const localId = gid - ts.firstgid; const col = localId % ts.columns; const row = Math.floor(localId / ts.columns);
            const sx = ts.margin + col*(ts.tileW + ts.spacing);
            const sy = ts.margin + row*(ts.tileH + ts.spacing);
            if(flags & (FLIPH|FLIPV)){
              ctx.save(); ctx.translate(gx*tile, gy*tile);
              const flipX = (flags & FLIPH)? -1: 1; const flipY = (flags & FLIPV)? -1: 1; const ox = flipX===-1? -tile:0; const oy = flipY===-1? -tile:0; ctx.scale(flipX, flipY);
              ctx.drawImage(img, sx, sy, ts.tileW, ts.tileH, ox, oy, tile, tile);
              ctx.restore();
            } else {
              ctx.drawImage(img, sx, sy, ts.tileW, ts.tileH, gx*tile, gy*tile, tile, tile);
            }
          } else {
            const hue=((gid)*47)%360; ctx.fillStyle=`hsl(${hue} 60% 50% / 0.6)`; ctx.fillRect(gx*tile, gy*tile, tile, tile);
          }
        }
      }
      ctx.globalAlpha=1;
      ctx.strokeStyle='rgba(0,255,0,0.8)'; ctx.setLineDash([3,2]); ctx.strokeRect(hover.x*tile+0.5, hover.y*tile+0.5, buf[0].length*tile-1, buf.length*tile-1); ctx.setLineDash([]);
    }
  }, [layers, w, h, tile, tilesets, showGrid, tool, dragStart, hover, selectRect, shiftDown, pasteGhost]);

  // Active tileset preview rendering
  function renderTilesetPreview(){
    const ts = tilesets[activeTileset];
    const img = tilesetImgRef.current[activeTileset];
    const cvs = tilesetPreviewRef.current; if(!cvs || !ts || !img) return;
    cvs.width = ts.imageW; cvs.height = ts.imageH;
    const ctx = cvs.getContext('2d'); if(!ctx) return; ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0,0,cvs.width,cvs.height);
    ctx.drawImage(img, 0, 0);
    if(showTilesetGrid){
      ctx.strokeStyle = 'rgba(0,255,255,0.6)';
      ctx.lineWidth = 1;
      const { margin, spacing, tileW, tileH, columns, rows } = ts;
      for(let r=0;r<rows;r++){
        for(let c=0;c<columns;c++){
          const x = margin + c*(tileW + spacing);
          const y = margin + r*(tileH + spacing);
          ctx.strokeRect(x+0.5, y+0.5, tileW-1, tileH-1);
        }
      }
    }
  }
  useEffect(()=>{ renderTilesetPreview(); }, [tilesets, activeTileset, showTilesetGrid, showTools]);

  function pushHistory(nextLayers: TileLayer[]){
    updateDoc(d=> ({...d, history: [...d.history, JSON.parse(JSON.stringify(d.layers)) as TileLayer[]], future: [], layers: nextLayers }));
  }
  function undo(){ if(history.length===0) return; updateDoc(d=> { const prev = d.history[d.history.length-1]; return { ...d, history: d.history.slice(0,-1), future: [JSON.parse(JSON.stringify(d.layers)) as TileLayer[], ...d.future], layers: prev }; }); }
  function redo(){ if(future.length===0) return; updateDoc(d=> { const next = d.future[0]; return { ...d, future: d.future.slice(1), history: [...d.history, JSON.parse(JSON.stringify(d.layers)) as TileLayer[]], layers: next }; }); }

  function applyCell(x:number, y:number, gid:number, erase=false){
    if(x<0||x>=w||y<0||y>=h) return; if(layers[activeLayer]?.locked) return;
    const cur = layers[activeLayer]; if(!cur) return;
    const base = JSON.parse(JSON.stringify(layers)) as TileLayer[];
    const data = base[activeLayer].data;
    if(floodMode){
      const target = data[y][x]; const newVal = erase? 0 : (gid | brushFlags); if(target===newVal) return;
      const q: Array<[number,number]> = [[x,y]]; const seen = new Set([`${x},${y}`]);
      while(q.length){
        const [cx,cy]=q.shift()!; if(data[cy][cx]!==target) continue; data[cy][cx]=newVal;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const){ const nx=cx+dx, ny=cy+dy; if(nx<0||nx>=w||ny<0||ny>=h) continue; const k=`${nx},${ny}`; if(seen.has(k)) continue; seen.add(k); if(data[ny][nx]===target) q.push([nx,ny]); }
      }
      pushHistory(base);
    } else {
      data[y][x] = erase? 0 : (gid | brushFlags); pushHistory(base);
    }
  }
  function getCell(e:React.MouseEvent){
    const canvas = canvasRef.current; if(!canvas){ return { x:-1, y:-1 }; }
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left); const py = (e.clientY - rect.top);
    const scaleX = canvas.width / rect.width; const scaleY = canvas.height / rect.height;
    const cx = px * scaleX; const cy = py * scaleY; const x = Math.floor(cx / tile); const y = Math.floor(cy / tile);
    return { x,y };
  }
  function onMouseDown(e:React.MouseEvent){
    const wrap = editorWrapRef.current;
    if(isPanning && wrap){
      panStateRef.current = { startX: e.clientX, startY: e.clientY, scrollX: wrap.scrollLeft, scrollY: wrap.scrollTop };
      return;
    }
    const { x,y } = getCell(e); setHover({x,y}); if(x<0||x>=w||y<0||y>=h) return;
    if(pasteGhost && copyBuf){ // place ghost on click
      const base = JSON.parse(JSON.stringify(layers)) as TileLayer[]; const data=base[activeLayer].data;
      for(let yy=0; yy<copyBuf.length; yy++){
        for(let xx=0; xx<copyBuf[0].length; xx++){
          const tx=x+xx, ty=y+yy; if(tx>=0&&tx<w&&ty>=0&&ty<h){ const gid=copyBuf[yy][xx]|0; if(gid>0) data[ty][tx]=gid; }
        }
      }
      pushHistory(base); setPasteGhost(null); return;
    }
  if(e.altKey || tool==='pick'){ const cell = layers[activeLayer]?.data[y][x]||0; if(cell>0){ const flags = cell & FLAGMASK; const gid = cell & ~FLAGMASK; setCurGid(gid); setBrushFlags(flags & (FLIPH|FLIPV)); } return; }
    if(tool==='rect' || tool==='line' || tool==='select'){ setDragStart({x,y}); return; }
    paintingRef.current = true; const erase = tool==='eraser' || e.button===2 || (e.ctrlKey || e.metaKey);
  applyCell(x,y,curGid, erase);
  }
  function onMouseMove(e:React.MouseEvent){
    const wrap = editorWrapRef.current; if(isPanning && wrap && panStateRef.current){ wrap.scrollLeft = panStateRef.current.scrollX - (e.clientX - panStateRef.current.startX); wrap.scrollTop = panStateRef.current.scrollY - (e.clientY - panStateRef.current.startY); return; }
    const { x,y } = getCell(e); setHover({x,y}); if(x<0||x>=w||y<0||y>=h) return; if(tool==='rect'||tool==='line'||tool==='select') return;
  if(!paintingRef.current || floodMode) return; const erase = tool==='eraser' || e.buttons===2 || (e.ctrlKey || e.metaKey); applyCell(x,y,curGid, erase);
  }
  function onMouseUp(){
    if(isPanning){ panStateRef.current=null; return; }
    if(dragStart && hover.x>=0){ let ex=hover.x, ey=hover.y; const sx=dragStart.x, sy=dragStart.y;
      if(tool==='rect'){
        if(shiftDown){ const dx=ex-sx, dy=ey-sy; const size=Math.max(Math.abs(dx), Math.abs(dy))||0; ex = sx + Math.sign(dx||1)*size; ey = sy + Math.sign(dy||1)*size; }
        const x1=Math.min(sx,ex), y1=Math.min(sy,ey), x2=Math.max(sx,ex), y2=Math.max(sy,ey);
  const base = JSON.parse(JSON.stringify(layers)) as TileLayer[]; const data=base[activeLayer].data; for(let y=y1;y<=y2;y++){ for(let x=x1;x<=x2;x++){ data[y][x]=(curGid | brushFlags); } } pushHistory(base);
      } else if(tool==='line'){
        if(shiftDown){ const dx=ex-sx, dy=ey-sy; if(Math.abs(dx)>=Math.abs(dy)) ey=sy; else ex=sx; }
        const base = JSON.parse(JSON.stringify(layers)) as TileLayer[]; const data=base[activeLayer].data;
        let x0=sx, y0=sy, x1=ex, y1=ey; const dx=Math.abs(x1-x0), sxsg=x0<x1?1:-1; const dy=-Math.abs(y1-y0), sysg=y0<y1?1:-1; let err=dx+dy;
  while(true){ data[y0][x0]=(curGid | brushFlags); if(x0===x1 && y0===y1) break; const e2=2*err; if(e2>=dy){ err+=dy; x0+=sxsg; } if(e2<=dx){ err+=dx; y0+=sysg; } } pushHistory(base);
      } else if(tool==='select'){
        if(shiftDown){ const dx=ex-sx, dy=ey-sy; const size=Math.max(Math.abs(dx), Math.abs(dy))||0; ex = sx + Math.sign(dx||1)*size; ey = sy + Math.sign(dy||1)*size; }
        const x1=Math.min(sx,ex), y1=Math.min(sy,ey), x2=Math.max(sx,ex), y2=Math.max(sy,ey); setSelectRect({x1,y1,x2,y2});
      }
    }
    paintingRef.current = false; setDragStart(null);
  }
  function onContextMenu(e:React.MouseEvent){ e.preventDefault(); }

  // Edit helpers for menu actions
  function doCopy(){ if(!selectRect) return; const {x1,y1,x2,y2}=selectRect; const act=layers[activeLayer]; if(!act) return; const buf:number[][]=[]; for(let y=y1;y<=y2;y++){ const row:number[]=[]; for(let x=x1;x<=x2;x++){ row.push(act.data[y][x]); } buf.push(row); } setCopyBuf(buf); }
  function doCut(){ if(!selectRect) return; const {x1,y1,x2,y2}=selectRect; const act=layers[activeLayer]; if(!act) return; const buf:number[][]=[]; const base = JSON.parse(JSON.stringify(layers)) as TileLayer[]; const data=base[activeLayer].data; for(let y=y1;y<=y2;y++){ const row:number[]=[]; for(let x=x1;x<=x2;x++){ row.push(act.data[y][x]); data[y][x]=0; } buf.push(row); } setCopyBuf(buf); pushHistory(base); }
  function doPaste(){ if(copyBuf){ setPasteGhost({ buf: copyBuf }); } }
  function selectAll(){ setSelectRect({ x1:0, y1:0, x2:w-1, y2:h-1 }); }
  function clearSelection(){ setSelectRect(null); }
  function deleteSelection(){
    if(!selectRect) return;
    const {x1,y1,x2,y2}=selectRect; const act=layers[activeLayer]; if(!act) return;
    const base = JSON.parse(JSON.stringify(layers)) as TileLayer[]; const data=base[activeLayer].data;
    for(let y=y1;y<=y2;y++){ for(let x=x1;x<=x2;x++){ data[y][x]=0; } }
    pushHistory(base); setSelectRect(null);
  }

  function onWheel(e:React.WheelEvent){
    const wrap = editorWrapRef.current; if(!wrap) return; if(!(e.ctrlKey||e.metaKey)) return; e.preventDefault();
    const rect = wrap.getBoundingClientRect(); const preX = wrap.scrollLeft + (e.clientX - rect.left); const preY = wrap.scrollTop + (e.clientY - rect.top);
    const canvasPxW = w*tile*zoom; const canvasPxH = h*tile*zoom; const ax = preX/Math.max(1,canvasPxW); const ay = preY/Math.max(1,canvasPxH);
    const delta = -Math.sign(e.deltaY)*0.1; const newZoom = Math.max(0.5, Math.min(3, zoom+delta)); setZoom(newZoom);
    const newCanvasW = w*tile*newZoom; const newCanvasH = h*tile*newZoom; const newScrollX = ax*newCanvasW - (e.clientX - rect.left); const newScrollY = ay*newCanvasH - (e.clientY - rect.top);
    requestAnimationFrame(()=> { wrap.scrollLeft = newScrollX; wrap.scrollTop = newScrollY; });
  }

  // Tileset import (image)
  function onTilesetChange(e: React.ChangeEvent<HTMLInputElement>){
    const file = e.target.files?.[0]; if(!file) return; const url = URL.createObjectURL(file);
    const img = new Image(); img.onload = ()=>{
      const prevTilesets = tilesets; // snapshot before update
      const prevLast = prevTilesets[prevTilesets.length-1];
      const firstgid = prevTilesets.length===0 ? 1 : (prevLast.firstgid + prevLast.tileCount);
      const tileW = tile, tileH = tile;
      const base: TilesetMeta = { firstgid, name: file.name, src: url, imageW: img.width, imageH: img.height, tileW, tileH, margin: 0, spacing: 0, columns: 1, rows: 1, tileCount: 1 };
      const meta = recalcTilesetGrid(base);
      // Commit both tilesets and activeTileset atomically; also set image ref to the new index
      setMaps(prev => prev.map((m,i)=>{
        if(i!==activeMap) return m;
        const newIndex = m.tilesets.length;
        tilesetImgRef.current[newIndex] = img;
        const nextTilesets = [...m.tilesets, meta];
        return { ...m, tilesets: nextTilesets, activeTileset: newIndex };
      }));
  setCurGid(meta.firstgid);
  setShowTools(true);
  requestAnimationFrame(()=> { setTimeout(()=> { renderTilesetPreview(); }, 0); });
      if(e.currentTarget) e.currentTarget.value='';
    }; img.crossOrigin='anonymous'; img.src = url;
  }

  // Exporters
  function exportJSON(){ const data = { name: doc.name, width:w, height:h, tileSize:tile, tilesets, layers: layers.map(l=> ({...l, data:l.data})) }; const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'})); const a = document.createElement('a'); a.href=url; a.download='tilemap.json'; document.body.appendChild(a); a.click(); a.remove(); }
  function exportPNG(){ const cvs = canvasRef.current; if(!cvs) return; cvs.toBlob(b=>{ if(!b) return; const url = URL.createObjectURL(b); const a=document.createElement('a'); a.href=url; a.download='tilemap.png'; document.body.appendChild(a); a.click(); a.remove(); }, 'image/png'); }
  function exportCSV(){ const act = layers[activeLayer]; if(!act) return; const rows = act.data.map(r=> r.join(',')); const blob = new Blob([rows.join('\n')], { type:'text/csv' }); const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=`${doc.name}-${act.name||'Layer'}.csv`; document.body.appendChild(a); a.click(); a.remove(); }
  function exportTMJ(){ const tilesetsOut = tilesets.map(ts => ({ firstgid: ts.firstgid, name: ts.name.replace(/\.[^/.]+$/, ''), tilewidth: ts.tileW, tileheight: ts.tileH, margin: ts.margin, spacing: ts.spacing, tilecount: ts.tileCount, columns: ts.columns, image: ts.name, imagewidth: ts.imageW, imageheight: ts.imageH, tiles: ts.tileProps ? Object.entries(ts.tileProps).map(([localGid, props])=> ({ id: (parseInt(localGid as string,10)-1), properties: (props as TileProp[]).map(p=> ({ name:p.name, type:p.type, value:p.value })) })) : undefined })); const layersOut = layers.map(l=> ({ type:'tilelayer', name:l.name, width:w, height:h, visible:l.visible, opacity:l.opacity, data: l.data.flat() })); const tmj = { type:'map', version:'1.10', tiledversion:'1.10.0', orientation:'orthogonal', renderorder:'right-down', width:w, height:h, tilewidth:tile, tileheight:tile, infinite:false, layers: layersOut, tilesets: tilesetsOut } as any; const blob = new Blob([JSON.stringify(tmj,null,2)], { type:'application/json' }); const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=`${doc.name||'tilemap'}.tmj`; document.body.appendChild(a); a.click(); a.remove(); }

  // Importers
  function onImportTmjClick(){ importTmjRef.current?.click(); }
  function onImportTmjChange(e: React.ChangeEvent<HTMLInputElement>){ const file = e.target.files?.[0]; if(!file) return; file.text().then(txt=>{ try{ const tmj = JSON.parse(txt); if(!(tmj && tmj.type==='map' && Array.isArray(tmj.layers))){ alert('Not a Tiled TMJ map.'); return; } const mapW = Number(tmj.width)||0; const mapH = Number(tmj.height)||0; const tw = Number(tmj.tilewidth)||tile; const th = Number(tmj.tileheight)||tile; if(mapW<=0 || mapH<=0){ alert('Invalid TMJ dimensions.'); return; } importingRef.current = true; setW(mapW); setH(mapH); setTile(Math.max(1, Math.floor(tw))); const tsList = Array.isArray(tmj.tilesets)? tmj.tilesets : []; const metas: TilesetMeta[] = []; tilesetImgRef.current = []; tsList.forEach((ts:any, i:number)=>{ const meta: TilesetMeta = { firstgid: Number(ts.firstgid)||1, name: String(ts.name||ts.source||'Tileset'), src: String(ts.image||''), imageW: Number(ts.imagewidth)||0, imageH: Number(ts.imageheight)||0, tileW: Number(ts.tilewidth)||tw, tileH: Number(ts.tileheight)||th, margin: Number(ts.margin)||0, spacing: Number(ts.spacing)||0, columns: Number(ts.columns)||Math.max(1, Math.floor((Number(ts.imagewidth)||1) / (Number(ts.tilewidth)||tw))), rows: ts.tilecount && ts.columns? Math.ceil(ts.tilecount / ts.columns) : Math.max(1, Math.floor((Number(ts.imageheight)||1) / (Number(ts.tileheight)||th))), tileCount: Number(ts.tilecount)||((Number(ts.columns)||1) * Math.max(1, Math.floor((Number(ts.imageheight)||1) / (Number(ts.tileheight)||th)))) }; if(Array.isArray(ts.tiles)){ const map: Record<number, TileProp[]> = {}; for(const t of ts.tiles){ if(!Array.isArray(t.properties)) continue; const localId = Number(t.id)||0; const props: TileProp[] = t.properties.map((p:any)=> ({ name:String(p.name||''), type: (p.type||'string'), value: p.value })); if(props.length>0) map[localId+1] = props; } if(Object.keys(map).length>0) meta.tileProps = map; } metas.push(meta); if(meta.src && (meta.src.startsWith('http://') || meta.src.startsWith('https://') || meta.src.startsWith('data:'))){ const img=new Image(); img.onload=()=>{ tilesetImgRef.current![i]=img; }; img.crossOrigin='anonymous'; img.src=meta.src; } }); setTilesets(metas); setActiveTilesetIdx(0); const layersOut: TileLayer[] = []; for(const lay of tmj.layers){ if(lay.type!=='tilelayer') continue; const name = String(lay.name||`Layer ${layersOut.length+1}`); let flat: number[] = []; if(Array.isArray(lay.data)) flat = lay.data as number[]; else if(typeof lay.data==='string'){ if(lay.encoding && lay.encoding!=='csv'){ alert('Only CSV-encoded data supported.'); continue; } flat = lay.data.split(/\s*,\s*|\n/).filter(Boolean).map((s:string)=> parseInt(s,10)||0); } if(flat.length !== mapW*mapH){ const coerced = new Array(mapW*mapH).fill(0); for(let i=0;i<Math.min(coerced.length, flat.length);i++) coerced[i]=flat[i]; flat = coerced; } const data2D: number[][] = Array.from({length: mapH}, ()=> Array(mapW).fill(0)); for(let y=0;y<mapH;y++){ for(let x=0;x<mapW;x++){ const idx=y*mapW+x; let gidRaw=flat[idx]|0; data2D[y][x] = gidRaw|0; } } layersOut.push({ id: `l${layersOut.length+1}`, name, visible: lay.visible!==false, locked:false, opacity: typeof lay.opacity==='number'? lay.opacity:1, data: data2D }); } if(layersOut.length===0){ alert('TMJ has no tile layers.'); return; } updateDoc(d=> ({...d, layers: layersOut, activeLayer:0, history:[], future:[]})); } catch(err){ console.error(err); alert('Failed to import TMJ.'); } }).finally(()=>{ importingRef.current=false; if(e.currentTarget) e.currentTarget.value=''; }); }
  function onImportClick(){ importJsonRef.current?.click(); }
  function onImportChange(e: React.ChangeEvent<HTMLInputElement>){ const file = e.target.files?.[0]; if(!file) return; file.text().then(txt=>{ try{ const data = JSON.parse(txt); if(typeof data.width==='number' && typeof data.height==='number' && Array.isArray(data.layers)){ importingRef.current = true; setW(Math.max(1, Math.floor(data.width))); setH(Math.max(1, Math.floor(data.height))); if(typeof data.tileSize==='number') setTile(Math.max(1, Math.floor(data.tileSize))); if(Array.isArray(data.tilesets)){ const metas: TilesetMeta[] = []; tilesetImgRef.current = []; (data.tilesets as TilesetMeta[]).forEach((ts, i)=>{ metas.push(ts); if(ts.src && (ts.src.startsWith('http://')||ts.src.startsWith('https://')||ts.src.startsWith('data:'))){ const img=new Image(); img.onload=()=>{ tilesetImgRef.current![i]=img; }; img.crossOrigin='anonymous'; img.src=ts.src; } }); setTilesets(metas); setActiveTilesetIdx(0); } const newLayers: TileLayer[] = (data.layers as any[]).map((l:any, i:number)=> ({ id:`l${i+1}`, name:l.name||`Layer ${i+1}`, visible:l.visible!==false, locked:false, opacity: l.opacity??1, data: l.data && Array.isArray(l.data[0])? l.data : Array.from({length:data.height}, (_,yy)=> Array.from({length:data.width}, (_,xx)=> (l.data||[])[yy*data.width+xx]||0)) })); updateDoc(d=> ({...d, name: data.name||d.name, layers: newLayers, activeLayer:0, history:[], future:[]})); } else { alert('Invalid map JSON format.'); } } catch{ alert('Failed to parse JSON.'); } }).finally(()=>{ importingRef.current = false; if(e.currentTarget) e.currentTarget.value=''; }); }

  // Keyboard shortcuts: tools, flips, pan, selection, clipboard, undo/redo
  useEffect(()=>{
    function onKeyDown(e: KeyboardEvent){
      const k = e.key;
      if(k === 'Shift') setShiftDown(true);
      if(k === ' '){ e.preventDefault(); setIsPanning(true); }
      // Undo/redo
      if((e.metaKey||e.ctrlKey) && !e.shiftKey && (k==='z' || k==='Z')){ e.preventDefault(); undo(); return; }
      if((e.metaKey||e.ctrlKey) && (e.shiftKey && (k==='z'||k==='Z') || k==='y' || k==='Y')){ e.preventDefault(); redo(); return; }
      // Copy/Cut/Paste
      if((e.metaKey||e.ctrlKey) && (k==='c'||k==='C')){ e.preventDefault(); doCopy(); return; }
      if((e.metaKey||e.ctrlKey) && (k==='x'||k==='X')){ e.preventDefault(); doCut(); return; }
      if((e.metaKey||e.ctrlKey) && (k==='v'||k==='V')){ e.preventDefault(); doPaste(); return; }
      // Select All
      if((e.metaKey||e.ctrlKey) && (k==='a'||k==='A')){ e.preventDefault(); selectAll(); return; }
      // Delete selection
      if(k==='Backspace' || k==='Delete'){ e.preventDefault(); deleteSelection(); return; }
      // Cancel
      if(k==='Escape'){ if(pasteGhost){ setPasteGhost(null); } else if(selectRect){ clearSelection(); } return; }
      // Place ghost with Enter
      if(k==='Enter' && pasteGhost && hover.x>=0){ const buf=pasteGhost.buf; const base = JSON.parse(JSON.stringify(layers)) as TileLayer[]; const data=base[activeLayer].data; for(let yy=0; yy<buf.length; yy++){ for(let xx=0; xx<buf[0].length; xx++){ const tx=hover.x+xx, ty=hover.y+yy; if(tx>=0&&tx<w&&ty>=0&&ty<h){ const cell=buf[yy][xx]|0; if(cell>0) data[ty][tx]=cell; } } } pushHistory(base); setPasteGhost(null); }
      // Tool keys
      if(k==='b'||k==='B'){ setTool('brush'); }
      else if(k==='e'||k==='E'){ setTool('eraser'); }
      else if(k==='r'||k==='R'){ setTool('rect'); }
      else if(k==='l'||k==='L'){ setTool('line'); }
      else if(k==='s'||k==='S'){ setTool('select'); }
      else if(k==='i'||k==='I'){ setTool('pick'); }
      // Flip flags
      else if(k==='x'||k==='X'){ setBrushFlags(f=> f ^ FLIPH); }
      else if(k==='y'||k==='Y'){ setBrushFlags(f=> f ^ FLIPV); }
    }
    function onKeyUp(e: KeyboardEvent){ if(e.key==='Shift') setShiftDown(false); if(e.key===' '){ e.preventDefault(); setIsPanning(false); } }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return ()=>{ window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }, [pasteGhost, hover, layers, activeLayer, w, h]);

  // Helpers (layers)
  function addLayer(){ const id=`l${layers.length+1}`; const name=`Layer ${layers.length+1}`; const data=Array.from({length:h}, ()=> Array(w).fill(0)); pushHistory([...layers, { id, name, visible:true, locked:false, opacity:1, data }]); setActiveLayer(layers.length); }
  function delLayer(idx:number){ if(layers.length<=1) return; const next=[...layers.slice(0,idx), ...layers.slice(idx+1)]; pushHistory(next); setActiveLayer(Math.max(0, activeLayer- (idx<=activeLayer?1:0))); }
  function moveLayer(idx:number, dir:-1|1){ const j=idx+dir; if(j<0||j>=layers.length) return; const next=[...layers]; const t=next[idx]; next[idx]=next[j]; next[j]=t; pushHistory(next); setActiveLayer(j); }
  function renameLayer(idx:number, name:string){ updateDoc(d=> { const next=[...d.layers]; next[idx]={...next[idx], name}; return {...d, layers: next}; }); }
  function toggleVis(idx:number){ updateDoc(d=> { const next=[...d.layers]; next[idx]={...next[idx], visible: !next[idx].visible}; return {...d, layers: next}; }); }
  function toggleLock(idx:number){ updateDoc(d=> { const next=[...d.layers]; next[idx]={...next[idx], locked: !next[idx].locked}; return {...d, layers: next}; }); }
  function setOpacity(idx:number, v:number){ updateDoc(d=> { const next=[...d.layers]; next[idx]={...next[idx], opacity: Math.max(0, Math.min(1, v))}; return {...d, layers: next}; }); }

  // Tileset thumbnails for palette
  const tilesetThumbs = useMemo(()=>{
    if(!tileset) return [] as Array<{idx:number; sx:number; sy:number}>;
    const a: Array<{idx:number; sx:number; sy:number}> = [];
    for(let i=0;i<tileset.tileCount;i++){ const col=i%tileset.columns; const row=Math.floor(i/tileset.columns); const sx = tileset.margin + col*(tileset.tileW + tileset.spacing); const sy = tileset.margin + row*(tileset.tileH + tileset.spacing); a.push({ idx:i, sx, sy }); }
    return a;
  }, [tileset, showTools]);

  const curLocalTile = tileset ? (curGid - tileset.firstgid + 1) : 0;

  // Precompute non-empty tile indices for optional palette filtering
  const nonEmptyIdxSet = useMemo(()=>{
    if(!hideEmptyTiles) return null as Set<number>|null;
    const ts = tilesets[activeTileset]; const img = tilesetImgRef.current[activeTileset]; if(!ts || !img) return null;
    try{
      const off = document.createElement('canvas'); off.width = ts.imageW; off.height = ts.imageH; const ctx = off.getContext('2d'); if(!ctx) return null; ctx.imageSmoothingEnabled=false; ctx.drawImage(img, 0, 0);
      const set = new Set<number>();
      for(let i=0;i<ts.tileCount;i++){
        const col=i%ts.columns; const row=Math.floor(i/ts.columns); const sx = ts.margin + col*(ts.tileW + ts.spacing); const sy = ts.margin + row*(ts.tileH + ts.spacing);
        if(sx<0||sy<0||sx+ts.tileW>ts.imageW||sy+ts.tileH>ts.imageH) continue;
        const data = ctx.getImageData(sx, sy, ts.tileW, ts.tileH).data; let nonEmpty=false;
        for(let p=3; p<data.length; p+=4){ if(data[p]!==0){ nonEmpty=true; break; } }
        if(nonEmpty) set.add(i);
      }
      return set;
    } catch { return null; }
  }, [hideEmptyTiles, tilesets, activeTileset, showTools]);

  return (
    <div className={`hud-panel p-0 flex flex-col gap-3 ${showTools && dockTools ? '' : ''}`}>
      {/* Top Menu Bar */}
      <div className="flex items-center gap-3 bg-retro-panel border-b border-gray-700 p-2 sticky top-0 z-10">
        <div className="font-pixel text-[12px] text-retro-accent pr-2">Tilemap Generator</div>
        <Menu button={<span className="font-pixel text-[11px] uppercase">File</span>} align="left">
          <MenuItem onClick={()=> setMaps(prev=> [...prev, { id:`map${prev.length+1}`, name:`Map ${prev.length+1}`, w:32, h:24, tile:16, layers:[{ id:'layer1', name:'Layer 1', visible:true, locked:false, opacity:1, data: Array.from({length:24}, ()=> Array(32).fill(0)) }], activeLayer:0, tilesets:[], activeTileset:0, history:[], future:[] }])}>New Map</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={()=> importJsonRef.current?.click()}>Open JSON…</MenuItem>
          <MenuItem onClick={onImportTmjClick}>Open TMJ…</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={exportJSON}>Save JSON</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={exportPNG}>Export PNG</MenuItem>
          <MenuItem onClick={exportCSV}>Export CSV (active)</MenuItem>
          <MenuItem onClick={exportTMJ}>Export TMJ</MenuItem>
        </Menu>
        <Menu button={<span className="font-pixel text-[11px] uppercase">Edit</span>} align="left">
          <MenuItem onClick={undo}>Undo</MenuItem>
          <MenuItem onClick={redo}>Redo</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={doCopy}>Copy</MenuItem>
          <MenuItem onClick={doCut}>Cut</MenuItem>
          <MenuItem onClick={doPaste}>Paste</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={selectAll}>Select All</MenuItem>
          <MenuItem onClick={clearSelection}>Clear Selection</MenuItem>
        </Menu>
        <Menu button={<span className="font-pixel text-[11px] uppercase">View</span>} align="left">
          <MenuItem onClick={()=> setShowGrid(v=> !v)}>{showGrid? 'Hide Grid':'Show Grid'}</MenuItem>
          <MenuItem onClick={()=> setFloodMode(v=> !v)}>{floodMode? 'Disable Flood Fill':'Enable Flood Fill'}</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={()=> setZoom(z=> Math.max(0.5, Math.min(3, z+0.1)))}>Zoom In</MenuItem>
          <MenuItem onClick={()=> setZoom(z=> Math.max(0.5, Math.min(3, z-0.1)))}>Zoom Out</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={()=> setIsPanning(true)}>Start Pan Mode (Space)</MenuItem>
        </Menu>
        <Menu button={<span className="font-pixel text-[11px] uppercase">Tileset</span>} align="left">
          <MenuItem onClick={()=> importTilesetRef.current?.click()}>Import Tileset Image…</MenuItem>
          <MenuItem onClick={()=> updateActiveTileset({ tileW: tile, tileH: tile })}>Use Map Tile Size</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={()=> setShowTilesetGrid(v=> !v)}>{showTilesetGrid? 'Hide Grid Overlay':'Show Grid Overlay'}</MenuItem>
          <MenuItem onClick={()=> setHideEmptyTiles(v=> !v)}>{hideEmptyTiles? 'Show Empty Tiles':'Hide Empty Tiles'}</MenuItem>
        </Menu>
        <div className="flex-1" />
        <Button size="xs" variant="ghost" onClick={()=> setShowTools(true)} title="Open Tools">🧰 Tools</Button>
      </div>
  <div className="p-3">
        {/* Editor Area: full width */}
        <div className="flex flex-col gap-2 w-full">
          <Panel className="p-2 w-full">
            <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">
              <span className="flex-1">Editor</span>
              <div className="flex gap-1">
                <button className={`text-[10px] border px-2 ${tool==='brush'?'bg-retro-accent/20':''}`} onClick={()=> setTool('brush')}>Brush (B)</button>
                <button className={`text-[10px] border px-2 ${tool==='eraser'?'bg-retro-accent/20':''}`} onClick={()=> setTool('eraser')}>Eraser (E)</button>
                <button className={`text-[10px] border px-2 ${tool==='rect'?'bg-retro-accent/20':''}`} onClick={()=> setTool('rect')}>Rect (R)</button>
                <button className={`text-[10px] border px-2 ${tool==='line'?'bg-retro-accent/20':''}`} onClick={()=> setTool('line')}>Line (L)</button>
                <button className={`text-[10px] border px-2 ${tool==='select'?'bg-retro-accent/20':''}`} onClick={()=> setTool('select')}>Select (S)</button>
                <button className={`text-[10px] border px-2 ${tool==='pick'?'bg-retro-accent/20':''}`} onClick={()=> setTool('pick')}>Pick (I/Alt)</button>
              </div>
              <span className="opacity-60">{hover.x>=0 && `x:${hover.x}, y:${hover.y}`} • Layer: {layers[activeLayer]?.name||'-'} • Tile: #{curGid} • Flip: {(brushFlags&0x80000000)?'H':''}{(brushFlags&0x40000000)?'V':''}</span>
            </div>
            <div ref={editorWrapRef} className={`mt-2 overflow-auto ${isPanning?'cursor-grabbing':'cursor-crosshair'}`} onWheel={onWheel}>
              <canvas
                ref={canvasRef}
                className="bg-black/40 block max-w-none"
                style={{ width: Math.round(w*tile*zoom), height: Math.round(h*tile*zoom), maxWidth: 'none', imageRendering: 'pixelated' as any }}
                onMouseDown={onMouseDown}
                onMouseMove={onMouseMove}
                onMouseUp={onMouseUp}
                onMouseLeave={onMouseUp}
                onContextMenu={onContextMenu}
              />
            </div>
          </Panel>
          <div className="flex gap-2 text-[10px] font-pixel">
            <button className={`border px-2 ${brushFlags&0x80000000?'bg-retro-accent/20':''}`} title="Flip Horizontal (X)" onClick={()=> setBrushFlags(f=> f ^ 0x80000000)}>Flip H</button>
            <button className={`border px-2 ${brushFlags&0x40000000?'bg-retro-accent/20':''}`} title="Flip Vertical (Y)" onClick={()=> setBrushFlags(f=> f ^ 0x40000000)}>Flip V</button>
          </div>
        </div>
      </div>
      {/* Hidden inputs for file operations (global) */}
      <input ref={importJsonRef} type="file" accept="application/json" className="hidden" onChange={onImportChange} />
      <input ref={importTmjRef} type="file" accept="application/json" className="hidden" onChange={onImportTmjChange} />

      {/* Tools Drawer Panel (non-modal) */}
      {showTools && (
        <div className={`fixed left-0 top-0 bottom-0 z-40 ${dockTools ? '' : 'pointer-events-none'}`}>
          <div className={`h-full w-[320px] bg-gray-900 border-r border-gray-700 shadow-xl ${dockTools ? '' : 'pointer-events-auto'}`}>
            <div className="flex items-center justify-between p-2 border-b border-gray-700">
              <div className="uppercase text-[10px] opacity-70">Tools</div>
              <div className="flex items-center gap-1">
                <Button size="xs" variant={dockTools? 'accent2':'ghost'} onClick={()=> setDockTools(v=> !v)} title={dockTools? 'Undock':'Dock'}>{dockTools? 'Undock':'Dock'}</Button>
                <Button size="xs" variant="ghost" onClick={()=> setShowTools(false)}>Close</Button>
              </div>
            </div>
            <div className="p-2 overflow-auto h-full text-[10px] font-pixel">
              <Accordion key={`${activeMap}-${tilesets.length}-${activeTileset}`}>
                <AccordionSection title="Tilemaps" storageKey="tg-acc-maps">
                  <div className="flex flex-col gap-1 max-h-40 min-h-0 overflow-auto overflow-x-hidden pr-2 pb-2">
                    {maps.map((m, idx)=> (
                      <div key={m.id} className={`flex items-center gap-2 border border-gray-700 rounded bg-black/30 p-1 ${idx===activeMap?'outline outline-1 outline-retro-accent/50':''}`}>
                        <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 flex-1" value={m.name} onChange={e=> setMaps(prev=> prev.map((mm,ii)=> ii===idx? {...mm, name:e.target.value}: mm))} />
                        <button className="text-[10px] border px-2" onClick={()=> setActiveMap(idx)}>Set</button>
                        <button className="text-[10px] border px-2" onClick={()=> setMaps(prev=> [...prev, { ...m, id:`map${prev.length+1}`, name:`${m.name} Copy`, history:[], future:[] } ])}>Dup</button>
                        <button className="text-[10px] border px-2" onClick={()=> setMaps(prev=> (prev.length>1? prev.filter((_,ii)=> ii!==idx): prev))} disabled={maps.length<=1}>Del</button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-2"><Button size="xs" onClick={()=> setMaps(prev=> [...prev, { id:`map${prev.length+1}`, name:`Map ${prev.length+1}`, w:32, h:24, tile:16, layers:[{ id:'layer1', name:'Layer 1', visible:true, locked:false, opacity:1, data: Array.from({length:24}, ()=> Array(32).fill(0)) }], activeLayer:0, tilesets:[], activeTileset:0, history:[], future:[] }])}>+ Add Map</Button></div>
                </AccordionSection>

                <AccordionSection title="Map" storageKey="tg-acc-map">
                  <label className="flex flex-col gap-1"><span className="uppercase tracking-wide">Width ({w})</span><input type="range" min={8} max={256} value={w} onChange={e=> setW(parseInt(e.target.value))} /></label>
                  <label className="flex flex-col gap-1"><span className="uppercase tracking-wide">Height ({h})</span><input type="range" min={8} max={256} value={h} onChange={e=> setH(parseInt(e.target.value))} /></label>
                  <label className="flex flex-col gap-1"><span className="uppercase tracking-wide">Tile Size ({tile}px)</span><input type="range" min={8} max={64} value={tile} onChange={e=> setTile(parseInt(e.target.value))} /></label>
                  <label className="flex flex-col gap-1"><span className="uppercase tracking-wide">Zoom ({Math.round(zoom*100)}%)</span><input type="range" min={0.5} max={3} step={0.1} value={zoom} onChange={e=> setZoom(parseFloat(e.target.value))} /></label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={showGrid} onChange={e=> setShowGrid(e.target.checked)} /> Grid</label>
                </AccordionSection>

                <AccordionSection title="Layers" storageKey="tg-acc-layers">
                  <div className="flex flex-col gap-1 max-h-60 min-h-0 overflow-auto overflow-x-hidden pr-2 pb-3">
                    {layers.map((l, idx)=> (
                      <div key={l.id} className={`flex items-center gap-2 border border-gray-700 rounded bg-black/30 p-1 ${idx===activeLayer?'outline outline-1 outline-retro-accent/50':''}`}>
                        <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 flex-1" value={l.name} onChange={e=> renameLayer(idx, e.target.value)} />
                        <button className="text-[10px] border px-2" title={l.visible?'Hide':'Show'} onClick={()=> toggleVis(idx)}>{l.visible?'👁️':'🚫'}</button>
                        <button className="text-[10px] border px-2" title={l.locked?'Unlock':'Lock'} onClick={()=> toggleLock(idx)}>{l.locked?'🔓':'🔒'}</button>
                        <input type="range" min={0} max={1} step={0.05} value={l.opacity} onChange={e=> setOpacity(idx, parseFloat(e.target.value))} title="Opacity" />
                        <button className="text-[10px] border px-2" onClick={()=> moveLayer(idx, -1)}>↑</button>
                        <button className="text-[10px] border px-2" onClick={()=> moveLayer(idx, +1)}>↓</button>
                        <button className="text-[10px] border px-2" onClick={()=> setActiveLayer(idx)}>Set</button>
                        <button className="text-[10px] border px-2" onClick={()=> delLayer(idx)} disabled={layers.length<=1}>Del</button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2"><Button size="xs" onClick={addLayer}>+ Add Layer</Button></div>
                </AccordionSection>

                <AccordionSection title="Tilesets" storageKey="tg-acc-tilesets" right={<input ref={importTilesetRef} type="file" accept="image/*" onChange={onTilesetChange} /> }>
                  <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] opacity-70">Active:</span>
                        <select className="bg-retro-panel border border-gray-700 px-1 py-0.5 text-[10px]" value={activeTileset} onChange={e=> setActiveTilesetIdx(parseInt(e.target.value))}>
                          {tilesets.map((ts, i)=> (<option key={i} value={i}>{ts.name}</option>))}
                        </select>
                        <span className="text-[10px] opacity-70">{tileset?.columns}×{tileset?.rows} tiles</span>
                        <button className="border px-2 text-[10px]" title="Use map tile size" onClick={()=> updateActiveTileset({ tileW: tile, tileH: tile })}>Use map tile size</button>
                      </div>
                      {tileset && (
                        <div className="grid grid-cols-2 gap-2 text-[10px] mt-1">
                          <label className="flex items-center justify-between gap-2">
                            <span className="uppercase opacity-70">Tile W</span>
                            <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 w-20" type="number" min={1} value={tileset.tileW} onChange={(e)=> updateActiveTileset({ tileW: parseInt(e.target.value||'1', 10) })} />
                          </label>
                          <label className="flex items-center justify-between gap-2">
                            <span className="uppercase opacity-70">Tile H</span>
                            <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 w-20" type="number" min={1} value={tileset.tileH} onChange={(e)=> updateActiveTileset({ tileH: parseInt(e.target.value||'1', 10) })} />
                          </label>
                          <label className="flex items-center justify-between gap-2">
                            <span className="uppercase opacity-70">Margin</span>
                            <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 w-20" type="number" min={0} value={tileset.margin} onChange={(e)=> updateActiveTileset({ margin: parseInt(e.target.value||'0', 10) })} />
                          </label>
                          <label className="flex items-center justify-between gap-2">
                            <span className="uppercase opacity-70">Spacing</span>
                            <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 w-20" type="number" min={0} value={tileset.spacing} onChange={(e)=> updateActiveTileset({ spacing: parseInt(e.target.value||'0', 10) })} />
                          </label>
                        </div>
                      )}
                      {tileset && (
                        <div className="mt-2 border border-gray-800 bg-black/30 p-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] opacity-70">Tileset Preview</span>
                            <label className="text-[10px] flex items-center gap-1"><input type="checkbox" checked={showTilesetGrid} onChange={e=> setShowTilesetGrid(e.target.checked)} /> Grid</label>
                          </div>
                          <div className="max-h-48 overflow-auto">
                            <canvas ref={el=> { tilesetPreviewRef.current = el; requestAnimationFrame(()=> renderTilesetPreview()); }} style={{ imageRendering:'pixelated' }} />
                          </div>
                        </div>
                      )}
                      {tileset && (
                      <div className="grid grid-cols-8 gap-1 max-h-48 min-h-0 overflow-auto overflow-x-hidden border border-gray-800 p-1 bg-black/30 pr-2 pb-2">
                        {(hideEmptyTiles && nonEmptyIdxSet ? tilesetThumbs.filter(t=> nonEmptyIdxSet.has(t.idx)) : tilesetThumbs).map(t=> {
                          const scale = 32 / Math.max(1, tileset.tileW);
                          return (
                            <div
                              key={t.idx}
                              className={`w-8 h-8 border ${(curLocalTile-1)===t.idx?'border-retro-accent':'border-gray-700'} bg-black/50`}
                              onClick={()=> setCurGid(tileset.firstgid + t.idx)}
                              title={`#${t.idx+1}`}
                              style={{
                                backgroundImage: `url(${tileset.src})`,
                                backgroundPosition: `-${t.sx*scale}px -${t.sy*scale}px`,
                                backgroundSize: `${tileset.imageW*scale}px ${tileset.imageH*scale}px`,
                              }}
                            />
                          );
                        })}
                      </div>
                      )}
                      {tileset && (
                        <div className="flex items-center gap-2 text-[10px] mt-1">
                          <label className="flex items-center gap-1"><input type="checkbox" checked={hideEmptyTiles} onChange={e=> setHideEmptyTiles(e.target.checked)} /> Hide empty tiles</label>
                          <span className="opacity-60">{hideEmptyTiles && nonEmptyIdxSet ? `${nonEmptyIdxSet.size} / ${tileset.tileCount}` : `${tileset.tileCount}`} tiles</span>
                        </div>
                      )}
                      {tileset && (
                        <div className="mt-2">
                          <div className="uppercase opacity-70 mb-1">Tile Properties • #{curLocalTile}</div>
                          <TilePropertiesEditor tileset={tileset} curTile={curLocalTile} onChange={(newTs: TilesetMeta)=> setTilesets(tilesets.map((ts,i)=> i===activeTileset? newTs: ts))} />
                        </div>
                      )}
                    </div>
                </AccordionSection>
              </Accordion>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


type TilePropertiesEditorProps = { tileset: TilesetMeta; curTile: number; onChange: (ts: TilesetMeta)=> void };
function TilePropertiesEditor({ tileset, curTile, onChange }: TilePropertiesEditorProps){
  const props = (tileset.tileProps && tileset.tileProps[curTile]) ? [...tileset.tileProps[curTile]] : [];
  function update(newList: TileProp[]){
    const next: TilesetMeta = { ...tileset, tileProps: { ...(tileset.tileProps||{}) } };
    if(newList.length===0){ if(next.tileProps) { delete next.tileProps[curTile]; if(Object.keys(next.tileProps).length===0) next.tileProps = undefined; } }
    else { if(!next.tileProps) next.tileProps = {}; next.tileProps[curTile] = newList; }
    onChange(next);
  }
  function addProp(){
    const def: TileProp = { name: 'prop', type: 'string', value: '' };
    update([ ...props, def ]);
  }
  function removeProp(idx:number){ update(props.filter((_,i)=> i!==idx)); }
  function setName(idx:number, name:string){ const lst=[...props]; lst[idx]={...lst[idx], name}; update(lst); }
  function setType(idx:number, type: TileProp['type']){
    const lst=[...props]; let value:any = '';
    if(type==='int') value=0; else if(type==='float') value=0; else if(type==='bool') value=false; else if(type==='color') value='#ffffff';
    lst[idx]={...lst[idx], type, value}; update(lst);
  }
  function setValue(idx:number, raw:any){ const lst=[...props]; const t=lst[idx].type; let v:any = raw;
    if(t==='int'){ const n=parseInt(String(raw),10); v=Number.isFinite(n)? n:0; }
    else if(t==='float'){ const n=parseFloat(String(raw)); v=Number.isFinite(n)? n:0; }
    else if(t==='bool'){ v= !!raw; }
    lst[idx]={...lst[idx], value:v}; update(lst);
  }
  return (
    <div className="flex flex-col gap-1">
      {props.length===0 && (<div className="opacity-60 text-[10px]">No properties. Add one below.</div>)}
      {props.map((p, idx)=> (
        <div key={idx} className="flex items-center gap-2 text-[10px]">
          <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 w-28" value={p.name} onChange={e=> setName(idx, e.target.value)} placeholder="name" />
          <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={p.type} onChange={e=> setType(idx, e.target.value as TileProp['type'])}>
            <option value="string">string</option>
            <option value="int">int</option>
            <option value="float">float</option>
            <option value="bool">bool</option>
            <option value="color">color</option>
          </select>
          {p.type==='bool' ? (
            <label className="flex items-center gap-1"><input type="checkbox" checked={!!p.value} onChange={e=> setValue(idx, e.target.checked)} /> bool</label>
          ) : p.type==='color' ? (
            <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 w-28" value={p.value??''} onChange={e=> setValue(idx, e.target.value)} placeholder="#rrggbb or #aarrggbb" />
          ) : (
            <input className="bg-retro-panel border border-gray-700 px-1 py-0.5 flex-1" value={String(p.value??'')} onChange={e=> setValue(idx, e.target.value)} placeholder="value" />
          )}
          <button className="border px-2" onClick={()=> removeProp(idx)}>Del</button>
        </div>
      ))}
      <div>
        <button className="border px-2 text-[10px]" onClick={addProp}>+ Add Property</button>
      </div>
    </div>
  );
}
