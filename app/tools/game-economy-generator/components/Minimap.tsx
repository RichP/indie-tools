"use client";
import React, { useRef } from 'react';
import Button from '@/components/ui/Button';
import { EconEdge, EconNode, NODE_H, NODE_W } from '../types';

type Props = {
  nodes: EconNode[];
  edges: EconEdge[];
  svgWidth: number;
  svgHeight: number;
  container: HTMLDivElement|null;
  scale: number;
  pan: {x:number;y:number};
  setScale: (s:number)=> void;
  setPan: (p:{x:number;y:number})=> void;
};

export default function Minimap({ nodes, edges, svgWidth, svgHeight, container, scale, pan, setScale, setPan }: Props){
  const dragging = useRef(false);
  const W = 160, H = 120;
  return (
    <div className="absolute right-4" style={{ bottom: '80px', zIndex: 50, background: 'rgba(31,41,55,0.8)', borderRadius: '0.5rem', boxShadow: '0 2px 8px rgba(0,0,0,0.2)', padding: '0.5rem', border: '1px solid #374151', width: W }}>
      <svg width={W} height={H} style={{ display: 'block', cursor:'crosshair' }}
           onMouseDown={()=> { dragging.current=true; }}
           onMouseUp={()=> { dragging.current=false; }}
           onMouseLeave={()=> { dragging.current=false; }}
           onMouseMove={(e)=> {
             if(!container) return;
             const rect = (e.target as SVGElement).getBoundingClientRect();
             const mx = e.clientX - rect.left; const my = e.clientY - rect.top;
             if(!dragging.current && e.buttons!==1) return;
             const denomW = Math.max(1, svgWidth);
             const denomH = Math.max(1, svgHeight);
             const targetX = (mx/W)*denomW;
             const targetY = (my/H)*denomH;
             const viewW = (container.offsetWidth/Math.max(0.001, scale));
             const viewH = (container.offsetHeight/Math.max(0.001, scale));
             setPan({ x: -targetX + viewW/2, y: -targetY + viewH/2 });
           }}
      >
        {edges.map(e => {
          const a = nodes.find(n => n.id === e.from); const b = nodes.find(n => n.id === e.to);
          if (!a || !b) return null;
          const sx = W / Math.max(1, svgWidth); const sy = H / Math.max(1, svgHeight);
          const ax = (a.x + NODE_W / 2) * sx; const ay = (a.y + NODE_H / 2) * sy;
          const bx = (b.x + NODE_W / 2) * sx; const by = (b.y + NODE_H / 2) * sy;
          return <line key={e.id} x1={ax} y1={ay} x2={bx} y2={by} stroke="#4fa9f6" strokeWidth={1} />;
        })}
        {nodes.map(n => {
          const sx = W / Math.max(1, svgWidth); const sy = H / Math.max(1, svgHeight);
          const x = (n.x + NODE_W / 2) * sx; const y = (n.y + NODE_H / 2) * sy;
          return <circle key={n.id} cx={x} cy={y} r={6} fill={n.color || '#4fa9f6'} stroke="#222" strokeWidth={1} />;
        })}
        {(() => {
          let w = 1, h = 1; if (container) { w = Math.max(1, container.offsetWidth); h = Math.max(1, container.offsetHeight); }
          const denomW = Math.max(1, svgWidth); const denomH = Math.max(1, svgHeight);
          return (
            <rect x={(-pan.x * W) / denomW} y={(-pan.y * H) / denomH}
                  width={(w / Math.max(0.001, scale)) * W / denomW}
                  height={(h / Math.max(0.001, scale)) * H / denomH}
                  fill="none" stroke="#f59e0b" strokeWidth={2} />
          );
        })()}
      </svg>
      <div className="flex items-center gap-2 mt-1">
        <input type="range" min={0.25} max={3} step={0.05} value={scale} onChange={(e)=> setScale(parseFloat(e.target.value))} className="w-24" />
        <Button size="xs" onClick={()=>{
          if(!container || nodes.length===0) return;
          const minX = Math.min(...nodes.map(n=> n.x)); const minY = Math.min(...nodes.map(n=> n.y));
          const maxX = Math.max(...nodes.map(n=> n.x + NODE_W)); const maxY = Math.max(...nodes.map(n=> n.y + NODE_H));
          const contentW = Math.max(1, maxX - minX + 40); const contentH = Math.max(1, maxY - minY + 40);
          const cw = container.offsetWidth; const ch = container.offsetHeight;
          const s = Math.min(3, Math.max(0.25, Math.min(cw/contentW, ch/contentH)));
          setScale(s);
          setPan({ x: -minX*s + (cw - contentW*s)/2, y: -minY*s + (ch - contentH*s)/2 });
        }}>Fit</Button>
      </div>
    </div>
  );
}
