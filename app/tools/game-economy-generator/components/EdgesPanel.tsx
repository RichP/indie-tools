"use client";
import React from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import { EconEdge, EconNode } from '../types';

type Props = {
  nodes: EconNode[];
  edges: EconEdge[];
  setEdges: (updater: (prev:EconEdge[])=>EconEdge[])=> void;
  removeEdge: (id:string)=> void;
  className?: string;
};

export default function EdgesPanel({ nodes, edges, setEdges, removeEdge, className }: Props){
  return (
    <Panel className={className || '' + ' p-2'}>
      <div className="uppercase opacity-70">Edges</div>
      <div className="text-[10px] font-mono opacity-70">{edges.length} edges</div>
      {edges.map(e=> (
        <div key={e.id} className="grid grid-cols-12 gap-2 items-center border border-gray-700 p-2">
          <select value={e.from} onChange={ev=> setEdges(arr=> arr.map(x=> x.id===e.id? { ...x, from: ev.target.value }: x))} className="col-span-5 bg-retro-panel border border-gray-700 px-1 py-0.5">
            {nodes.map(n=> <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
          <span className="col-span-1 text-center">→</span>
          <select value={e.to} onChange={ev=> setEdges(arr=> arr.map(x=> x.id===e.id? { ...x, to: ev.target.value }: x))} className="col-span-5 bg-retro-panel border border-gray-700 px-1 py-0.5">
            {nodes.map(n=> <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
          <input type="text" value={e.label||''} onChange={ev=> setEdges(arr=> arr.map(x=> x.id===e.id? { ...x, label: ev.target.value }: x))} className="col-span-4 bg-retro-panel border border-gray-700 px-1 py-0.5" placeholder="Label" />
          <div className="col-span-1 flex items-center justify-end gap-2">
            <input type="number" step={0.1} className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" value={e.weight} onChange={ev=> setEdges(arr=> arr.map(x=> x.id===e.id? { ...x, weight: parseFloat(ev.target.value||'1') }: x))} />
            <Button size="xs" onClick={()=> removeEdge(e.id)}>Del</Button>
          </div>
        </div>
      ))}
    </Panel>
  );
}
