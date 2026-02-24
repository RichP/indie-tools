"use client";
import React from 'react';
import Button from '@/components/ui/Button';

type Props = {
  left: number;
  top: number;
  weight: number;
  setWeight: (w:number)=> void;
  remove: ()=> void;
  close: ()=> void;
};

export default function EdgeEditor({ left, top, weight, setWeight, remove, close }: Props){
  return (
    <div className="absolute z-20 -translate-x-1/2 -translate-y-full" style={{ left, top }}
         onMouseLeave={close} onMouseEnter={()=>{}}>
      <div className="px-2 py-1 bg-black/80 text-[10px] font-pixel border border-gray-700 rounded min-w-[180px]" tabIndex={0}
           onKeyDown={ke=> {
             if(ke.key === 'Escape'){ ke.preventDefault(); close(); }
             else if(ke.key === 'ArrowLeft' || ke.key === 'ArrowDown'){ ke.preventDefault(); setWeight(Math.max(0, Math.round((weight - 0.1)*10)/10)); }
             else if(ke.key === 'ArrowRight' || ke.key === 'ArrowUp'){ ke.preventDefault(); setWeight(Math.min(2, Math.round((weight + 0.1)*10)/10)); }
           }}>
        <div className="flex items-center gap-2">
          <span className="opacity-70">Weight</span>
          <input type="range" min={0} max={2} step={0.1} value={weight} onChange={e=> setWeight(parseFloat(e.target.value||'1'))} />
          <input type="number" step={0.1} className="w-14 bg-retro-panel border border-gray-700 px-1 py-0.5" value={weight} onChange={e=> setWeight(parseFloat(e.target.value||'1'))} />
          <Button size="xs" onClick={remove}>Del</Button>
          <Button size="xs" variant="accent2" onClick={close}>×</Button>
        </div>
        <div className="mt-1 opacity-60">Esc to close, arrows to adjust.</div>
      </div>
    </div>
  );
}
