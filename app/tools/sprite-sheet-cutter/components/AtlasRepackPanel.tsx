"use client";
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';

export default function AtlasRepackPanel({
  padding, setPadding,
  maxSize, setMaxSize,
  pow2, setPow2,
  onPackPngJson, onPackZip,
}: {
  padding: number; setPadding: (n:number)=>void;
  maxSize: number; setMaxSize: (n:number)=>void;
  pow2: boolean; setPow2: (v:boolean)=>void;
  onPackPngJson: ()=>void; onPackZip: ()=>void;
}){
  return (
    <Panel title="Atlas Repack">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
        <label className="flex flex-col gap-1 text-xs">
          <span>Padding</span>
          <input type="number" className="input" min={0} value={padding} onChange={e=> setPadding(parseInt(e.target.value)||0)} />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span>Max Size</span>
          <input type="number" className="input" min={64} step={64} value={maxSize} onChange={e=> setMaxSize(parseInt(e.target.value)||1024)} />
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={pow2} onChange={e=> setPow2(e.target.checked)} />
          <span>Power-of-two</span>
        </label>
        <div className="flex gap-2 self-start">
          <Button onClick={onPackPngJson} title="Repack current frames into a tight atlas (PNG) and TexturePacker JSON. Uses selected frames if any are selected.">Repack Atlas (download 2 files)</Button>
          <Button variant="primary" onClick={onPackZip} title="Download atlas.png + atlas.json packaged together">Repack Atlas (ZIP)</Button>
        </div>
      </div>
    </Panel>
  );
}
