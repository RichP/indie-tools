"use client";
import { useEffect, useState } from 'react';
import { achievements, loadUnlocked } from '@/lib/achievements';
import { events } from '@/lib/events';

export default function AchievementsPanel(){
  const [open,setOpen]=useState(false);
  const [unlocked,setUnlocked]=useState<Set<string>>(new Set());
  useEffect(()=>{ setUnlocked(loadUnlocked());
    const h=()=> setUnlocked(loadUnlocked());
  const off = events.on('xp-update', h as any);
  return ()=> off();
  },[]);
  const unlockedCount = achievements.filter(a=> unlocked.has(a.id)).length;
  return (
    <div className="fixed right-4 bottom-4 z-40">
      <button onClick={()=> setOpen(o=> !o)} className="font-pixel text-[10px] px-3 py-2 bg-retro-panel border border-gray-700 hover:border-retro-accent transition-colors">
        {open? 'Close Achievements' : `Achievements (${unlockedCount}/${achievements.length})`}
      </button>
      {open && (
        <div className="mt-2 w-80 max-h-[60vh] overflow-y-auto hud-panel p-3 flex flex-col gap-2 bg-retro-panel/95 backdrop-blur">
          <h2 className="font-pixel text-retro-accent text-[11px] tracking-wide">Achievements</h2>
          <ul className="flex flex-col gap-2">
            {achievements.map(a=>{
              const isUnlocked = unlocked.has(a.id);
              return (
                <li key={a.id} className={`p-2 border text-[10px] font-pixel flex flex-col gap-1 ${isUnlocked? 'border-retro-accent bg-gray-800/70' : 'border-gray-700 bg-gray-900/40 opacity-70'}`}>
                  <div className="flex justify-between items-center">
                    <span>{a.name}</span>
                    <span className="text-[9px] text-gray-400">{isUnlocked? 'Unlocked' : `${a.xpReward} XP`}</span>
                  </div>
                  <p className="text-[9px] leading-snug text-gray-400">{a.description}</p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
