import React from 'react';

type Tab = { id: string; label: string };

export default function Tabs({ value, tabs, onChange, className }: { value: string; tabs: Tab[]; onChange: (id: string) => void; className?: string }){
  return (
    <div className={className ?? ''}>
      <div className="flex gap-1 border-b border-gray-800">
        {tabs.map(t => (
          <button
            key={t.id}
            className={`px-3 py-1 text-[10px] font-pixel uppercase border border-b-0 ${
              value === t.id ? 'bg-retro-panel text-retro-accent border-gray-700' : 'bg-black/20 text-gray-300 border-transparent hover:bg-black/30'
            }`}
            onClick={() => onChange(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
