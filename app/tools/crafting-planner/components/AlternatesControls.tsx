"use client";
import Button from '@/components/ui/Button';

type Props = {
  altObjective: 'priority' | 'fastest' | 'cheapest';
  setAltObjective: (v: 'priority' | 'fastest' | 'cheapest') => void;
  altIncludeTags: string;
  setAltIncludeTags: (v: string) => void;
  altExcludeTags: string;
  setAltExcludeTags: (v: string) => void;
  clearLocks?: () => void;
};

export default function AlternatesControls({ altObjective, setAltObjective, altIncludeTags, setAltIncludeTags, altExcludeTags, setAltExcludeTags, clearLocks }: Props){
  return (
    <div className="text-[10px] font-pixel flex flex-wrap items-center gap-2 py-2">
      <label className="flex items-center gap-1">Objective
        <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={altObjective} onChange={e=> setAltObjective(e.target.value as any)}>
          <option value="priority">Highest priority</option>
          <option value="fastest">Fastest</option>
          <option value="cheapest">Cheapest</option>
        </select>
      </label>
      <label className="flex items-center gap-1">Include tags
        <input className="bg-retro-panel border border-gray-700 px-1 py-0.5" placeholder="renewable,efficient" value={altIncludeTags} onChange={e=> setAltIncludeTags(e.target.value)} />
      </label>
      <label className="flex items-center gap-1">Exclude tags
        <input className="bg-retro-panel border border-gray-700 px-1 py-0.5" placeholder="expensive" value={altExcludeTags} onChange={e=> setAltExcludeTags(e.target.value)} />
      </label>
      <Button size="xs" variant="ghost" onClick={()=> { setAltObjective('priority'); setAltIncludeTags(''); setAltExcludeTags(''); }}>Reset</Button>
      {clearLocks && <Button size="xs" variant="ghost" onClick={clearLocks}>Clear Locks</Button>}
    </div>
  );
}
