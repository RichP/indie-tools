import React, { useEffect, useState } from 'react';

export function AccordionSection({
  title,
  initialOpen = true,
  children,
  right,
  className,
  storageKey,
}: {
  title: string;
  initialOpen?: boolean;
  children: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
  storageKey?: string;
}) {
  const [open, setOpen] = useState(initialOpen);
  useEffect(()=>{
    if(!storageKey || typeof window==='undefined') return;
    try{
      const v = localStorage.getItem(storageKey);
      if(v==='1' || v==='0') setOpen(v==='1');
    }catch{}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);
  useEffect(()=>{
    if(!storageKey || typeof window==='undefined') return;
    try{ localStorage.setItem(storageKey, open? '1':'0'); }catch{}
  }, [open, storageKey]);
  return (
    <div className={`border border-gray-800 ${className ?? ''}`}>
      <button
        type="button"
        className="w-full flex items-center gap-2 px-2 py-1 text-[10px] font-pixel bg-black/30"
        onClick={() => setOpen(o => !o)}
      >
        <span className="opacity-70 uppercase flex-1 text-left">{title}</span>
        {right}
        <span className="opacity-60">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="p-2">{children}</div>}
    </div>
  );
}

export default function Accordion({ children, className }: { children: React.ReactNode; className?: string }){
  return <div className={`flex flex-col gap-2 ${className ?? ''}`}>{children}</div>;
}
