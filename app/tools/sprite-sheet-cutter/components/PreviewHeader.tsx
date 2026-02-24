"use client";
import Toggle from '@/components/ui/Toggle';
import Button from '@/components/ui/Button';

export default function PreviewHeader({
  overlayVisible, setOverlayVisible,
  selectionMode, setSelectionMode,
  selectionActive,
  onSelectAll, onSelectNone, onSelectInvert,
  pickOriginMode, setPickOriginMode,
  previewZoom, setPreviewZoom,
}: {
  overlayVisible: boolean; setOverlayVisible: (v:boolean)=>void;
  selectionMode: boolean; setSelectionMode: (v:boolean)=>void;
  selectionActive: boolean;
  onSelectAll: ()=>void; onSelectNone: ()=>void; onSelectInvert: ()=>void;
  pickOriginMode: boolean; setPickOriginMode: (v:boolean|((v:boolean)=>boolean))=>void;
  previewZoom: number; setPreviewZoom: (v:number)=>void;
}){
  return (
    <div className="flex items-center gap-3 text-[10px]">
      <Toggle checked={overlayVisible} onChange={setOverlayVisible} label={<span title="Show green boxes over each frame on the preview">Overlay</span>} />
      <Toggle checked={selectionMode} onChange={setSelectionMode} label={<span title="Enable to select subsets for export: click, shift-click, or drag a marquee (Option/Alt to subtract)">Selection</span>} />
      {selectionMode && (
        <div className="flex items-center gap-2">
          <Button onClick={onSelectAll}>All</Button>
          <Button onClick={onSelectNone}>None</Button>
          <Button onClick={onSelectInvert}>Invert</Button>
        </div>
      )}
      <Button onClick={()=> setPickOriginMode(v=> !v)} variant={pickOriginMode? 'primary':'secondary'} className="text-[10px]" title="Click to enter origin pick mode, then click the image to set the start of the grid. Hold Shift for a fine within-frame offset.">
        {pickOriginMode? 'Click image…' : 'Pick Origin'}
      </Button>
      <div className="hidden md:flex items-center gap-2" title="Zoom the preview area for precise selection">
        <span>Zoom</span>
        <input type="range" min={50} max={200} value={Math.round(previewZoom*100)} onChange={(e)=> setPreviewZoom((parseInt(e.target.value)||100)/100)} />
        <span>{Math.round(previewZoom*100)}%</span>
        <Button type="button" onClick={()=> setPreviewZoom(1)}>Reset</Button>
      </div>
    </div>
  );
}
