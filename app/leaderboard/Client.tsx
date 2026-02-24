"use client";
import { useEffect, useMemo, useState } from 'react';
import { getXP } from '@/lib/xp';
import { events } from '@/lib/events';
import { motion } from 'framer-motion';

interface Entry { id:string; name:string; avatar?:string; xp:number; country?:string; }

function generateMock(baseXP:number): Entry[] {
  const names = ['PixelSmith','ShaderQueen','RetroRogue','BitWizard','LoopKnight','AtlasFox','SpriteLancer','NoiseEngineer'];
  return names.map((n,i)=>({ id:String(i), name:n, xp: Math.max(50, Math.round(baseXP * (0.4 + Math.random()*1.2))) + i*37 }));
}

export default function Client(){
  const [userXP,setUserXP] = useState(0);
  const [entries,setEntries] = useState<Entry[]>([]);
  const [sortMode,setSortMode] = useState<'xp'|'name'>('xp');
  const [lastXP,setLastXP] = useState(0);
  const [delta,setDelta] = useState<number|null>(null);

  // load xp and seed
  useEffect(()=>{
    const current = getXP();
    setUserXP(current);
    const stored = localStorage.getItem('igdth_leaderboard');
    if(stored){
      try { setEntries(JSON.parse(stored)); } catch {}
    } else {
      const list = generateMock(current || 200);
      localStorage.setItem('igdth_leaderboard', JSON.stringify(list));
      setEntries(list);
    }
    const off = events.on('xp-update', ({ xp })=> {
      setLastXP(prev=> { setDelta(xp - prev); setTimeout(()=> setDelta(null), 1500); return xp; });
      setUserXP(xp);
    });
    return ()=> off();
  },[]);

  // incorporate user as dynamic entry (not persisted yet)
  const rows = useMemo(()=>{
  const user: Entry = { id:'you', name:'You', xp:userXP };
    const base = [...entries.filter(e=> e.id!=='you'), user];
    const sorted = [...base].sort((a,b)=> sortMode==='xp' ? b.xp - a.xp : a.name.localeCompare(b.name));
    return sorted.map((e,i)=> ({ rank:i+1, ...e }));
  },[entries, userXP, sortMode]);

  return (
    <div className="hud-panel p-4 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-pixel text-retro-accent text-sm">Leaderboard</h1>
          <div className="text-[10px] text-gray-400 font-mono">Your XP: {userXP}{delta!==null && delta!==0 && (
            <span className={`ml-2 ${delta>0?'text-green-400':'text-red-400'}`}>{delta>0?'+':''}{delta}</span>
          )}</div>
          <div className="flex gap-2 text-[9px] font-pixel">
            <span className="px-2 py-0.5 bg-gray-800 border border-gray-600 rounded">Beginner</span>
            {userXP>=200 && <span className="px-2 py-0.5 bg-retro-accent text-black border border-gray-700 rounded">Adventurer</span>}
            {userXP>=500 && <span className="px-2 py-0.5 bg-retro-accent2 text-black border border-gray-700 rounded">Champion</span>}
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-pixel">
          <label className="flex items-center gap-1">Sort:
            <select value={sortMode} onChange={(e)=> setSortMode(e.target.value as any)} className="bg-retro-panel border border-gray-600 px-2 py-1 text-[10px]">
              <option value="xp">XP</option>
              <option value="name">Name</option>
            </select>
          </label>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px] font-mono">
          <thead>
            <tr className="text-retro-accent2">
              <th className="py-2 pr-4">#</th>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">XP</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r=> (
              <motion.tr key={r.id}
                initial={{ opacity:0, y:6 }}
                animate={{ opacity:1, y:0 }}
                transition={{ duration:0.25 }}
                className={r.id==='you'? 'bg-gray-800/50 font-bold text-retro-accent' : ''}
              >
                <td className="py-1 pr-4">{r.rank}</td>
                <td className="py-1 pr-4">{r.name}</td>
                <td className="py-1 pr-4">{r.xp}</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
  <p className="text-[10px] text-gray-400 leading-snug">This is a local mock leaderboard. Badges unlock at 0 / 200 / 500 XP. Future versions will enable global sync & achievements.</p>
    </div>
  );
}
