"use client";
import { useEffect, useState } from 'react';
import { ensureDailyQuests, getPrestige, unlockSkill, getSkills, canPrestige, doPrestige, ensureDailyQuests as refresh, type QuestInstance } from '@/lib/gamification';
import { events } from '@/lib/events';
import { addXP } from '@/lib/xp';
import dynamic from 'next/dynamic';
const SkillTreeGraph = dynamic(()=> import('./SkillTreeGraph'), { ssr:false });

export default function QuestsPanel(){
  const [open,setOpen]=useState(false);
  const [quests,setQuests]=useState<QuestInstance[]>([]);
  const [tokens,setTokens]=useState(0);
  const [skills,setSkills]=useState<string[]>([]);
  useEffect(()=>{
    const qs = ensureDailyQuests(); setQuests(qs.daily);
    const p = getPrestige(); setTokens(p.tokens);
    setSkills(getSkills().unlocked);
    const offQ = events.on('quest-update', ({ daily })=> setQuests([...daily]));
    const offQC = events.on('quest-complete', ()=> {/* already updated by quest-update */});
    const offP = events.on('prestige', ({ tokens })=> { setTokens(tokens); });
    const offS = events.on('skill-unlock', ({ id })=> setSkills(s=> [...s, id]));
    return ()=> { offQ(); offQC(); offP(); offS(); };
  },[]);

  function prestige(){ if(doPrestige()){ addXP({ tool:'prestige', amount:0 }); } }
  function unlock(id:string){ if(unlockSkill(id)){ /* xp granted inside */ } }

  return (
    <div className="fixed bottom-4 right-4 z-40">
      <button onClick={()=> setOpen(o=> !o)} className="px-3 py-2 bg-retro-accent text-black font-pixel text-[10px]">{open? 'Close' : 'Quests'}</button>
      {open && (
        <div className="mt-2 w-80 max-h-[70vh] overflow-y-auto p-3 bg-retro-panel border border-gray-700 flex flex-col gap-4 text-[10px] font-pixel">
          <div className="flex items-center justify-between">
            <h2 className="text-retro-accent flex items-center gap-1">📝 Daily Quests</h2>
            <button onClick={()=> { const qs=ensureDailyQuests(); setQuests(qs.daily); }} className="text-[9px] underline">Refresh</button>
          </div>
          <ul className="flex flex-col gap-2">
            {quests.map(q=>{
              const pct = Math.min(100, Math.floor(q.progress / q.target * 100));
              return (
                <li key={q.id} className="p-2 bg-black/30 border border-gray-700">
                  <div className="flex justify-between mb-1"><span>{q.name}</span><span>{pct}%</span></div>
                  <div className="h-2 bg-gray-800 relative">
                    <div className={`h-full ${q.done? 'bg-retro-accent2':'bg-retro-accent'}`} style={{ width: pct+'%' }} />
                  </div>
                  <div className="mt-1 text-[9px] flex justify-between"><span>{q.desc}</span><span>+{q.rewardXP} XP</span></div>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-gray-700 pt-2">
            <h3 className="text-retro-accent mb-1 flex items-center gap-1">🌟 Prestige</h3>
            <div className="flex items-center gap-2"><span>Tokens: {tokens}</span>{canPrestige() && <button onClick={prestige} className="px-2 py-1 bg-retro-accent2 text-black">Prestige</button>}</div>
          </div>
          <div className="border-t border-gray-700 pt-2">
            <h3 className="text-retro-accent mb-2 flex items-center gap-1">🧬 Skill Tree</h3>
            <SkillTreeGraph />
          </div>
        </div>
      )}
    </div>
  );
}
