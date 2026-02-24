"use client";
import React from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import { EconNode, EconNodeType } from '../types';

type Props = {
  nodes: EconNode[];
  selected: string|null;
  addNode: (t:EconNodeType)=> void;
  setNodes: (updater: (prev:EconNode[])=>EconNode[])=> void;
  removeNode: (id:string)=> void;
  className?: string;
};

export default function ParametersPanel({ nodes, selected, addNode, setNodes, removeNode, className }: Props){
  return (
    <Panel className={className || '' + ' p-2'}>
      <div className="uppercase opacity-70">Parameters</div>
      <div className="flex gap-2 flex-wrap my-2">
        <Button size="sm" onClick={()=> addNode('income')}>+ Income</Button>
        <Button size="sm" onClick={()=> addNode('stock')}>+ Stock</Button>
        <Button size="sm" onClick={()=> addNode('expense')}>+ Expense</Button>
        <Button size="sm" onClick={()=> addNode('modifier')}>+ Modifier</Button>
      </div>
      {nodes.map(n=> (
        <div key={n.id} className={`grid grid-cols-12 gap-2 items-center border border-gray-700 p-2 ${selected===n.id? 'bg-black/40':''}`}>
          <select value={n.type} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, type: e.target.value as EconNodeType }: x))} className="col-span-4 bg-retro-panel border border-gray-700 px-1 py-0.5">
            <option value="income">Income</option>
            <option value="stock">Stock</option>
            <option value="expense">Expense</option>
            <option value="modifier">Modifier</option>
          </select>
          <input className="col-span-5 bg-retro-panel border border-gray-700 px-1 py-0.5 min-w-0" placeholder="Name" value={n.name} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, name:e.target.value }: x))} />
          <input type="number" className="col-span-2 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.value} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, value: parseFloat(e.target.value||'0') }: x))} />
          <div className="col-span-1 flex justify-end"><Button size="xs" onClick={()=> removeNode(n.id)}>Del</Button></div>
          <input type="color" value={n.color||'#ffffff'} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, color:e.target.value }: x))} className="col-span-1 w-6 h-6 border border-gray-700" title="Node color" />
          {n.type==='expense' && (
            <div className="col-span-12"><label className="flex items-center justify-between gap-2"><span className="opacity-70">Frequency (ticks)</span><input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.freq??1} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, freq: parseInt(e.target.value||'1') }: x))} /></label></div>
          )}
          {n.type==='modifier' && (
            <div className="col-span-12 grid grid-cols-12 gap-2">
              <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70">Kind</span>
                <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.modKind||'percent'} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, modKind: e.target.value as any }: x))}>
                  <option value="percent">Percent</option>
                  <option value="diminish">Diminish</option>
                </select>
              </label>
              {(n.modKind||'percent')==='diminish' && (
                <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70">K</span><input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.k??1} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, k: parseFloat(e.target.value||'1') }: x))} /></label>
              )}
            </div>
          )}
        </div>
      ))}
    </Panel>
  );
}
