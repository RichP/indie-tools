"use client";
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';

export default function NamingPresetsPanel({
  filenamePattern, setFilenamePattern,
  startIndex, setStartIndex,
  presetName, setPresetName,
  presets, setPresets,
  onLoadPreset,
  onSavePreset,
}: {
  filenamePattern: string; setFilenamePattern: (v:string)=>void;
  startIndex: number; setStartIndex: (v:number)=>void;
  presetName: string; setPresetName: (v:string)=>void;
  presets: { name:string; cfg:any }[];
  setPresets: (v:{ name:string; cfg:any }[])=>void;
  onLoadPreset: (name:string)=>void;
  onSavePreset: ()=>void;
}){
  return (
    <Panel className="mt-2" title={<span className="text-[10px] font-pixel text-retro-accent">Naming & Presets</span>}>
      <div className="flex flex-wrap gap-4 items-end text-[10px] font-pixel">
        <label className="flex flex-col gap-1 ml-0" title="Filename template. Tokens: {i}, {row}, {col}, {x}, {y}, {w}, {h}. If no extension, .png is added.">
          Filename pattern
          <input type="text" value={filenamePattern} onChange={(e)=> setFilenamePattern(e.target.value)} className="bg-retro-panel border border-gray-600 px-2 py-1 w-56" />
          <div className="flex items-center gap-1 text-[9px] opacity-70">
            Tokens: {"{i}, {row}, {col}, {x}, {y}, {w}, {h}"}
          </div>
        </label>
        <label className="flex flex-col gap-1">
          Start index
          <input type="number" value={startIndex} onChange={(e)=> setStartIndex(parseInt(e.target.value)||0)} className="bg-retro-panel border border-gray-600 px-2 py-1 w-24" />
        </label>
        <div className="flex items-end gap-2 mt-5">
          <label className="flex flex-col gap-1">
            Preset name
            <input type="text" value={presetName} onChange={(e)=> setPresetName(e.target.value)} className="bg-retro-panel border border-gray-600 px-2 py-1 w-40" />
          </label>
          <Button onClick={onSavePreset}>Save Preset</Button>
          {presets.length>0 && (
            <>
              <select className="bg-retro-panel border border-gray-600 px-2 py-1" onChange={(e)=> onLoadPreset(e.target.value)} defaultValue=""> 
                <option value="" disabled>Load preset…</option>
                {presets.map(p=> <option key={p.name} value={p.name}>{p.name}</option>)}
              </select>
              <Button onClick={()=> {
                if(!presetName) return; const list = presets.filter(p=> p.name!==presetName); setPresets(list); try{ localStorage.setItem('ssc_presets', JSON.stringify(list)); }catch{}
              }}>Delete</Button>
            </>
          )}
        </div>
      </div>
    </Panel>
  );
}
