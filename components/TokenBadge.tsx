"use client";
import { useEffect, useState } from 'react';
import { getPrestige } from '@/lib/gamification';
import { events } from '@/lib/events';

export default function TokenBadge(){
  const [tokens,setTokens]=useState(0);
  useEffect(()=>{
    setTokens(getPrestige().tokens);
    const off = events.on('prestige', ({ tokens })=> setTokens(tokens));
    return ()=> off();
  },[]);
  if(tokens<=0) return null;
  return (
    <div className="flex items-center gap-1 px-2 py-1 bg-retro-panel border border-gray-700 font-pixel text-[10px] rounded shadow">
      <span role="img" aria-label="token">🪙</span>
      <span>{tokens}</span>
    </div>
  );
}
