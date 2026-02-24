"use client";
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import InfoPopover from '@/components/InfoPopover';
import type { Station } from '../types';

type SensResult = {
  baseline: { totalMachines:number; perStation: Record<string, number>; overCaps: Array<{ stationId:string; used:number; cap:number }> };
  down: { totalMachines:number; perStation: Record<string, number>; overCaps: Array<{ stationId:string; used:number; cap:number }> };
  up: { totalMachines:number; perStation: Record<string, number>; overCaps: Array<{ stationId:string; used:number; cap:number }> };
} | null;

type Props = {
  sensPct: number;
  setSensPct: (v: number) => void;
  sensVaryTimes: boolean;
  setSensVaryTimes: (v: boolean) => void;
  sensVarySkills: boolean;
  setSensVarySkills: (v: boolean) => void;
  onRun: () => void;
  mode: 'qty' | 'rate';
  stations: Station[];
  sensResult: SensResult;
};

export default function SensitivityPanel({ sensPct, setSensPct, sensVaryTimes, setSensVaryTimes, sensVarySkills, setSensVarySkills, onRun, mode, stations, sensResult }: Props){
  return (
    <Panel className="p-2">
      <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">Sensitivity
        <InfoPopover label="Sensitivity">
          Vary cycle times and station skills by ±% to see machine totals and over-cap changes. Works in Rate mode.
        </InfoPopover>
      </div>
      <div className="text-[10px] font-pixel flex flex-wrap items-center gap-2 py-2">
        <label className="flex items-center gap-1">±%
          <input type="number" className="w-16 bg-retro-panel border border-gray-700 px-1 py-0.5" value={sensPct} min={0} max={90} onChange={e=> setSensPct(parseFloat(e.target.value||'0'))} />
        </label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={sensVaryTimes} onChange={e=> setSensVaryTimes(e.target.checked)} />Cycle times</label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={sensVarySkills} onChange={e=> setSensVarySkills(e.target.checked)} />Station skills</label>
        <Button size="xs" variant="primary" onClick={onRun} disabled={mode!=='rate'}>Run</Button>
      </div>
      {mode!=='rate' && <div className="text-[10px] opacity-60">Switch to Rate mode to run sensitivity.</div>}
      {sensResult && (
        <div className="text-[10px] font-pixel mt-2">
          <div className="opacity-70 mb-1">Mini Report</div>
          <div className="grid grid-cols-12 gap-1">
            <div className="col-span-5 opacity-70">Metric</div>
            <div className="col-span-2 text-right opacity-70">Baseline</div>
            <div className="col-span-2 text-right text-blue-300">- {sensPct}%</div>
            <div className="col-span-3 text-right text-orange-300">+ {sensPct}%</div>

            <div className="col-span-5">Total machines</div>
            <div className="col-span-2 text-right">{sensResult.baseline.totalMachines}</div>
            <div className="col-span-2 text-right text-blue-300">{sensResult.down.totalMachines}</div>
            <div className="col-span-3 text-right text-orange-300">{sensResult.up.totalMachines}</div>

            <div className="col-span-12 mt-2 opacity-70">Over Caps</div>
            {(() => {
              const allStations = new Set<string>();
              sensResult.baseline.overCaps.forEach(x=> allStations.add(x.stationId));
              sensResult.down.overCaps.forEach(x=> allStations.add(x.stationId));
              sensResult.up.overCaps.forEach(x=> allStations.add(x.stationId));
              const ids = Array.from(allStations);
              if(ids.length===0) return <div className="col-span-12 opacity-60">None</div>;
              const fmt = (x?:{used:number;cap:number})=> x? `${x.used}/${x.cap}`:'—';
              return ids.map((sid)=> {
                const name = stations.find(s=> s.id===sid)?.name || sid;
                const base = sensResult.baseline.overCaps.find(x=> x.stationId===sid);
                const down = sensResult.down.overCaps.find(x=> x.stationId===sid);
                const up = sensResult.up.overCaps.find(x=> x.stationId===sid);
                return (
                  <>
                    <div key={`${sid}-label`} className="col-span-5">{name}</div>
                    <div key={`${sid}-base`} className="col-span-2 text-right">{fmt(base)}</div>
                    <div key={`${sid}-down`} className="col-span-2 text-right text-blue-300">{fmt(down)}</div>
                    <div key={`${sid}-up`} className="col-span-3 text-right text-orange-300">{fmt(up)}</div>
                  </>
                );
              });
            })()}
          </div>
        </div>
      )}
    </Panel>
  );
}
