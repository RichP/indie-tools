"use client";
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import InfoPopover from '@/components/InfoPopover';
import type { Station } from '../types';

type Props = {
  optObjective: 'minCost' | 'minStationTime' | 'minPower';
  setOptObjective: (v: 'minCost' | 'minStationTime' | 'minPower') => void;
  optUseGlobalTags: boolean;
  setOptUseGlobalTags: (v: boolean) => void;
  optIncludeTags: string;
  setOptIncludeTags: (v: string) => void;
  optExcludeTags: string;
  setOptExcludeTags: (v: string) => void;
  optAutoAllocate: boolean;
  setOptAutoAllocate: (v: boolean) => void;
  onRunOptimization: () => void;
  onUnlockChain: () => void;
  stations: Station[];
  optStationCaps: Record<string, number | undefined>;
  onChangeStationCap: (sid: string, value: number | undefined) => void;
  warnings: string[];
};

export default function OptimizationPanel({
  optObjective, setOptObjective,
  optUseGlobalTags, setOptUseGlobalTags,
  optIncludeTags, setOptIncludeTags,
  optExcludeTags, setOptExcludeTags,
  optAutoAllocate, setOptAutoAllocate,
  onRunOptimization, onUnlockChain,
  stations, optStationCaps, onChangeStationCap,
  warnings,
}: Props){
  return (
    <Panel className="p-2">
      <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">Optimization (beta)
        <InfoPopover label="Optimization">
          Choose an objective. Station Caps limit total machines per station; Run applies locks and optional auto-allocate.
        </InfoPopover>
      </div>
      <div className="text-[10px] font-pixel flex flex-wrap items-center gap-2 py-2">
        <label className="flex items-center gap-1">Objective
          <select className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={optObjective} onChange={e=> setOptObjective(e.target.value as any)}>
            <option value="minCost">Minimize cost</option>
            <option value="minStationTime">Minimize station time</option>
            <option value="minPower">Minimize power (experimental)</option>
          </select>
        </label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={optUseGlobalTags} onChange={e=> setOptUseGlobalTags(e.target.checked)} />Use global tags</label>
        {!optUseGlobalTags && (
          <>
            <label className="flex items-center gap-1">Include
              <input className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={optIncludeTags} onChange={e=> setOptIncludeTags(e.target.value)} placeholder="renewable,efficient" />
            </label>
            <label className="flex items-center gap-1">Exclude
              <input className="bg-retro-panel border border-gray-700 px-1 py-0.5" value={optExcludeTags} onChange={e=> setOptExcludeTags(e.target.value)} placeholder="expensive" />
            </label>
          </>
        )}
        <label className="flex items-center gap-1"><input type="checkbox" checked={optAutoAllocate} onChange={e=> setOptAutoAllocate(e.target.checked)} />Auto-allocate</label>
        <Button size="xs" variant="primary" onClick={onRunOptimization}>Run Optimization</Button>
        <Button size="xs" variant="ghost" onClick={onUnlockChain}>Unlock chain</Button>
      </div>
      <div className="text-[10px] font-pixel">
        <div className="opacity-70 mb-1 flex items-center gap-2">Station Caps
          <InfoPopover label="Station Caps">
            Set per-station machine limits. Optimization respects these caps, warning when demand exceeds limits.
          </InfoPopover>
        </div>
        <div className="flex flex-col gap-1">
          {stations.map(s=> (
            <div key={s.id} className="flex items-center gap-2">
              <span className="w-28 truncate">{s.name}</span>
              <label className="flex items-center gap-1">Cap
                <input type="number" className="w-20 bg-retro-panel border border-gray-700 px-1 py-0.5" value={optStationCaps[s.id]??''}
                  onChange={e=> onChangeStationCap(s.id, e.target.value===''? undefined : parseInt(e.target.value))} placeholder="∞" />
              </label>
            </div>
          ))}
        </div>
        {warnings.length>0 && (
          <div className="mt-2 text-orange-300">
            <div className="opacity-80">Warnings</div>
            {warnings.map((w,i)=> <div key={i}>• {w}</div>)}
          </div>
        )}
      </div>
    </Panel>
  );
}
