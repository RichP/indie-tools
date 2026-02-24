"use client";
import React, { useMemo, useRef, useState } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import type { Tier, Recipe } from '../types';

type GNode = { key:string; itemId:string; tier:string; name:string; depth:number };
type GEdge = { from:string; to:string };

type Props = {
  title?: string;
  nodes: GNode[];
  edges: GEdge[];
  edgeRates: Map<string, number>;
  target: string;
  targetTier: string;
  tiers: Tier[];
  altObjective: 'priority'|'fastest'|'cheapest';
  altLocks: Record<string, string>;
  setAltLocks: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  getRecipeFor: (itemId: string, tierId: string) => Recipe | undefined;
  getCandidatesFor: (itemId: string, tierId: string) => Recipe[];
  onJumpToRecipes: (filterName: string) => void;
  onSetTarget?: (itemId: string, tierId: string) => void;
};

export default function GraphPanel({
  title = 'Graph (beta)',
  nodes,
  edges,
  edgeRates,
  target,
  targetTier,
  tiers,
  altObjective,
  altLocks,
  setAltLocks,
  getRecipeFor,
  getCandidatesFor,
  onJumpToRecipes,
  onSetTarget,
}: Props){
  const graphWrapRef = useRef<HTMLDivElement>(null);
  const [nodeHover, setNodeHover] = useState<null | { x:number; y:number; text:string }>(null);
  const [selectedNode, setSelectedNode] = useState<null | { itemId:string; tier:string; name:string }>(null);
  const [showAlternates, setShowAlternates] = useState(false);
  const [zoom, setZoom] = useState(1);

  const layout = useMemo(()=>{
    const marginX=24, marginY=16, colW=170, rowH=26;
    const cols = (nodes.reduce((m,n)=> Math.max(m, n.depth), 0) + 1) || 1;
    const byCol: Record<number, typeof nodes> = {} as any;
    nodes.forEach(n=> { (byCol[n.depth] ||= []).push(n); });
    Object.values(byCol).forEach(arr=> arr.sort((a,b)=> a.name.localeCompare(b.name)));
    const maxRows = Math.max(1, ...Object.values(byCol).map(arr=> arr.length));
    const height = marginY*2 + maxRows*rowH;
    const width = marginX*2 + cols*colW;
    const pos = new Map<string, {x:number;y:number}>();
    for(let c=0;c<cols;c++){
      const arr = byCol[c]||[];
      arr.forEach((n, i)=>{ pos.set(n.key, { x: marginX + c*colW, y: marginY + i*rowH }); });
    }
    return { width, height, pos };
  }, [nodes]);

  const strokeFor = (k:string)=>{
    const r = edgeRates.get(k) || 0;
    const perMin = r; // already per-minute
    return Math.max(1, Math.log2(1+perMin));
  };

  return (
    <Panel className="p-2">
      <div className="uppercase text-[10px] opacity-70">{title}</div>
      {(() => {
        const targetNode = nodes.find(n=> n.key===`${target}@${targetTier}`);
        const targetName = targetNode?.name || target;
        const tierName = tiers.find(t=> t.id===targetTier)?.name || targetTier;
        const lockKey = `${target}@${targetTier}`;
        const isLocked = altLocks[lockKey]!=null;
        const cur = getRecipeFor(target, targetTier);
        const reason = isLocked ? `Locked to ${cur?.name || cur?.id || ''}` : `Objective: ${altObjective}`;
        return (
          <>
            <div className="text-[10px] font-pixel opacity-80">Target: {targetName} ({tierName})</div>
            <div className="text-[10px] font-pixel opacity-70">Why this path? {reason}</div>
          </>
        );
      })()}
      <div className="text-[10px] font-pixel opacity-70">Shows the dependency chain for the current Target, using the currently selected alternates (influenced by Locks, Objective, and optional tags). Click nodes to view or lock alternates. Edge thickness reflects flow rate.</div>
      <div className="mt-1 flex items-center gap-2 text-[10px] font-pixel">
        <label className="flex items-center gap-1"><input type="checkbox" checked={showAlternates} onChange={e=> setShowAlternates(e.target.checked)} />Show alternates</label>
        <div className="ml-auto flex items-center gap-1">
          <button className="text-[10px] border px-2" onClick={()=> setZoom(z=> Math.max(0.5, z-0.1))}>-</button>
          <span className="opacity-70 w-10 text-center">{Math.round(zoom*100)}%</span>
          <button className="text-[10px] border px-2" onClick={()=> setZoom(z=> Math.min(2, z+0.1))}>+</button>
          <button className="text-[10px] border px-2" onClick={()=> setZoom(1)}>Reset</button>
        </div>
      </div>
      <div ref={graphWrapRef} className="mt-2 relative">
        <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="w-full border border-gray-800 bg-black/20" style={{ transform: `scale(${zoom})`, transformOrigin:'top left' }}>
          {edges.map((e, i)=>{
            const a = layout.pos.get(e.from), b = layout.pos.get(e.to);
            if(!a||!b) return null;
            const k = `${e.from}->${e.to}`;
            return <line key={i} x1={a.x+80} y1={a.y+6} x2={b.x} y2={b.y+6} stroke="#7dd3fc" strokeOpacity="0.6" strokeWidth={strokeFor(k)} />;
          })}
          {/* alternates overlay moved after nodes for visibility */}
          {nodes.map((n)=>{
            const p = layout.pos.get(n.key)!;
            const isTarget = n.key===`${target}@${targetTier}`;
            const lockKey = `${n.itemId}@${n.tier}`;
            const isLocked = altLocks[lockKey]!=null;
            const cur = getRecipeFor(n.itemId, n.tier);
            const candidates = getCandidatesFor(n.itemId, n.tier).slice(0,4);
            return (
              <g
                key={n.key}
                className="node-group"
                onMouseEnter={(e)=>{
                  const rect = graphWrapRef.current?.getBoundingClientRect();
                  const text = `Current: ${(cur?.name||cur?.id||'—')}` + (candidates.length? `\nCandidates: ${candidates.map(c=> c.name||c.id).join(', ')}`:'');
                  if(rect){ setNodeHover({ x: e.clientX - rect.left + 8, y: e.clientY - rect.top + 8, text }); }
                }}
                onMouseMove={(e)=>{
                  const rect = graphWrapRef.current?.getBoundingClientRect();
                  if(rect && nodeHover){ setNodeHover({ ...nodeHover, x: e.clientX - rect.left + 8, y: e.clientY - rect.top + 8 }); }
                }}
                onMouseLeave={()=> setNodeHover(null)}
              >
                <rect x={p.x-2} y={p.y-4} width={150} height={20} fill={isTarget? '#1f2937':'#111827'} stroke="#374151" onClick={()=> setSelectedNode({ itemId: n.itemId, tier: n.tier, name: n.name })}>
                  <title>{`Current: ${(cur?.name||cur?.id||'—')}\nCandidates: ${candidates.map(c=> c.name||c.id).join(', ')}`}</title>
                </rect>
                <text x={p.x+4} y={p.y+10} fontSize="10" fill="#e5e7eb">{n.name} <tspan fill="#9ca3af">({tiers.find(t=> t.id===n.tier)?.name||n.tier})</tspan></text>
                <g className="node-hover-toggle">
                  <rect x={p.x+150-18} y={p.y-4} width={18} height={20} fill="#0b1220" stroke="#374151" onClick={()=> {
                    if(isLocked){ setAltLocks(prev=> { const { [lockKey]:_, ...rest } = prev; return rest; }); } else { const cur2 = getRecipeFor(n.itemId, n.tier); if(cur2) setAltLocks(prev=> ({ ...prev, [lockKey]: cur2.id })); }
                  }} />
                  <text x={p.x+150-14} y={p.y+10} fontSize="10" fill={isLocked? '#fca5a5':'#9ca3af'} className="pointer-events-none">{isLocked? '🔓':'🔒'}</text>
                </g>
              </g>
            );
          })}
          {showAlternates && nodes.map((n)=>{
            const cur = getRecipeFor(n.itemId, n.tier);
            const alts = getCandidatesFor(n.itemId, n.tier).filter(c=> c.id!==cur?.id);
            const from = layout.pos.get(n.key);
            if(!from || alts.length===0) return null;
            return alts.slice(0,3).map((alt, idx)=>{
              const x1 = from.x+150, y1 = from.y+10; // start just outside node right edge
              const x2 = x1 + 50 + idx*14, y2 = y1 - 16 - idx*8;
              return <line key={`${n.key}-alt-${alt.id}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fbbf24" strokeDasharray="4,3" strokeOpacity="0.9" strokeWidth={1} style={{ pointerEvents:'none' }} />;
            });
          })}
          {showAlternates && nodes.map((n)=>{
            const cur = getRecipeFor(n.itemId, n.tier);
            const altCount = Math.max(0, getCandidatesFor(n.itemId, n.tier).filter(c=> c.id!==cur?.id).length);
            const p = layout.pos.get(n.key);
            if(!p || altCount===0) return null;
            return (
              <g key={`${n.key}-altbadge`} style={{ pointerEvents:'none' }}>
                <rect x={p.x+150-40} y={p.y-4} width={36} height={12} fill="#111827" stroke="#fbbf24" strokeDasharray="2,2" />
                <text x={p.x+150-22} y={p.y+6} fontSize="9" fill="#fbbf24" textAnchor="middle">alt×{altCount}</text>
              </g>
            );
          })}
        </svg>
        <div className="text-[10px] font-pixel mt-2 flex flex-col gap-1">
          <div className="opacity-70">Node Actions</div>
          {nodes.map(n=>{
            const lockKey = `${n.itemId}@${n.tier}`;
            const cur = getRecipeFor(n.itemId, n.tier);
            const hasLock = altLocks[lockKey]!=null;
            return (
              <div key={n.key} className="flex items-center gap-2">
                <span className="truncate">{n.name} <span className="opacity-60">({n.tier})</span></span>
                <button className="text-[10px] border px-2" onClick={()=> onJumpToRecipes(n.name)}>Jump</button>
                {onSetTarget && <button className="text-[10px] border px-2" onClick={()=> onSetTarget(n.itemId, n.tier)}>Set Target</button>}
                <button className="text-[10px] border px-2" disabled={!cur} title={cur?`Pin to ${cur.name||cur.id}`:'No recipe available'} onClick={()=> cur && setAltLocks(prev=> ({ ...prev, [lockKey]: cur.id }))}>Pin current</button>
                {hasLock && <button className="text-[10px] border px-2" onClick={()=> setAltLocks(prev=> { const { [lockKey]:_, ...rest } = prev; return rest; })}>Unpin</button>}
              </div>
            );
          })}
        </div>
        {selectedNode && (
          <div className="mt-2 grid grid-cols-12 gap-2">
            <Panel className="p-2 col-span-12">
              <div className="uppercase text-[10px] opacity-70 flex items-center">
                <span className="flex-1">Selected: {selectedNode.name} ({selectedNode.tier})</span>
                <Button size="xs" variant="ghost" onClick={()=> setSelectedNode(null)}>Close</Button>
              </div>
              {(() => {
                const candidates = getCandidatesFor(selectedNode.itemId, selectedNode.tier);
                if(candidates.length===0) return <div className="text-[10px] opacity-60 mt-1">No candidates under current filters.</div>;
                const lockKey = `${selectedNode.itemId}@${selectedNode.tier}`;
                const lockedId = altLocks[lockKey];
                return (
                  <div className="text-[10px] font-pixel mt-2 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <Button size="xs" onClick={()=> onJumpToRecipes(selectedNode.name)}>Jump to Recipes</Button>
                      {onSetTarget && (<Button size="xs" variant="ghost" onClick={()=> onSetTarget(selectedNode.itemId, selectedNode.tier)}>Set Target</Button>)}
                      {(() => { const cur = getRecipeFor(selectedNode.itemId, selectedNode.tier); return (
                        <Button size="xs" variant="ghost" disabled={!cur} onClick={()=> cur && setAltLocks(prev=> ({ ...prev, [lockKey]: cur.id }))}>Pin Current</Button>
                      ); })()}
                    </div>
                    <div>
                      <div className="opacity-70 mb-1">Alternates</div>
                      {candidates.map(c => (
                        <div key={c.id} className="flex items-center gap-2">
                          <span className="flex-1 truncate">{c.name || c.id} <span className="opacity-60">[{c.stationId || '—'}]</span></span>
                          {lockedId === c.id ? (
                            <Button size="xs" onClick={()=> setAltLocks(prev=> { const { [lockKey]:_, ...rest } = prev; return rest; })}>Unlock</Button>
                          ) : (
                            <Button size="xs" variant="ghost" onClick={()=> setAltLocks(prev=> ({ ...prev, [lockKey]: c.id }))}>Lock</Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </Panel>
          </div>
        )}
        {nodeHover && (
          <div className="absolute z-10 pointer-events-none bg-black/80 border border-gray-700 text-[10px] font-pixel p-1 text-gray-100 max-w-[240px] whitespace-pre-wrap" style={{ left: nodeHover.x, top: nodeHover.y }}>
            {nodeHover.text}
          </div>
        )}
      </div>
    </Panel>
  );
}
