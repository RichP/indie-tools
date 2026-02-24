"use client";
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';

export default function ExportsPanel({
  totalFrames,
  frameW,
  frameH,
  selectedCount,
  skippedBlanks,
  thumbSize,
  setThumbSize,
  onDownloadZip,
  onDownloadSelectedZip,
  onDownloadMetadata,
  onDownloadTexturePackerJSON,
  onCopyMetadata,
  onCopyAllFilenames,
  onCopySelectedFilenames,
}: {
  totalFrames: number;
  frameW: number;
  frameH: number;
  selectedCount: number;
  skippedBlanks: number;
  thumbSize: number;
  setThumbSize: (n:number)=>void;
  onDownloadZip: ()=>void;
  onDownloadSelectedZip: ()=>void;
  onDownloadMetadata: ()=>void;
  onDownloadTexturePackerJSON: ()=>void;
  onCopyMetadata: ()=>void;
  onCopyAllFilenames: ()=>void;
  onCopySelectedFilenames: ()=>void;
}){
  return (
    <Panel className="mt-3" title={<span className="text-[10px] font-pixel text-retro-accent">Exports</span>}>
      <div className="flex flex-wrap gap-2 items-center">
        <Button variant="primary" onClick={onDownloadZip}>Download ZIP ({totalFrames})</Button>
        <Button variant="accent2" onClick={onDownloadSelectedZip} disabled={selectedCount===0}>Download Selected ZIP ({selectedCount})</Button>
        <Button variant="primary" onClick={onDownloadMetadata}>Metadata JSON</Button>
        <Button onClick={onDownloadTexturePackerJSON}>TexturePacker JSON</Button>
        <Button onClick={onCopyMetadata}>Copy Metadata</Button>
        <Button onClick={onCopyAllFilenames}>Copy All Filenames</Button>
        <Button onClick={onCopySelectedFilenames} disabled={selectedCount===0}>Copy Selected Filenames</Button>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <p className="text-[10px] font-mono text-gray-300">
          Frames: {totalFrames} ({frameW}x{frameH}){selectedCount>0? ` — Selected: ${selectedCount}`: ''}{skippedBlanks>0? ` — Skipped blanks: ${skippedBlanks}`:''}
        </p>
        <div className="flex items-center gap-2" title="Thumbnail size for the frames grid">
          <span className="text-[10px]">Thumbs</span>
          <input type="range" min={12} max={96} step={4} value={thumbSize} onChange={(e)=> setThumbSize(parseInt(e.target.value)||32)} />
          <span className="text-[10px]">{thumbSize}px</span>
        </div>
      </div>
    </Panel>
  );
}
