"use client";
import { useEffect, useState } from 'react';
import { achievements, loadUnlocked, saveUnlocked } from '@/lib/achievements';
import { addXP, getXP } from '@/lib/xp';
import { events } from '@/lib/events';

interface Earned { id:string; name:string; description:string; }

export default function AchievementLayer(){
  const [queue,setQueue]=useState<Earned[]>([]);
  const [unlocked,setUnlocked]=useState<Set<string>>(new Set());
  useEffect(()=>{ setUnlocked(loadUnlocked()); },[]);
  useEffect(()=>{
    const h=(e:Event)=>{
      if(typeof window==='undefined') return;
      const detail=(e as CustomEvent).detail || {}; // xp, delta
      const useRaw=localStorage.getItem('igdth_tool_uses');
      let uses:Record<string,number>={}; try { uses = useRaw? JSON.parse(useRaw):{}; } catch{}
      achievements.forEach(a=>{
        if(!unlocked.has(a.id) && a.condition({ xp: detail.xp, delta: detail.delta, uses })){
          unlocked.add(a.id);
          saveUnlocked(unlocked);
          setUnlocked(new Set(unlocked));
          setQueue(q=> [...q, { id:a.id, name:a.name, description:a.description }]);
          if(a.xpReward>0){
            // grant reward silently but still emits xp-update (chained achievements possible)
            addXP({ tool: 'achievement:'+a.id, amount: a.xpReward });
          }
        }
      });
    };
  const off = events.on('xp-update', (detail)=> h({ detail } as any));
  return ()=> off();
  },[unlocked]);
  useEffect(()=>{
    if(queue.length>0){
      const t=setTimeout(()=> setQueue(q=> q.slice(1)), 3000);
      return ()=> clearTimeout(t);
    }
  },[queue]);
  return (
    <div className="fixed bottom-4 left-4 flex flex-col gap-2 z-50 pointer-events-none">
      {queue.map(a=> (
        <div key={a.id} className="px-3 py-2 bg-retro-accent2 text-white font-pixel text-[10px] pixel-border animate-fadeIn shadow">
          ACHIEVEMENT: {a.name}
        </div>
      ))}
    </div>
  );
}
