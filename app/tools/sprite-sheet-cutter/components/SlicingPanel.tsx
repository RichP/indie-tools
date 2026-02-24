"use client";
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import InfoPopover from '@/components/InfoPopover';

export default function SlicingPanel({
  processing,
  frameW, setFrameW,
  frameH, setFrameH,
  originOffsetX, setOriginOffsetX,
  originOffsetY, setOriginOffsetY,
  overrideCols, setOverrideCols,
  overrideRows, setOverrideRows,
  trim, setTrim,
  alphaThreshold, setAlphaThreshold,
  fastBlankCheck, setFastBlankCheck,
  onRecut,
}: {
  processing: boolean;
  frameW: number; setFrameW: (v:number)=>void;
  frameH: number; setFrameH: (v:number)=>void;
  originOffsetX: number; setOriginOffsetX: (v:number)=>void;
  originOffsetY: number; setOriginOffsetY: (v:number)=>void;
  overrideCols: number|''; setOverrideCols: (v:number|'')=>void;
  overrideRows: number|''; setOverrideRows: (v:number|'')=>void;
  trim: boolean; setTrim: (v:boolean)=>void;
  alphaThreshold: number; setAlphaThreshold: (v:number)=>void;
  fastBlankCheck: boolean; setFastBlankCheck: (v:boolean)=>void;
  onRecut: ()=>void;
}){
  return (
    <Panel className="mt-2" title={<span className="text-[10px] font-pixel text-retro-accent">Slicing</span>}>
      <div className="flex flex-wrap gap-4 items-end text-[10px] font-pixel">
        <label className="flex flex-col gap-1">
          Frame W
          <input type="number" min={4} max={1024} value={frameW} onChange={(e)=> setFrameW(Math.max(4, Math.min(1024, parseInt(e.target.value)||32)))} className="bg-retro-panel border border-gray-600 px-2 py-1 w-20" title="Width of each frame in pixels" aria-label="Frame width" />
        </label>
        <label className="flex flex-col gap-1">
          Frame H
          <input type="number" min={4} max={1024} value={frameH} onChange={(e)=> setFrameH(Math.max(4, Math.min(1024, parseInt(e.target.value)||32)))} className="bg-retro-panel border border-gray-600 px-2 py-1 w-20" title="Height of each frame in pixels" aria-label="Frame height" />
        </label>
        <label className="flex flex-col gap-1" title="Shift grid start inside the region">
          <span className="inline-flex items-center gap-1">
            Grid Offset X
            <InfoPopover label="Grid Offset X">Shifts the grid start horizontally inside the trimmed region. Use “Pick Grid Origin” to snap to the nearest frame corner. Hold Shift while clicking to set a fine within-frame offset.</InfoPopover>
          </span>
          <input type="number" value={originOffsetX} onChange={(e)=> setOriginOffsetX(parseInt(e.target.value)||0)} className="bg-retro-panel border border-gray-600 px-2 py-1 w-24" title="Horizontal grid start offset (snapped during origin pick)" />
        </label>
        <label className="flex flex-col gap-1" title="Shift grid start inside the region">
          <span className="inline-flex items-center gap-1">
            Grid Offset Y
            <InfoPopover label="Grid Offset Y">Shifts the grid start vertically inside the trimmed region. Origin pick snaps to the frame grid. Hold Shift to set a fine within-frame offset.</InfoPopover>
          </span>
          <input type="number" value={originOffsetY} onChange={(e)=> setOriginOffsetY(parseInt(e.target.value)||0)} className="bg-retro-panel border border-gray-600 px-2 py-1 w-24" title="Vertical grid start offset (snapped during origin pick)" />
        </label>
        <label className="flex flex-col gap-1">
          Cols (opt)
          <input type="number" min={1} value={overrideCols} onChange={(e)=> setOverrideCols(e.target.value? Math.max(1, parseInt(e.target.value)||1):'')} className="bg-retro-panel border border-gray-600 px-2 py-1 w-20" title="Fixed number of columns to cut (optional)" />
        </label>
        <label className="flex flex-col gap-1">
          Rows (opt)
          <input type="number" min={1} value={overrideRows} onChange={(e)=> setOverrideRows(e.target.value? Math.max(1, parseInt(e.target.value)||1):'')} className="bg-retro-panel border border-gray-600 px-2 py-1 w-20" title="Fixed number of rows to cut (optional)" />
        </label>
        <label className="flex items-center gap-1 mt-5">
          <input type="checkbox" checked={trim} onChange={(e)=> setTrim(e.target.checked)} title="Trim to the non-transparent bounding box before slicing (for non-perfect grids)" />
          <span>Trim</span>
          <InfoPopover label="Trim">Pre-crops the sheet to the smallest area that contains non-transparent pixels, then slices the grid within that area. Uses the Alpha threshold to decide what counts as content, and we snap the crop to the nearest frame grid to avoid partial tiles. Helpful when sheets have padding or aren’t perfectly aligned. If your sheet is already grid-perfect, leave this off. Note: a too-high Alpha can crop faint pixels; reduce Alpha if content is being trimmed away.</InfoPopover>
        </label>
        {trim && (
          <label className="flex flex-col gap-1">
            Alpha ≥
            <input type="number" min={1} max={255} value={alphaThreshold} onChange={(e)=> setAlphaThreshold(Math.max(1, Math.min(255, parseInt(e.target.value)||4)))} className="bg-retro-panel border border-gray-600 px-2 py-1 w-20" title="Alpha threshold: pixels with alpha ≥ this value count as content" />
            <div className="text-[9px] opacity-70">Higher values require more opaque pixels to count as content.</div>
          </label>
        )}
        <Button variant="primary" disabled={processing} onClick={onRecut} className="mt-5">Re-cut</Button>
        <label className="flex items-center gap-1 mt-5" title="Speed up blank detection by sampling pixels (slightly less accurate)">
          <input type="checkbox" checked={fastBlankCheck} onChange={(e)=> setFastBlankCheck(e.target.checked)} />
          <span>Fast blank check</span>
          <InfoPopover label="Fast blank check">Speeds up blank-frame detection by sampling every 2 pixels instead of scanning every pixel. Great for large sheets, but it can miss extremely thin or very faint marks. This only affects whether a tile is considered blank; it doesn’t change the image data. Uses the Alpha threshold for what counts as “non-blank.” Disable for pixel-perfect accuracy.</InfoPopover>
        </label>
      </div>
    </Panel>
  );
}
