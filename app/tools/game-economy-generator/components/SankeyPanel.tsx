"use client";
import React from 'react';
import Panel from '@/components/ui/Panel';
import { EconEdge, EconNode } from '../types';

type Props = {
  nodes: EconNode[];
  edges: EconEdge[];
  perEdge: Record<string, number>;
};

export default function SankeyPanel({ nodes, edges, perEdge }: Props){
  const width = 720; const height = 280; const pad = 24;
  const stocks = nodes.filter(n=> n.type==='stock');
  const incomes = nodes.filter(n=> n.type==='income');
  const expenses = nodes.filter(n=> n.type==='expense');
  const rowY = { income: pad+40, stock: height/2, expense: height - pad - 40 } as const;
  const colX = (idx:number, total:number)=> pad + (idx+1) * (width - 2*pad) / (total+1);

  const nodePos: Record<string, {x:number;y:number}> = {};
  incomes.forEach((n,i)=> { nodePos[n.id] = { x: colX(i, Math.max(1,incomes.length)), y: rowY.income }; });
  stocks.forEach((n,i)=> { nodePos[n.id] = { x: colX(i, Math.max(1,stocks.length)), y: rowY.stock }; });
  expenses.forEach((n,i)=> { nodePos[n.id] = { x: colX(i, Math.max(1,expenses.length)), y: rowY.expense }; });

  const maxFlow = Math.max(1, ...Object.values(perEdge||{}));
  const scaleW = (v:number)=> 2 + 10 * (v/maxFlow);

  return (
    <Panel className="p-2">
      <div className="uppercase text-[10px] opacity-70 mb-2">Sankey (per-tick throughput)</div>
      <svg width={width} height={height} className="block w-full max-w-full">
        {/* Links */}
        {edges.map(e=>{
          const a = nodePos[e.from]; const b = nodePos[e.to]; const w = Math.abs(perEdge[e.id]||0);
          if(!a||!b||w<=0) return null;
          const thickness = scaleW(w);
          const c1x = a.x; const c1y = (a.y + b.y)/2; const c2x = b.x; const c2y = (a.y + b.y)/2;
          return (
            <g key={e.id}>
              <path d={`M ${a.x} ${a.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`} stroke="#60a5fa" strokeWidth={thickness} fill="none" opacity={0.9} />
            </g>
          );
        })}
        {/* Nodes */}
        {[...incomes, ...stocks, ...expenses].map(n=>{
          const p = nodePos[n.id]; if(!p) return null;
          return (
            <g key={n.id}>
              <circle cx={p.x} cy={p.y} r={8} fill={n.type==='income'? '#22c55e' : n.type==='expense'? '#ef4444' : '#f59e0b'} stroke="#111827" strokeWidth={1.5} />
              <text x={p.x} y={p.y-12} textAnchor="middle" fontSize={10} fill="#e5e7eb">{n.name}</text>
            </g>
          );
        })}
      </svg>
    </Panel>
  );
}
