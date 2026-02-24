"use client";
import Button from '@/components/ui/Button';
import InfoPopover from '@/components/InfoPopover';

type Flow = { from: string; to: string; rate: number; fromTier?: string; toTier?: string };
type Item = { id: string; name: string };
type Tier = { id: string; name: string };

type Props = {
  title?: string;
  flows: Flow[];
  items: Item[];
  tiers: Tier[];
  rateUnit: 'perMin' | 'perSec';
  onExportCSV?: () => void;
};

export default function FlowsList({ title='Flows (approx)', flows, items, tiers, rateUnit, onExportCSV }: Props){
  return (
    <div>
      <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">
        <span className="flex-1">{title}</span>
        <InfoPopover label="Flows">
          Estimated item rates along the active chain based on the target rate and expected outputs (chance-weighted).
        </InfoPopover>
        {onExportCSV && <Button size="xs" variant="ghost" onClick={onExportCSV} disabled={flows.length===0} title="Export CSV">CSV</Button>}
      </div>
      <div className="text-[10px] font-pixel grid grid-cols-12 gap-1 py-2">
        <div className="col-span-6 opacity-70">From → To</div>
        <div className="col-span-6 opacity-70 text-right">Rate {rateUnit==='perMin'? '/min':'/sec'}</div>
        {flows.map((f,i)=> (
          <>
            <div key={`l${i}`} className="col-span-6 truncate">{items.find(x=> x.id===f.from)?.name||f.from} <span className="opacity-60">({tiers.find(t=> t.id===f.fromTier)?.name||f.fromTier})</span> → {items.find(x=> x.id===f.to)?.name||f.to} <span className="opacity-60">({tiers.find(t=> t.id===f.toTier)?.name||f.toTier})</span></div>
            <div key={`r${i}`} className="col-span-6 text-right">{(rateUnit==='perMin'? f.rate : f.rate/60).toFixed(2)}</div>
          </>
        ))}
        {flows.length===0 && <div className="col-span-12 opacity-60">No flows — missing recipes or zero rate.</div>}
      </div>
    </div>
  );
}
