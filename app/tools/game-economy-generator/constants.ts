// Shared constants for layout, zoom, and persistence keys
export const NODE_ORDER = ['income','modifier','process','stock','expense'] as const;
export const GRID_DEFAULT = 32;
export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 3;
export const LS_KEYS = {
  model: 'economy:model',
  ui: 'economy:ui',
  walkthrough: 'economy:walkthrough-seen',
} as const;

// Chart color palettes
export const CHART_PALETTE = ['#60a5fa','#34d399','#f472b6','#f59e0b','#a78bfa'] as const;
export const CHART_OVERLAY_PALETTE = ['#10b981','#ef4444','#22d3ee','#eab308'] as const;
