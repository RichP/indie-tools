"use client";
import { useEffect, useState } from 'react';
import { getStreak } from '@/lib/gamification';
import { events } from '@/lib/events';

export default function StreakBadge(){
  const [count,setCount]=useState(0);
  const [bonus,setBonus]=useState(0);
  useEffect(()=>{
    const s = getStreak(); setCount(s.count);
    const off1 = events.on('streak-update', ({ streak, bonus })=>{ setCount(streak); setBonus(bonus); });
    return ()=> { off1(); };
  },[]);
  if(count===0) return null;
  return (
    <div className="flex items-center gap-2 px-3 py-1 bg-retro-panel border border-gray-700 font-pixel text-[10px] rounded">
      <span>🔥 {count}d Streak</span>
      <span className="text-retro-accent2">+{bonus} XP</span>
    </div>
  );
}
