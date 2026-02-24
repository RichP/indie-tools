"use client";
import React, { useEffect, useRef, useState } from 'react';

export default function Menu({
  button,
  children,
  align = 'right',
  className,
}: {
  button: React.ReactNode;
  children: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!ref.current) return;
      if (!ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  return (
    <div ref={ref} className={`relative ${className ?? ''}`}>
      <button type="button" onClick={() => setOpen(o => !o)}>{button}</button>
      {open && (
        <div className={`absolute mt-2 z-50 min-w-[220px] bg-retro-panel border border-gray-700 shadow-xl ${align==='right'?'right-0':'left-0'}`}>
          <div className="py-1 text-[11px] font-pixel">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

export function MenuItem({ onClick, children }: { onClick?: () => void; children: React.ReactNode }){
  return (
    <button className="w-full text-left px-3 py-1 hover:bg-black/30" onClick={onClick}>{children}</button>
  );
}

export function MenuSeparator(){
  return <div className="my-1 border-t border-gray-700"/>;
}
