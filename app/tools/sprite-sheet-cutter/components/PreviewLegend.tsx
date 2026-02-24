"use client";

export default function PreviewLegend({ showShortcuts }: { showShortcuts: boolean }){
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
      <div className="flex items-center gap-3 text-[10px] font-mono text-gray-300">
        <div className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 border" style={{ borderColor:'#22c55e' }} />
          <span>frame</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 border" style={{ borderColor:'#a3e635' }} />
          <span>selected</span>
        </div>
        <div className="opacity-60">Hover shows index and coords</div>
      </div>
      {showShortcuts && (
        <div id="ssc-shortcuts" className="text-[10px] font-mono bg-black/40 border border-gray-700 p-2">
          Shortcuts: Shift-click = range select • Drag = add • Option/Alt-drag = subtract • Esc = close preview • ←/→ = prev/next frame • +/- = zoom • 1–9 = thumb size • C = copy hover info
        </div>
      )}
    </div>
  );
}
