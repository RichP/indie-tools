"use client";
import { useEffect, useState } from 'react';
import { getXP } from '@/lib/xp';
import { events } from '@/lib/events';

export default function TopXPBar(){
  const [xp,setXp]=useState(0);
  useEffect(()=>{
    setXp(getXP());
  const off = events.on('xp-update', ({ xp })=> setXp(xp));
  return ()=> off();
  },[]);
  const level=Math.floor(xp/100)+1;
  const current= xp % 100;
  return (
    <div className="w-full px-2 py-1 bg-gray-900/70 backdrop-blur sticky top-0 z-40 border-b border-gray-700">
      <div className="max-w-6xl mx-auto flex items-center gap-4">
        <div className="text-[10px] font-pixel tracking-wide text-retro-accent">LV {level}</div>
        <div className="flex-1 h-3 bg-gray-700 pixel-border overflow-hidden relative">
          <div className="h-full bg-gradient-to-r from-retro-accent to-retro-accent2 transition-all duration-500" style={{width: current+'%'}} />
          <div className="absolute inset-0 text-[9px] font-pixel flex items-center justify-center mix-blend-screen text-gray-900">{current} / 100 XP</div>
        </div>
      </div>
    </div>
  );
}
