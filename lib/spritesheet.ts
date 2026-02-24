export type TrimBox = { x: number; y: number; w: number; h: number };
export type Rect = { id: number; w: number; h: number };
type Node = { x: number; y: number; w: number; h: number };

export function nextPow2(n: number) { let p = 1; while (p < n) p <<= 1; return p; }

export function computeTrimBox(img: HTMLImageElement, alphaThreshold: number): TrimBox {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d');
  if (!ctx) return { x: 0, y: 0, w: img.width, h: img.height };
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, img.width, img.height).data;
  let minX = img.width, minY = img.height, maxX = -1, maxY = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      if (data[i + 3] >= alphaThreshold) {
        if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX === -1) return { x: 0, y: 0, w: img.width, h: img.height };
  return { x: minX, y: minY, w: (maxX - minX + 1), h: (maxY - minY + 1) };
}

export function packMaxRects(rects: Rect[], maxW: number, maxH: number) {
  const placements: { id: number; x: number; y: number; w: number; h: number }[] = [];
  const free: Node[] = [{ x: 0, y: 0, w: maxW, h: maxH }];
  const list = [...rects].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || (b.w * b.h - a.w * a.h));
  function splitFree(f: Node, used: Node) {
    const res: Node[] = [];
    if (used.x >= f.x + f.w || used.x + used.w <= f.x || used.y >= f.y + f.h || used.y + used.h <= f.y) return [f];
    if (used.x > f.x) res.push({ x: f.x, y: f.y, w: used.x - f.x, h: f.h });
    if (used.x + used.w < f.x + f.w) res.push({ x: used.x + used.w, y: f.y, w: (f.x + f.w) - (used.x + used.w), h: f.h });
    const left = Math.max(f.x, used.x);
    const right = Math.min(f.x + f.w, used.x + used.w);
    if (used.y > f.y) res.push({ x: left, y: f.y, w: right - left, h: used.y - f.y });
    if (used.y + used.h < f.y + f.h) res.push({ x: left, y: used.y + used.h, w: right - left, h: (f.y + f.h) - (used.y + used.h) });
    return res.filter(n => n.w > 0 && n.h > 0);
  }
  function prune() {
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        const a = free[i], b = free[j];
        if (!a || !b) continue;
        if (a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h) { free.splice(i, 1); i--; break; }
        if (b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h) { free.splice(j, 1); j--; }
      }
    }
  }
  for (const r of list) {
    let bestIndex = -1; let bestScore = Infinity; let pos: Node | undefined;
    for (let i = 0; i < free.length; i++) {
      const f = free[i];
      if (r.w <= f.w && r.h <= f.h) {
        const score = Math.min(f.w - r.w, f.h - r.h);
        if (score < bestScore) { bestScore = score; bestIndex = i; pos = { x: f.x, y: f.y, w: r.w, h: r.h }; }
      }
    }
    if (bestIndex === -1) return null;
    const placed = pos!;
    placements.push({ id: r.id, x: placed.x, y: placed.y, w: r.w, h: r.h });
    const base = free[bestIndex];
    free.splice(bestIndex, 1);
    const splits = splitFree(base, placed);
    free.push(...splits);
    prune();
  }
  return placements;
}
