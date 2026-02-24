"use client";
import { useState } from 'react';

export default function InfoPopover({ label, children }: { label: string; children: React.ReactNode }){
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center gap-1 align-middle">
      <button
        type="button"
        aria-label={`${label} info`}
        className="w-4 h-4 rounded-full border border-gray-600 text-[10px] leading-3 flex items-center justify-center bg-black/40"
        onClick={()=> setOpen(o=> !o)}
        onBlur={()=> setOpen(false)}
        title={label}
      >
        ?
      </button>
      {open && (
        <span className="absolute z-20 -left-1 top-5 min-w-[220px] max-w-[320px] bg-black/90 border border-gray-700 text-[10px] p-2 text-gray-100 shadow-xl">
          {children}
        </span>
      )}
    </span>
  );
}
