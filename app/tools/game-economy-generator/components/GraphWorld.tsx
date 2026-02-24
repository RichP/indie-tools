"use client";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EconEdge, EconNode, EconNodeType, NODE_H, NODE_W } from '../types';
import Button from '@/components/ui/Button';
import Minimap from './Minimap';

type GraphWorldProps = {
  nodes: EconNode[];
  edges: EconEdge[];
  snapToGrid: boolean;
  scale: number;
  pan: { x:number; y:number };
  setScale: (s:number)=> void;
  setPan: (p:{x:number;y:number})=> void;
  selected: string|null;
  setSelected: (id:string|null)=> void;
  onAddEdge: (from:string, to:string)=> void;
  onRemoveEdge: (id:string)=> void;
  onUpdateEdge: (id:string, weight:number)=> void;
  onMoveNode: (id:string, x:number, y:number)=> void;
  onEditNode: (id:string)=> void;
  onAddNodeAt?: (type:EconNodeType, x:number, y:number)=> string | void;
  onUpdateNode?: (id:string, patch: Partial<EconNode>)=> void;
  onAutoLayout?: ()=> void;
  gridSize: number;
  sources?: Set<string>;
  sinks?: Set<string>;
  bottlenecks?: Set<string>;
  hotEdges?: Set<string>;
  highlightNodes?: Set<string>;
  showContribLabels?: boolean;
  perNodeNet?: Record<string, { in:number; out:number, net:number }>;
  showHeatmap?: boolean;
  glowStrength?: number;
  showEdgeLabels?: boolean;
  history?: Array<{ t:number; stocks: Record<string, number> }>;
};

export default function GraphWorld(props: GraphWorldProps){
  const { nodes, edges, snapToGrid, scale, pan, setScale, setPan, selected, setSelected, onAddEdge, onRemoveEdge, onUpdateEdge, onMoveNode, onEditNode } = props;
  const containerRef = useRef<HTMLDivElement|null>(null);
  const svgRef = useRef<SVGSVGElement|null>(null);
  const [svgSize, setSvgSize] = useState<{w:number;h:number}>({ w: 0, h: 0 });
  const drag = useRef<{ id:string; dx:number; dy:number }|null>(null);
  const [hoverEdge, setHoverEdge] = useState<string|null>(null);
  const [pinnedEdge, setPinnedEdge] = useState<string|null>(null);
  const [draggingFrom, setDraggingFrom] = useState<string|null>(null);
  const [draggingPoint, setDraggingPoint] = useState<{x:number;y:number}|null>(null);
  const handleR = 6;
  const minimapDragRef = useRef(false);
  const [menu, setMenu] = useState<{ open:boolean; screenX:number; screenY:number; worldX:number; worldY:number } | null>(null);
  const [inlineEdit, setInlineEdit] = useState<{ id:string; field:'name'|'value'}|null>(null);

  const isPanningRef = useRef(false);
  const panStartRef = useRef<{ x:number; y:number; panX:number; panY:number }|null>(null);
  const spacePressedRef = useRef(false);

  useEffect(()=>{
    const el = containerRef.current; if(!el) return;
    const ro = new ResizeObserver(()=>{
      const rect = el.getBoundingClientRect();
      setSvgSize({ w: Math.max(1, Math.floor(rect.width)), h: Math.max(1, Math.floor(rect.height)) });
    });
    ro.observe(el);
    const rect = el.getBoundingClientRect(); setSvgSize({ w: Math.max(1, Math.floor(rect.width)), h: Math.max(1, Math.floor(rect.height)) });
    return ()=> ro.disconnect();
  }, []);

  const onNodeMouseDown = (e: React.MouseEvent, id: string)=>{
    if(spacePressedRef.current) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const node = nodes.find(n=> n.id===id); if(!rect || !node) return;
    const nodeScreenX = pan.x + node.x * scale;
    const nodeScreenY = pan.y + node.y * scale;
    drag.current = { id, dx: e.clientX - (rect.left + nodeScreenX), dy: e.clientY - (rect.top + nodeScreenY) };
    setSelected(id);
  };
  const onContainerMouseDown = (e: React.MouseEvent)=>{
    if(!containerRef.current) return;
    // Close context menu on any non-right click
    if(menu && e.button !== 2){ setMenu(null); }
    if(spacePressedRef.current || e.button === 1){
      e.preventDefault();
      const rect = containerRef.current.getBoundingClientRect();
      const cx = e.clientX - rect.left; const cy = e.clientY - rect.top;
      panStartRef.current = { x: cx, y: cy, panX: pan.x, panY: pan.y };
      isPanningRef.current = true;
    }
  };
  const onContextMenu = (e: React.MouseEvent)=>{
    if(!containerRef.current) return;
    e.preventDefault();
    const rect = containerRef.current.getBoundingClientRect();
    const sx = e.clientX - rect.left; const sy = e.clientY - rect.top;
    let wx = (sx - pan.x)/scale; let wy = (sy - pan.y)/scale;
    if(snapToGrid){ wx = Math.round(wx/props.gridSize)*props.gridSize; wy = Math.round(wy/props.gridSize)*props.gridSize; }
    setMenu({ open:true, screenX: sx, screenY: sy, worldX: wx, worldY: wy });
  };
  const onMouseMove = (e: React.MouseEvent)=>{
    if(!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if(isPanningRef.current && panStartRef.current){
      const cx = e.clientX - rect.left; const cy = e.clientY - rect.top;
      const s = panStartRef.current; setPan({ x: s.panX + (cx - s.x), y: s.panY + (cy - s.y) });
      return;
    }
    if(draggingFrom){ setDraggingPoint({ x: (e.clientX - rect.left - pan.x)/scale, y: (e.clientY - rect.top - pan.y)/scale }); }
    if(!drag.current) return;
    const screenX = e.clientX - rect.left - drag.current.dx;
    const screenY = e.clientY - rect.top - drag.current.dy;
    let x = (screenX - pan.x)/scale;
    let y = (screenY - pan.y)/scale;
    if(snapToGrid){ x = Math.round(x/props.gridSize)*props.gridSize; y = Math.round(y/props.gridSize)*props.gridSize; }
    const maxX = (rect.width - NODE_W*scale)/scale;
    const maxY = (rect.height - NODE_H*scale)/scale;
    const clampedX = Math.max(0, Math.min(x, maxX));
    const clampedY = Math.max(0, Math.min(y, maxY));
    onMoveNode(drag.current.id, clampedX, clampedY);
  };
  const onMouseUp = ()=>{
    drag.current = null;
    if(draggingFrom){ setDraggingFrom(null); setDraggingPoint(null); }
    isPanningRef.current = false; panStartRef.current = null;
  };
  const fitView = ()=>{
    const el = containerRef.current; if(!el || nodes.length===0) return;
    const minX = Math.min(...nodes.map(n=> n.x)); const minY = Math.min(...nodes.map(n=> n.y));
    const maxX = Math.max(...nodes.map(n=> n.x + NODE_W)); const maxY = Math.max(...nodes.map(n=> n.y + NODE_H));
    const contentW = Math.max(1, maxX - minX + 40); const contentH = Math.max(1, maxY - minY + 40);
    const cw = el.offsetWidth; const ch = el.offsetHeight;
    const s = Math.min(3, Math.max(0.25, Math.min(cw/contentW, ch/contentH)));
    setScale(s);
    setPan({ x: -minX*s + (cw - contentW*s)/2, y: -minY*s + (ch - contentH*s)/2 });
  };
  const onWheel = (e: React.WheelEvent)=>{
    if(!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if(e.ctrlKey || e.metaKey){
      e.preventDefault();
      const mx = e.clientX - rect.left; const my = e.clientY - rect.top;
      const wx = (mx - pan.x)/scale; const wy = (my - pan.y)/scale;
      const factor = Math.exp(-e.deltaY * 0.001);
      const nextScale = Math.min(3, Math.max(0.25, scale * factor));
      setScale(nextScale);
      setPan({ x: mx - wx * nextScale, y: my - wy * nextScale });
    } else {
      // Let the page scroll normally; do not pan with the wheel.
    }
  };
  useEffect(()=>{
    const down = (e: KeyboardEvent)=>{ if(e.code==='Space'){ spacePressedRef.current = true; e.preventDefault(); } };
    const up = (e: KeyboardEvent)=>{ if(e.code==='Space'){ spacePressedRef.current = false; e.preventDefault(); } };
    window.addEventListener('keydown', down, { capture: true });
    window.addEventListener('keyup', up, { capture: true });
    return ()=>{ window.removeEventListener('keydown', down, { capture: true } as any); window.removeEventListener('keyup', up, { capture: true } as any); };
  }, []);

  return (
    <div
      ref={containerRef}
      onWheel={onWheel}
      onMouseDown={onContainerMouseDown}
  onContextMenu={onContextMenu}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={()=> { isPanningRef.current=false; panStartRef.current=null; setHoverEdge(null); }}
      className={`relative w-full h-[560px] md:h-[640px] border border-gray-700 overflow-hidden bg-[linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[length:${props.gridSize}px_${props.gridSize}px] ${isPanningRef.current? 'cursor-grabbing' : (spacePressedRef.current? 'cursor-grab' : '')}`}
    >
      <div style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`, transformOrigin: '0 0' }} className="absolute inset-0">
        {nodes.map(n=> {
          const isSel = selected===n.id;
          const isSource = props.sources?.has(n.id);
          const isSink = props.sinks?.has(n.id);
          const isBottleneck = props.bottlenecks?.has(n.id);
          const isHighlight = props.highlightNodes?.has(n.id);
          const baseText = 'text-gray-200';
  const colors = (()=>{
    if(n.type==='income') return { fill: n.color||'rgba(34,197,94,0.15)', stroke: '#22c55e', text: 'text-green-300' };
    if(n.type==='expense') return { fill: n.color||'rgba(239,68,68,0.15)', stroke: '#ef4444', text: 'text-red-300' };
    if(n.type==='modifier') return { fill: n.color||'rgba(147,51,234,0.12)', stroke: '#a78bfa', text: 'text-purple-300' };
    if(n.type==='process') return { fill: n.color||'rgba(96,165,250,0.15)', stroke: '#60a5fa', text: 'text-blue-300' };
    return { fill: n.color||'rgba(234,179,8,0.12)', stroke: '#f59e0b', text: 'text-yellow-300' };
      })();
          const strokeEmph = isHighlight? 3 : isBottleneck? 3 : (isSel? 2 : 1);
      const glow = isSource? '0 0 12px rgba(34,197,94,0.5)' : isSink? '0 0 12px rgba(239,68,68,0.5)' : undefined;
          const net = props.perNodeNet?.[n.id]?.net || 0;
          const maxAbsNet = Math.max(1, ...nodes.map(nn=> Math.abs(props.perNodeNet?.[nn.id]?.net || 0)));
          const intensity = Math.min(1, Math.abs(net) / maxAbsNet);
          return (
            <div
              key={n.id}
        className={`group absolute z-10 cursor-move select-none ${isSel? '':'opacity-100'}`}
              style={{ left:n.x, top:n.y, width: NODE_W, height: NODE_H }}
              onMouseDown={(e)=> onNodeMouseDown(e, n.id)}
              onDoubleClick={(e)=> { e.stopPropagation(); onEditNode(n.id); }}
              title={
                `${n.type.toUpperCase()}\n${n.name}\nValue: ${n.value}${n.type==='expense'?` / ${n.freq??1}t`:''}${n.type==='modifier'?`\n${n.modKind||'percent'}${n.k?` k=${n.k}`:''}`:''}`
              }
            >
              {props.showHeatmap && (
                <div className="absolute -inset-3 rounded" style={{ boxShadow: `0 0 ${24*(props.glowStrength||1)}px ${12*intensity*(props.glowStrength||1)}px ${net>=0? 'rgba(34,197,94,0.35)':'rgba(239,68,68,0.35)'}` }} />
              )}
              <svg width={NODE_W} height={NODE_H} className="absolute inset-0">
                {n.type==='modifier' && (
          <polygon points={`${NODE_W/2},2 ${NODE_W-2},${NODE_H/2} ${NODE_W/2},${NODE_H-2} 2,${NODE_H/2}`} fill={colors.fill} stroke={colors.stroke} strokeWidth={strokeEmph} filter={glow? 'url(#nodeGlow)':''} />
                )}
                {n.type==='stock' && (
          <ellipse cx={NODE_W/2} cy={NODE_H/2} rx={(NODE_H/2)-4} ry={(NODE_H/2)-4} fill={colors.fill} stroke={colors.stroke} strokeWidth={strokeEmph} />
                )}
                {n.type==='expense' && (
          <polygon points={`8,${NODE_H/2} ${NODE_W/4},4 ${(NODE_W*3)/4},4 ${NODE_W-8},${NODE_H/2} ${(NODE_W*3)/4},${NODE_H-4} ${NODE_W/4},${NODE_H-4}`} fill={colors.fill} stroke={colors.stroke} strokeWidth={strokeEmph} />
                )}
        {n.type==='income' && (
          <rect x={2} y={4} width={NODE_W-4} height={NODE_H-8} rx={8} ry={8} fill={colors.fill} stroke={colors.stroke} strokeWidth={strokeEmph} />
                )}
        {n.type==='process' && (
      <rect x={6} y={6} width={NODE_W-12} height={NODE_H-12} rx={6} ry={6} fill={colors.fill} stroke={colors.stroke} strokeWidth={strokeEmph} />
        )}
              </svg>
              <div className={`absolute inset-0 px-2 py-1 text-[10px] font-pixel ${n.type==='income'?colors.text: n.type==='expense'?colors.text: baseText}`}>
                <div className="opacity-70">{n.type.toUpperCase()}</div>
                <div className="truncate" title={n.name}
                     onMouseDown={(e)=> e.stopPropagation()}
                     onClick={(e)=> { e.stopPropagation(); setInlineEdit({ id:n.id, field:'name' }); }}>
                  {inlineEdit?.id===n.id && inlineEdit.field==='name' ? (
                    <input
                      autoFocus
                      defaultValue={n.name}
                      onBlur={(e)=> { props.onUpdateNode?.(n.id, { name: e.target.value || n.name }); setInlineEdit(null); }}
                      onKeyDown={(e)=> {
                        if(e.key==='Enter'){ const v=(e.target as HTMLInputElement).value; props.onUpdateNode?.(n.id, { name: v || n.name }); setInlineEdit(null); }
                        if(e.key==='Escape'){ setInlineEdit(null); }
                      }}
                      className="w-full bg-black/50 border border-gray-700 px-1 py-0.5"
                    />
                  ) : n.name}
                </div>
                <div className="opacity-70" onMouseDown={(e)=> e.stopPropagation()} onClick={(e)=> { e.stopPropagation(); setInlineEdit({ id:n.id, field:'value' }); }}>
                  {inlineEdit?.id===n.id && inlineEdit.field==='value' ? (
                    <input
                      autoFocus
                      type="number"
                      step={n.type==='modifier'? 0.01 : 1}
                      defaultValue={n.type==='modifier'? (n.value*100).toString() : n.value}
                      onBlur={(e)=> {
                        const raw = parseFloat(e.target.value || '0');
                        const next = isNaN(raw)? n.value : (n.type==='modifier'? raw/100 : Math.max(0, raw));
                        props.onUpdateNode?.(n.id, { value: next }); setInlineEdit(null);
                      }}
                      onKeyDown={(e)=> {
                        if(e.key==='Enter'){
                          const raw = parseFloat((e.target as HTMLInputElement).value || '0');
                          const next = isNaN(raw)? n.value : (n.type==='modifier'? raw/100 : Math.max(0, raw));
                          props.onUpdateNode?.(n.id, { value: next }); setInlineEdit(null);
                        }
                        if(e.key==='Escape'){ setInlineEdit(null); }
                      }}
                      className="w-20 bg-black/50 border border-gray-700 px-1 py-0.5"
                    />
                  ) : (
                    <>
                      {n.type==='modifier' ? `${(n.value*100).toFixed(2)}%` : n.value}
                      {n.type==='expense' && (<> / {n.freq??1}t</>)}
                    </>
                  )}
                </div>
                {props.showContribLabels && props.perNodeNet && (
                  <div className={`mt-0.5 ${((props.perNodeNet[n.id]?.net||0)>=0)?'text-green-300':'text-red-300'}`}>net {(props.perNodeNet[n.id]?.net||0).toFixed(2)}/t</div>
                )}
              </div>
              {/* Stock sparkline */}
              {n.type==='stock' && props.history && props.history.length>1 && (
                (()=>{
                  const w=42, h=12; const pad=2;
                  const series = props.history.slice(-30).map(hh=> hh.stocks[n.id] ?? 0);
                  const min = Math.min(...series), max = Math.max(...series);
                  const range = Math.max(1e-6, max-min);
                  const pts = series.map((v,i)=> {
                    const x = (i/(series.length-1||1))*(w-pad*2)+pad;
                    const y = h - (((v-min)/range)*(h-pad*2)+pad);
                    return `${x},${y}`;
                  }).join(' ');
                  return (
                    <svg width={w} height={h} className="absolute bottom-1 right-1 opacity-80">
                      <polyline points={pts} fill="none" stroke="#93c5fd" strokeWidth={1} />
                    </svg>
                  );
                })()
              )}
              <div className="absolute -top-3 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button size="xs" variant="ghost" onMouseDown={(e)=> e.stopPropagation()} onClick={(e)=> { e.stopPropagation(); onEditNode(n.id); }}>⚙️</Button>
              </div>
              <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2">
                <div title="Input" onMouseUp={(e)=> { e.stopPropagation(); if(draggingFrom && draggingFrom!==n.id){ onAddEdge(draggingFrom, n.id); setDraggingFrom(null); setDraggingPoint(null);} }} onMouseDown={(e)=> { e.stopPropagation(); }} className="h-3 w-3 rounded-full bg-gray-500 border border-gray-300 cursor-crosshair"></div>
              </div>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2">
                <div title="Output" onMouseDown={(e)=> {
                  e.stopPropagation(); e.preventDefault();
                  if(!containerRef.current) return; const rect = containerRef.current.getBoundingClientRect();
                  setDraggingFrom(n.id);
                  setDraggingPoint({ x: (e.clientX - rect.left - pan.x)/scale, y: (e.clientY - rect.top - pan.y)/scale });
                }} className="h-3 w-3 rounded-full bg-retro-accent border border-gray-300 cursor-crosshair"></div>
              </div>
            </div>
          );
        })}
        <svg ref={svgRef} className="absolute inset-0 z-0" width={svgSize.w} height={svgSize.h} viewBox={`0 0 ${svgSize.w} ${svgSize.h}`} preserveAspectRatio="none">
          {(()=>{
            const labelBucketCount: Record<string, number> = {};
            return edges.map(e=> {
            const a = nodes.find(n=> n.id===e.from); const b = nodes.find(n=> n.id===e.to); if(!a||!b) return null;
            const ax=a.x+NODE_W+handleR, ay=a.y+NODE_H/2, bx=b.x-handleR, by=b.y+NODE_H/2;
            const c1x = ax+40, c1y = ay, c2x = bx-40, c2y = by;
            const mid = { x: ((ax + 3*c1x + 3*c2x + bx)/8), y: ((ay + 3*c1y + 3*c2y + by)/8) };
      const hovered = (hoverEdge === e.id) || (pinnedEdge === e.id);
            const isHot = props.hotEdges?.has(e.id);
            const strokeColor = hovered ? '#a78bfa' : isHot ? '#f59e0b' : '#4fa9f6';
            const strokeWidth = hovered ? 2.5 : isHot ? 2.5 : 1.5;
              const key = `${Math.round(mid.x/12)}_${Math.round(mid.y/12)}`;
              const idx = (labelBucketCount[key]||0); labelBucketCount[key] = idx+1;
              const yOff = idx*10;
              const xOff = (idx%2===0? -1 : 1) * (idx>0? 6 : 0);
            return (
              <g key={e.id}>
                <path className="pointer-events-none" d={`M ${ax} ${ay} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${bx} ${by}`} stroke={strokeColor} strokeWidth={strokeWidth} fill="none" />
                <polygon points={`${bx},${by} ${bx-6},${by-3} ${bx-6},${by+3}`} fill="#4fa9f6" />
                <path d={`M ${ax} ${ay} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${bx} ${by}`} stroke="rgba(0,0,0,0)" strokeWidth={12} fill="none" style={{ pointerEvents:'stroke' }}
                  onMouseEnter={()=> { setHoverEdge(e.id); }}
                />
        {(hovered || props.showContribLabels || props.showEdgeLabels) && (
                  <text x={mid.x + xOff} y={mid.y - 8 - yOff} textAnchor="middle" fontSize="10" fill="#e5e7eb" stroke="#111827" strokeWidth={0.5} style={{ paintOrder:'stroke' }}>
                    x{(e.weight).toFixed(2)}
                  </text>
                )}
                {(e.label && (hovered || props.showEdgeLabels)) && (
                  <text x={mid.x + xOff} y={mid.y + 10 + yOff} textAnchor="middle" fontSize="10" fill="#f59e0b" stroke="#111827" strokeWidth={0.5} style={{ paintOrder:'stroke' }}>{e.label}</text>
                )}
              </g>
            );
            });
          })()}
        </svg>
      </div>
  <Minimap nodes={nodes} edges={edges} svgWidth={svgSize.w} svgHeight={svgSize.h} container={containerRef.current} scale={scale} pan={pan} setScale={setScale} setPan={setPan} />
    {menu?.open && (
        <div
          className="absolute z-30 bg-black/90 border border-gray-700 rounded text-[10px] font-pixel shadow-lg"
          style={{ left: menu.screenX, top: menu.screenY }}
          onMouseDown={(e)=> e.stopPropagation()}
        >
      <button className="block w-full text-left px-2 py-1 hover:bg-white/10" onClick={()=> { props.onAutoLayout?.(); setMenu(null); }}>Auto layout</button>
      <button className="block w-full text-left px-2 py-1 hover:bg-white/10" onClick={()=> { fitView(); setMenu(null); }}>Fit</button>
      <div className="my-1 border-t border-gray-700" />
          {(['income','stock','expense','modifier','process'] as EconNodeType[]).map(t=> (
            <div key={t} className="flex flex-col">
              <button
                className="block w-full text-left px-2 py-1 hover:bg-white/10"
                onClick={()=> {
                  const newId = props.onAddNodeAt?.(t, menu.worldX, menu.worldY);
                  if(newId && props.selected){ props.onAddEdge(props.selected, newId); }
                  setMenu(null);
                }}
              >
                Add {t} here{props.selected? ' (from selected)':''}
              </button>
              {props.selected && (
                <button
                  className="block w-full text-left px-2 py-1 hover:bg-white/10"
                  onClick={()=> {
                    const newId = props.onAddNodeAt?.(t, menu.worldX, menu.worldY);
                    if(newId && props.selected){ props.onAddEdge(newId, props.selected); }
                    setMenu(null);
                  }}
                >
                  Add {t} → selected
                </button>
              )}
            </div>
          ))}
          <div className="px-2 py-1 text-[9px] opacity-60 border-t border-gray-700">
            Right-click to open • Esc to close{props.selected ? ` • Will connect from: ${(nodes.find(n=> n.id===props.selected)?.name)||props.selected}` : ''}
          </div>
        </div>
      )}
    </div>
  );
}
