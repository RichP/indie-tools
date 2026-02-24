"use client";
import React from 'react';
import Button from '@/components/ui/Button';
import { EconNode, EconNodeType, NODE_W } from '../types';

type Props = {
  node: EconNode;
  left: number;
  top: number;
  setNodes: (updater: (prev:EconNode[])=>EconNode[])=> void;
  removeNode: (id:string)=> void;
  close: ()=> void;
};

export default function NodeEditor({ node: n, left, top, setNodes, removeNode, close }: Props){
  return (
    <div className="absolute z-30 -translate-x-1/2 -translate-y-full" style={{ left, top }}
         onMouseDown={e=> e.stopPropagation()} onMouseUp={e=> e.stopPropagation()}>
      <div className="px-2 py-1 bg-black/80 text-[10px] font-pixel border border-gray-700 rounded min-w-[240px]" tabIndex={0}
           onKeyDown={ke=> { if(ke.key==='Escape'){ ke.preventDefault(); close(); } }}>
        <div className="grid grid-cols-12 gap-2 items-center">
          <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70">Type</span>
            <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.type} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, type: e.target.value as EconNodeType }: x))}>
              <option value="income">Income</option>
              <option value="stock">Stock</option>
              <option value="expense">Expense</option>
              <option value="modifier">Modifier</option>
              <option value="process">Process</option>
            </select>
          </label>
          <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70">Name</span>
            <input className="w-28 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.name} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, name:e.target.value }: x))} />
          </label>
          <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70">Value</span>
            <input type="number" className="w-24 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.value}
                   onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, value: parseFloat(e.target.value||'0') }: x))} />
          </label>
          {n.type==='expense' && (
            <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70 flex items-center gap-1">Freq (t)
              <span title="Triggers the expense every N ticks. For example, value=30 and Freq=10 subtracts 30 every 10 ticks (≈3/t on average)." className="cursor-help">?</span>
            </span>
              <input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.freq??1}
                     onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, freq: parseInt(e.target.value||'1') }: x))} />
            </label>
          )}
          {(n.type==='modifier' || n.type==='process') && (
            <>
              {n.type==='modifier' && (
              <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70 flex items-center gap-1">Kind <span title="Percent: adds directly to target cost (%). Diminish: percent effect decays over time: eff=value/(1+k*t)." className="cursor-help">?</span></span>
                <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.modKind||'percent'} onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, modKind: e.target.value as any }: x))}>
                  <option value="percent">Percent</option>
                  <option value="diminish">Diminish</option>
                </select>
              </label>)}
              {n.type==='modifier' && (n.modKind||'percent')==='diminish' && (
                <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70 flex items-center gap-1">K <span title="Diminish rate: larger K decays faster. Effective percent = value/(1 + K * t)." className="cursor-help">?</span></span>
                  <input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.k??1}
                         onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, k: parseFloat(e.target.value||'1') }: x))} />
                </label>
              )}
              {n.type==='process' && (
                <>
                  <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70 flex items-center gap-1">Freq (t) <span title="Process triggers every N ticks (like batching)." className="cursor-help">?</span></span>
                    <input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.freq??1}
                           onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, freq: parseInt(e.target.value||'1') }: x))} />
                  </label>
                  <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70 flex items-center gap-1">In/Batch <span title="Units needed from each input per batch (multiplied by edge weight)." className="cursor-help">?</span></span>
                    <input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.inNeed??1}
                           onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, inNeed: parseFloat(e.target.value||'1') }: x))} />
                  </label>
                  <label className="col-span-6 flex items-center justify-between gap-2"><span className="opacity-70 flex items-center gap-1">Out/Batch <span title="Units produced to each output per batch (multiplied by edge weight)." className="cursor-help">?</span></span>
                    <input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={n.outGive??1}
                           onChange={e=> setNodes(arr=> arr.map(x=> x.id===n.id? { ...x, outGive: parseFloat(e.target.value||'1') }: x))} />
                  </label>
                </>
              )}
            </>
          )}
          <div className="col-span-12 flex justify-end gap-2 mt-1">
            <Button size="xs" variant="danger" onClick={()=> { removeNode(n.id); close(); }}>Delete</Button>
            <Button size="xs" variant="accent2" onClick={close}>Close</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
