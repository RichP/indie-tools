"use client";
import { useEffect, useState, useMemo, useCallback } from 'react';
import { skillTree, getSkills, unlockSkill, getPrestige } from '@/lib/gamification';
import { events } from '@/lib/events';

interface PositionedNode {
  id:string; name:string; desc:string; cost:number; requires?:string[]; depth:number; x:number; y:number; unlockable:boolean; unlocked:boolean;
}

export default function SkillTreeGraph(){
  const [unlocked,setUnlocked]=useState<string[]>([]);
  const [tokens,setTokens]=useState(0);

  useEffect(()=>{
    setUnlocked(getSkills().unlocked);
    setTokens(getPrestige().tokens);
    const offS = events.on('skill-unlock', ({ id })=> setUnlocked(u=> u.includes(id)? u:[...u,id]));
    const offP = events.on('prestige', ({ tokens })=> setTokens(tokens));
    return ()=> { offS(); offP(); };
  },[]);

  const { layout, maxDepth } = useMemo(()=>{
    const depthMap:Record<string, number> = {};
    const computeDepth = (id:string):number => {
      if(depthMap[id] != null) return depthMap[id];
      const node = skillTree.find(n=> n.id===id); if(!node) return 0;
      if(!node.requires || !node.requires.length){ depthMap[id]=0; return 0; }
      const d = Math.max(...node.requires.map(r=> computeDepth(r)))+1; depthMap[id]=d; return d;
    };
    skillTree.forEach(n=> computeDepth(n.id));
    const maxDepthLocal = Math.max(0, ...Object.values(depthMap));
    const columns:Record<number, PositionedNode[]> = {};
    for(const n of skillTree){
      const depth = depthMap[n.id];
      const unlockable = (!n.requires || n.requires.every(r=> unlocked.includes(r)));
      const pn:PositionedNode = { ...n, depth, x:0,y:0, unlockable, unlocked: unlocked.includes(n.id) };
      (columns[depth] ||= []).push(pn);
    }
    const colWidth = 140; const rowHeight = 90;
    Object.entries(columns).forEach(([d, nodes])=>{
      nodes.forEach((node, i)=>{
        node.x = parseInt(d)*colWidth;
        node.y = i*rowHeight;
      });
    });
    return { layout: Object.values(columns).flat(), maxDepth: maxDepthLocal };
  },[unlocked]);

  const width = (maxDepth+1)*140;
  const height = Math.max(160, (layout.reduce((m,n)=> Math.max(m,n.y),0)+100));

  const byId = Object.fromEntries(layout.map(n=> [n.id,n]));

  const handleUnlock = useCallback((id:string)=>{ unlockSkill(id); },[]);

  return (
    <div className="flex flex-col gap-2">
      <div className="text-[9px] opacity-70">Tokens: {tokens}</div>
      <div className="relative overflow-auto border border-gray-700 bg-black/30" style={{ maxHeight: 300 }} aria-label="Skill Tree Graph">
        <svg width={width} height={height} className="block">
          {layout.map(n=> n.requires?.map(req=> {
            const from = byId[req]; if(!from) return null;
            const x1 = from.x + 60; const y1 = from.y + 30;
            const x2 = n.x + 20; const y2 = n.y + 30;
            const unlockedEdge = n.unlocked;
            return <path key={n.id+':'+req} d={`M${x1},${y1} C ${(x1+x2)/2},${y1} ${(x1+x2)/2},${y2} ${x2},${y2}`} stroke={unlockedEdge? 'var(--retro-accent2, #34d399)':'var(--retro-accent, #f5d742)'} strokeWidth={unlockedEdge? 3:2} fill="none" strokeDasharray={unlockedEdge? undefined:'4 4'} />;
          }))}
          {layout.map(n=> {
            const bg = n.unlocked? 'var(--retro-accent2, #34d399)' : n.unlockable? 'var(--retro-accent, #f5d742)' : '#555';
            const textColor = n.unlocked || n.unlockable ? '#000':'#ccc';
            return (
              <g key={n.id} transform={`translate(${n.x},${n.y})`}>
                <rect rx={6} ry={6} x={0} y={0} width={120} height={60} fill={bg} opacity={n.unlocked?1: n.unlockable? 0.95:0.5} stroke={n.unlocked? 'var(--retro-accent2, #34d399)': 'var(--retro-accent, #f5d742)'} strokeWidth={2} />
                <text x={60} y={18} textAnchor="middle" fontSize={10} fontFamily="monospace" fill={textColor} style={{ fontWeight:'bold' }}>{n.name}</text>
                <text x={60} y={34} textAnchor="middle" fontSize={8} fontFamily="monospace" fill={textColor}>{n.unlocked? 'Unlocked': ('Cost '+n.cost)}</text>
                {!n.unlocked && n.unlockable && tokens>=n.cost && (
                  <g className="cursor-pointer" onClick={()=> handleUnlock(n.id)}>
                    <rect x={28} y={40} width={64} height={16} rx={3} ry={3} fill="#000" opacity={0.85} />
                    <text x={60} y={52} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="var(--retro-accent, #f5d742)">Unlock</text>
                  </g>
                )}
                {!n.unlocked && (!n.unlockable || tokens < n.cost) && (
                  <text x={60} y={52} textAnchor="middle" fontSize={8} fontFamily="monospace" fill={textColor}>{tokens < n.cost? 'Need '+(n.cost - tokens): 'Locked'}</text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="text-[8px] opacity-50">Tip: Ctrl/Cmd+scroll inside graph to pan horizontally (native scroll). Short trees auto-resize.</div>
    </div>
  );
}
