"use client";
import { useCallback, useEffect, useRef, useState, MutableRefObject } from 'react';
import { createBlobUrl, revokeBlobUrl, downloadBlobTemporary } from '@/lib/blobHelpers';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import PopoverPicker from "./PopoverPicker";
import JSZip from 'jszip';




const DEFAULT_CHARS = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";
type Glyph = { ch: string; w: number; h: number; x: number; y: number; cellW: number; cellH: number };
export type RgbaColor = { r: number; g: number; b: number; a: number };
const FONT_FAMILIES = [
  'Press Start 2P, monospace',
  'Arial, sans-serif',
  'Verdana, sans-serif',
  'Courier New, monospace',
  'Georgia, serif',
  'Times New Roman, serif',
  'Trebuchet MS, sans-serif',
  'Comic Sans MS, cursive',
  'Impact, fantasy',
  'Lucida Console, monospace'
];
const FONT_STYLES = ['normal', 'italic', 'oblique', 'bold', 'bold italic'];





export default function Client() {
   // State declarations
  const [fontFamily, setFontFamily] = useState('Press Start 2P, monospace');
  const [fontStyle, setFontStyle] = useState('normal');
  const [size, setSize] = useState(16);
  const [outline, setOutline] = useState(0);
  const [outlineColor, setOutlineColor] = useState<RgbaColor>({ r: 0, g: 0, b: 0, a: 1 });
  const [shadow, setShadow] = useState(0);
  const [shadowColor, setShadowColor] = useState<RgbaColor>({ r: 0, g: 0, b: 0, a: 0.8 });
  const [fg, setFg] = useState<RgbaColor>({ r: 255, g: 255, b: 255, a: 1 });
  const [bg, setBg] = useState<RgbaColor>({ r: 255, g: 255, b: 255, a: 0 });
  const [chars, setChars] = useState(DEFAULT_CHARS);
  const [padding, setPadding] = useState(2);
  const [cols, setCols] = useState(16);
  const [previewText, setPreviewText] = useState('The quick brown fox jumps over the lazy dog!');
  // Fill/effect options
  const [fillMode, setFillMode] = useState<'solid' | 'linear' | 'radial' | 'multi'>('solid');
  const [gradStart, setGradStart] = useState<RgbaColor>({ r: 255, g: 200, b: 0, a: 1 });
  const [gradEnd, setGradEnd] = useState<RgbaColor>({ r: 255, g: 60, b: 60, a: 1 });
  const [glow, setGlow] = useState(0);
  const [glowColor, setGlowColor] = useState<RgbaColor>({ r: 255, g: 100, b: 0, a: 0.7 });
  const [emboss, setEmboss] = useState(false);
  const [embossOffset, setEmbossOffset] = useState(1);
  // Debounced preview text to avoid reflow while typing
  const [debouncedPreviewText, setDebouncedPreviewText] = useState(previewText);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedPreviewText(previewText), 220);
    return () => clearTimeout(t);
  }, [previewText]);



 


  // Sentence preview rendering logic (uses same logic as atlas)
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const renderPreviewText = useCallback(() => {
    const cvs = previewCanvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const textToRender = (debouncedPreviewText && debouncedPreviewText.trim().length > 0) ? debouncedPreviewText : 'Type to preview...';
    const isPlaceholder = textToRender === 'Type to preview...';
    ctx.font = `${fontStyle} ${size}px ${fontFamily}`;
    ctx.textBaseline = 'top';
    // Use same metrics as atlas
    const mTest = ctx.measureText('M');
    let baseLineHeight = Math.ceil(size * 1.25);
    if ('actualBoundingBoxAscent' in mTest) {
      baseLineHeight = Math.ceil((mTest as any).actualBoundingBoxAscent + (mTest as any).actualBoundingBoxDescent);
    }
    const outlineW = Math.max(0, outline);
    const effectExtra = Math.ceil(Math.max(outlineW, shadow + (glow || 0) + (emboss ? embossOffset : 0), 0));
    const paddingPreview = padding + effectExtra;
    // Wrap the text into lines that fit within MAX_PREVIEW_WIDTH
    const MAX_PREVIEW_WIDTH = 1200;
    const maxLineW = MAX_PREVIEW_WIDTH - paddingPreview * 2;
    const lines: string[] = [];
    if (isPlaceholder) {
      lines.push(textToRender);
    } else {
      const words = textToRender.split(/\s+/);
      let current = '';
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const test = current ? current + ' ' + w : w;
        const m = ctx.measureText(test);
        if (Math.ceil(m.width) > maxLineW) {
          if (current) {
            lines.push(current);
            // Start new line with this word; if the single word itself is longer than max, break it
            const mWord = ctx.measureText(w);
            if (Math.ceil(mWord.width) > maxLineW) {
              // break the word by characters
              let part = '';
              for (const ch of w) {
                const tpart = part + ch;
                if (Math.ceil(ctx.measureText(tpart).width) > maxLineW) {
                  lines.push(part);
                  part = ch;
                } else {
                  part = tpart;
                }
              }
              if (part) lines.push(part);
              current = '';
            } else {
              current = w;
            }
          } else {
            // current is empty but word is too long; break by characters
            let part = '';
            for (const ch of w) {
              const tpart = part + ch;
              if (Math.ceil(ctx.measureText(tpart).width) > maxLineW) {
                lines.push(part);
                part = ch;
              } else {
                part = tpart;
              }
            }
            if (part) {
              current = part;
            } else {
              current = '';
            }
          }
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);
      if (lines.length === 0) lines.push('');
    }

    // compute widest line width
      let widest = 0;
      let maxAscent = 0;
      let maxDescent = 0;
      for (const line of lines) {
        const mLine = ctx.measureText(line);
        const mw = Math.ceil(mLine.width);
        if (mw > widest) widest = mw;
        if ('actualBoundingBoxAscent' in mLine) {
          maxAscent = Math.max(maxAscent, Math.ceil((mLine as any).actualBoundingBoxAscent));
          maxDescent = Math.max(maxDescent, Math.ceil((mLine as any).actualBoundingBoxDescent));
        }
      }
      if (maxAscent === 0 && maxDescent === 0) {
        maxAscent = Math.ceil(size * 0.75);
        maxDescent = Math.ceil(size * 0.25);
      }
      const lineHeight = Math.ceil(maxAscent + maxDescent);
      const textW = widest;
      const textH = lineHeight * lines.length;

  const displayW = Math.min(textW + paddingPreview * 2, MAX_PREVIEW_WIDTH);
  const displayH = textH + paddingPreview * 2;
  // Handle HiDPI so the canvas is crisp and doesn't get CSS-scaled
  const dprPreview = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
  // Set the element's CSS size (so it occupies the correct layout size)
  cvs.style.width = `${displayW}px`;
  cvs.style.height = `${displayH}px`;
  // Set the backing store size in device pixels
  cvs.width = Math.max(1, Math.floor(displayW * dprPreview));
  cvs.height = Math.max(1, Math.floor(displayH * dprPreview));
  // Reset transform then scale to DPR so drawing coordinates use CSS pixels
  ctx.setTransform(dprPreview, 0, 0, dprPreview, 0, 0);
  ctx.clearRect(0, 0, displayW, displayH);
  ctx.font = `${fontStyle} ${size}px ${fontFamily}`;
  ctx.textBaseline = 'top';
    if (bg.a > 0) {
      ctx.fillStyle = `rgba(${bg.r},${bg.g},${bg.b},${bg.a})`;
      ctx.fillRect(0, 0, cvs.width, cvs.height);
    }
    // Draw each line (shadow/outline/fill)
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
  const y = paddingPreview + li * lineHeight + Math.max(0, maxAscent - lineHeight + 0);
      // Shadow (simple drop shadow) and glow
      if (glow > 0) {
        ctx.shadowBlur = glow;
        ctx.shadowColor = `rgba(${glowColor.r},${glowColor.g},${glowColor.b},${glowColor.a})`;
      } else {
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'rgba(0,0,0,0)';
      }
      if (shadow > 0) {
        ctx.fillStyle = `rgba(${shadowColor.r},${shadowColor.g},${shadowColor.b},${shadowColor.a})`;
        ctx.fillText(line, paddingPreview + shadow, y + shadow);
      }
      // Outline
      if (outline > 0) {
        ctx.strokeStyle = `rgba(${outlineColor.r},${outlineColor.g},${outlineColor.b},${outlineColor.a})`;
        ctx.lineWidth = outline;
        ctx.strokeText(line, paddingPreview, y);
      }
      // Emboss effect (simple light/dark offset)
      if (emboss) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillText(line, paddingPreview - embossOffset, y - embossOffset);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillText(line, paddingPreview + embossOffset, y + embossOffset);
        ctx.restore();
      }
      // Fill (solid or gradient)
      if (fillMode === 'solid' || isPlaceholder) {
        ctx.fillStyle = isPlaceholder ? `rgba(${fg.r},${fg.g},${fg.b},${Math.max(0.35, fg.a * 0.6)})` : `rgba(${fg.r},${fg.g},${fg.b},${fg.a})`;
      } else {
        // create gradient across the canvas width for simplicity
        let grad: CanvasGradient | null = null;
        if (fillMode === 'linear' || fillMode === 'multi') {
          grad = ctx.createLinearGradient(paddingPreview, 0, cvs.width / (typeof window !== 'undefined' ? window.devicePixelRatio : 1) - paddingPreview, 0);
        } else if (fillMode === 'radial') {
          grad = ctx.createRadialGradient(displayW / 2, displayH / 2, 0, displayW / 2, displayH / 2, Math.max(displayW, displayH) / 2);
        }
        if (grad) {
          grad.addColorStop(0, `rgba(${gradStart.r},${gradStart.g},${gradStart.b},${gradStart.a})`);
          grad.addColorStop(1, `rgba(${gradEnd.r},${gradEnd.g},${gradEnd.b},${gradEnd.a})`);
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = `rgba(${fg.r},${fg.g},${fg.b},${fg.a})`;
        }
      }
      ctx.fillText(line, paddingPreview, y);
      // reset shadow
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'rgba(0,0,0,0)';
    }
  }, [fontFamily, fontStyle, size, outline, outlineColor, shadow, shadowColor, fg, bg, debouncedPreviewText, padding, fillMode, gradStart, gradEnd, glow, glowColor, emboss, embossOffset]);
  useEffect(() => { renderPreviewText(); }, [renderPreviewText, debouncedPreviewText, fontFamily, fontStyle, size, outline, outlineColor, shadow, shadowColor, fg, bg, padding, fillMode, gradStart, gradEnd, glow, glowColor, emboss, embossOffset]);


  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [atlasUrl, setAtlasUrl] = useState<string | undefined>();
  const [jsonUrl, setJsonUrl] = useState<string | undefined>();
  const prevAtlasUrlRef = useRef<string | undefined>(undefined);
  const prevJsonUrlRef = useRef<string | undefined>(undefined);
  // Glyph metadata for glyph-grid preview and alternate exports
  const [glyphsMeta, setGlyphsMeta] = useState<Glyph[] | null>(null);
  const [glyphsBackingState, setGlyphsBackingState] = useState<Array<{ ch: string; x: number; y: number; w: number; h: number; cellW: number; cellH: number; col: number; row: number; srcX?: number; srcY?: number; srcW?: number; srcH?: number; xoffset?: number; yoffset?: number; xadvance?: number; }> | null>(null);
  const [cellSize, setCellSize] = useState<{ w: number; h: number } | null>(null);
  const glyphGridCanvasRef = useRef<HTMLCanvasElement>(null);
  const [showGlyphGrid, setShowGlyphGrid] = useState(true);
  const [trimGlyphs, setTrimGlyphs] = useState(false);
  const [selectedGlyphIndex, setSelectedGlyphIndex] = useState<number | null>(null);
  const [glyphOverrides, setGlyphOverrides] = useState<Array<{ xoffset?: number; yoffset?: number; xadvance?: number }>>([]);

  // ...helpers imported from '@/lib/blobHelpers'

  


  // Main atlas/preview rendering logic
  const renderAtlas = useCallback(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.font = `${fontStyle} ${size}px ${fontFamily}`;
    ctx.textBaseline = 'top';
    // Compute glyph ascent/descent to build accurate cell heights
    let maxAscent = 0;
    let maxDescent = 0;
    for (const ch of chars) {
      const m = ctx.measureText(ch);
      if ('actualBoundingBoxAscent' in m) {
        maxAscent = Math.max(maxAscent, Math.ceil((m as any).actualBoundingBoxAscent));
        maxDescent = Math.max(maxDescent, Math.ceil((m as any).actualBoundingBoxDescent));
      }
    }
    if (maxAscent === 0 && maxDescent === 0) {
      maxAscent = Math.ceil(size * 0.75);
      maxDescent = Math.ceil(size * 0.25);
    }
    const baseLineHeight = Math.ceil(maxAscent + maxDescent);
    const outlineW = Math.max(0, outline);
    const effectExtra = Math.ceil(Math.max(outlineW, shadow + (glow || 0) + (emboss ? embossOffset : 0), 0));
    const paddingAtlas = padding + effectExtra;
    // Measure glyph widths
    const glyphs = Array.from(chars).map(ch => {
      const m = ctx.measureText(ch);
      return {
        ch,
        w: Math.ceil(m.width),
        h: baseLineHeight,
      };
    });
  const maxGlyphW = Math.max(...glyphs.map(g => g.w));
  const cellW = maxGlyphW + paddingAtlas * 2;
  const cellH = baseLineHeight + paddingAtlas * 2;
    const gridCols = cols;
    const gridRows = Math.ceil(glyphs.length / gridCols);
  const displayW = gridCols * cellW;
  const displayH = gridRows * cellH;
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
  cvs.style.width = `${displayW}px`;
  cvs.style.height = `${displayH}px`;
  cvs.width = Math.max(1, Math.floor(displayW * dpr));
  cvs.height = Math.max(1, Math.floor(displayH * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, displayW, displayH);
  ctx.font = `${fontStyle} ${size}px ${fontFamily}`;
  ctx.textBaseline = 'top';
    if (bg.a > 0) {
      ctx.fillStyle = `rgba(${bg.r},${bg.g},${bg.b},${bg.a})`;
      ctx.fillRect(0, 0, cvs.width, cvs.height);
    }
    const glyphsWithPos = glyphs.map((g, i) => {
      const col = i % gridCols;
      const row = Math.floor(i / gridCols);
      return {
        ...g,
        x: col * cellW + paddingAtlas,
        y: row * cellH + paddingAtlas,
        cellW,
        cellH,
      } as Glyph;
    });
      // prepare trimmed glyph info if needed
      const trimmedInfo: Array<{ x: number; y: number; w: number; h: number; sx?: number; sy?: number; sw?: number; sh?: number }> = [];

      for (let i = 0; i < glyphsWithPos.length; i++) {
      const g = glyphsWithPos[i];
      const col = i % gridCols;
      const baseX = g.x;
      const baseY = g.y;
        // default drawn area (full cell text area)
        let sx = Math.floor(baseX);
        let sy = Math.floor(baseY);
        let sw = Math.ceil(g.w);
        let sh = Math.ceil(g.h);
        // If trimming is enabled, measure the glyph pixels in a temporary small canvas
        if (trimGlyphs) {
          // create offscreen canvas sized to cell
          const tC = document.createElement('canvas');
          tC.width = Math.max(1, Math.floor((g.cellW) * dpr));
          tC.height = Math.max(1, Math.floor((g.cellH) * dpr));
          const tCtx = tC.getContext('2d');
          if (tCtx) {
            // draw glyph into offscreen using backing-store scale
            tCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            tCtx.clearRect(0, 0, g.cellW, g.cellH);
            tCtx.font = `${fontStyle} ${size}px ${fontFamily}`;
            tCtx.textBaseline = 'top';
            // draw same effects simplified: fill only for measuring
            tCtx.fillStyle = 'black';
            tCtx.fillText(g.ch, (g.cellW - g.w) / 2, (g.cellH - g.h) / 2);
            // inspect pixel data
            try {
              const data = tCtx.getImageData(0, 0, tC.width, tC.height).data;
              let minX = tC.width, minY = tC.height, maxX = 0, maxY = 0;
              let found = false;
              for (let py = 0; py < tC.height; py++) {
                for (let px = 0; px < tC.width; px++) {
                  const idx = (py * tC.width + px) * 4 + 3; // alpha
                  if (data[idx] > 8) { // threshold alpha
                    found = true;
                    if (px < minX) minX = px;
                    if (py < minY) minY = py;
                    if (px > maxX) maxX = px;
                    if (py > maxY) maxY = py;
                  }
                }
              }
              if (found) {
                // convert back to CSS/display pixels (divide by dpr)
                const tx = Math.floor(minX / dpr);
                const ty = Math.floor(minY / dpr);
                const tw = Math.ceil((maxX - minX + 1) / dpr);
                const th = Math.ceil((maxY - minY + 1) / dpr);
                // adjust source coords in backing-store pixels
                sx = Math.floor((baseX - (g.cellW - g.w) / 2 + tx) * dpr);
                sy = Math.floor((baseY - (g.cellH - g.h) / 2 + ty) * dpr);
                sw = Math.max(1, Math.floor(tw * dpr));
                sh = Math.max(1, Math.floor(th * dpr));
              }
            } catch (e) {
              // getImageData may be blocked in some contexts; ignore and fallback
            }
          }
        }
      // Glow
      if (glow > 0) {
        ctx.shadowBlur = glow;
        ctx.shadowColor = `rgba(${glowColor.r},${glowColor.g},${glowColor.b},${glowColor.a})`;
      } else {
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'rgba(0,0,0,0)';
      }
      // Shadow
      if (shadow > 0) {
        ctx.fillStyle = `rgba(${shadowColor.r},${shadowColor.g},${shadowColor.b},${shadowColor.a})`;
        ctx.fillText(g.ch, baseX + shadow, baseY + shadow);
      }
      // Outline
      if (outline > 0) {
        ctx.strokeStyle = `rgba(${outlineColor.r},${outlineColor.g},${outlineColor.b},${outlineColor.a})`;
        ctx.lineWidth = outline;
        ctx.strokeText(g.ch, baseX, baseY);
      }
      // Emboss
      if (emboss) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillText(g.ch, baseX - embossOffset, baseY - embossOffset);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillText(g.ch, baseX + embossOffset, baseY + embossOffset);
        ctx.restore();
      }
  // Fill (solid or gradient)
      if (fillMode === 'solid') {
        ctx.fillStyle = `rgba(${fg.r},${fg.g},${fg.b},${fg.a})`;
      } else {
        let grad: CanvasGradient | null = null;
        if (fillMode === 'linear' || fillMode === 'multi') {
          grad = ctx.createLinearGradient(baseX, 0, baseX + cellW - paddingAtlas, 0);
        } else if (fillMode === 'radial') {
          grad = ctx.createRadialGradient(baseX + cellW / 2, baseY + cellH / 2, 0, baseX + cellW / 2, baseY + cellH / 2, Math.max(cellW, cellH) / 2);
        }
        if (grad) {
          grad.addColorStop(0, `rgba(${gradStart.r},${gradStart.g},${gradStart.b},${gradStart.a})`);
          grad.addColorStop(1, `rgba(${gradEnd.r},${gradEnd.g},${gradEnd.b},${gradEnd.a})`);
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = `rgba(${fg.r},${fg.g},${fg.b},${fg.a})`;
        }
      }
      ctx.fillText(g.ch, baseX, baseY);
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'rgba(0,0,0,0)';
  trimmedInfo.push({ x: baseX, y: baseY, w: g.w, h: g.h, sx, sy, sw, sh });
  }
  // store glyph metadata and cell size for glyph-grid preview and exports
  // Note: glyphsWithPos x/y/w/h are in CSS pixels; convert to backing-store pixels for JSON/export
  const glyphsBacking = glyphsWithPos.map((g, i) => ({ ch: g.ch, x: Math.floor(g.x * dpr), y: Math.floor(g.y * dpr), w: Math.floor(g.w * dpr), h: Math.floor(g.h * dpr), cellW: Math.floor(g.cellW * dpr), cellH: Math.floor(g.cellH * dpr), col: i % gridCols, row: Math.floor(i / gridCols), srcX: trimmedInfo[i]?.sx, srcY: trimmedInfo[i]?.sy, srcW: trimmedInfo[i]?.sw, srcH: trimmedInfo[i]?.sh }));
  setGlyphsMeta(glyphsWithPos);
  setGlyphsBackingState(glyphsBacking);
  setCellSize({ w: cellW, h: cellH });
    // Export PNG — create object URL and revoke previous one
    cvs.toBlob(b => {
      if (!b) return;
  // create and set atlas URL (revoking previous)
  createBlobUrl(b, prevAtlasUrlRef, setAtlasUrl);
    }, 'image/png');
    // Export JSON metadata
    const backingWidth = cvs.width;
    const backingHeight = cvs.height;
    const data = {
      fontFamily,
      fontStyle,
      size,
      lineHeight: baseLineHeight,
      cols,
      atlas: { width: backingWidth, height: backingHeight },
      glyphs: glyphsBacking.map((g, i) => ({
        ch: g.ch,
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h,
  cellW: g.cellW,
  cellH: g.cellH,
  xoffset: (g as any).xoffset || 0,
  yoffset: (g as any).yoffset || 0,
  xadvance: (g as any).xadvance || g.w,
        col: i % gridCols,
        row: Math.floor(i / gridCols)
      }))
    };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  createBlobUrl(blob, prevJsonUrlRef, setJsonUrl);
  }, [fontFamily, fontStyle, size, outline, outlineColor, shadow, shadowColor, fg, bg, chars, padding, cols, fillMode, gradStart, gradEnd, glow, glowColor, emboss, embossOffset, trimGlyphs]);

  useEffect(() => { renderAtlas(); }, [renderAtlas]);

  // Revoke any object URLs when the component unmounts
  useEffect(() => {
    return () => {
  revokeBlobUrl(prevAtlasUrlRef);
  revokeBlobUrl(prevJsonUrlRef);
    };
  }, []);

  // Render glyph grid preview (uses glyphsMeta)
  const renderGlyphGrid = useCallback(() => {
    const cvs = glyphGridCanvasRef.current;
    if (!cvs) return;
    const meta = glyphsMeta;
    if (!meta || !cellSize) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const colsG = cols;
    const rowsG = Math.ceil(meta.length / colsG);
    const displayW = colsG * cellSize.w;
    const displayH = rowsG * cellSize.h;
  const dprAtlas = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
  cvs.style.width = `${displayW}px`;
  cvs.style.height = `${displayH}px`;
  cvs.width = Math.max(1, Math.floor(displayW * dprAtlas));
  cvs.height = Math.max(1, Math.floor(displayH * dprAtlas));
  ctx.setTransform(dprAtlas, 0, 0, dprAtlas, 0, 0);
    ctx.clearRect(0, 0, displayW, displayH);
    // draw each glyph by copying from atlas canvas
    const atlas = canvasRef.current;
    if (!atlas) return;
    // atlas backing store DPR (source canvas)
    const atlasDpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
    for (let i = 0; i < meta.length; i++) {
      const g = meta[i];
  // source coords must be in backing-store pixels; prefer trimmed source if available
  const gxBacking = glyphsBackingState && glyphsBackingState[i];
  const sx = gxBacking && gxBacking.srcX ? Math.floor(gxBacking.srcX) : Math.floor(g.x * atlasDpr);
  const sy = gxBacking && gxBacking.srcY ? Math.floor(gxBacking.srcY) : Math.floor(g.y * atlasDpr);
  const sw = gxBacking && gxBacking.srcW ? Math.floor(gxBacking.srcW) : Math.floor(g.w * atlasDpr);
  const sh = gxBacking && gxBacking.srcH ? Math.floor(gxBacking.srcH) : Math.floor(g.h * atlasDpr);
      // destination coords are in CSS pixels (canvas transform set to dprAtlas)
      const dx = g.x;
      const dy = g.y;
      const dw = g.w;
      const dh = g.h;
      ctx.drawImage(atlas, sx, sy, sw, sh, dx, dy, dw, dh);
      // optional cell border
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.strokeRect(g.x, g.y, g.cellW, g.cellH);
    }
  }, [glyphsMeta, cellSize, cols, glyphsBackingState]);

  // handle click on glyph grid to select a glyph for editing
  const onGlyphGridClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!cellSize || !glyphsMeta) return;
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const colW = cellSize.w;
    const rowH = cellSize.h;
    const col = Math.floor(cx / colW);
    const row = Math.floor(cy / rowH);
    const idx = row * cols + col;
    if (idx >= 0 && idx < glyphsMeta.length) setSelectedGlyphIndex(idx);
  };

  useEffect(() => { renderGlyphGrid(); }, [renderGlyphGrid, glyphsMeta, cellSize, cols]);

  // Export BMFont (.fnt) plain text + atlas.png
  const exportFnt = () => {
    if ((!glyphsMeta && !glyphsBackingState) || !cellSize || !atlasUrl) return;
    // Build a basic .fnt format (text)
    // Prefer backing-store glyph coords so .fnt matches the PNG atlas pixels
    const atlasCanvas = canvasRef.current;
    const scaleW = Math.floor((atlasCanvas?.width || 1));
    const scaleH = Math.floor((atlasCanvas?.height || 1));
    const atlasCssW = atlasCanvas ? (atlasCanvas.clientWidth || (cols * cellSize.w)) : (cols * cellSize.w);
    const atlasDpr = atlasCanvas ? (atlasCanvas.width / Math.max(1, atlasCssW)) : 1;

    // Build source glyph list in backing-store pixels
    let srcGlyphs: Array<any> = [];
    if (glyphsBackingState && glyphsBackingState.length) {
      srcGlyphs = glyphsBackingState;
    } else if (glyphsMeta && glyphsMeta.length) {
      srcGlyphs = glyphsMeta.map((g, i) => ({ ch: g.ch, x: Math.floor(g.x * atlasDpr), y: Math.floor(g.y * atlasDpr), w: Math.floor(g.w * atlasDpr), h: Math.floor(g.h * atlasDpr), cellW: Math.floor(g.cellW * atlasDpr), cellH: Math.floor(g.cellH * atlasDpr), col: i % cols, row: Math.floor(i / cols) }));
    } else {
      return;
    }

    const lineHeight = srcGlyphs.length ? srcGlyphs[0].cellH : Math.floor(cellSize.h * atlasDpr);
    let out = '';
    out += `info face=\"${fontFamily}\" size=${size} bold=0 italic=0 charset=\"\" unicode=0 stretchH=100 smooth=1 aa=1 padding=0,0,0,0 spacing=1,1\n`;
    out += `common lineHeight=${lineHeight} base=0 scaleW=${scaleW} scaleH=${scaleH} pages=1 packed=0\n`;
    out += `page id=0 file=\"bitmap-font.png\"\n`;
    out += `chars count=${srcGlyphs.length}\n`;
    for (let i = 0; i < srcGlyphs.length; i++) {
      const g: any = srcGlyphs[i];
      const charId = g.ch.charCodeAt(0);
  // g.x/g.y/g.w/g.h are backing-store pixels
  const gxoff = (g.xoffset !== undefined) ? g.xoffset : 0;
  const gyoff = (g.yoffset !== undefined) ? g.yoffset : 0;
  const gxadv = (g.xadvance !== undefined) ? g.xadvance : g.w;
  out += `char id=${charId} x=${g.x} y=${g.y} width=${g.w} height=${g.h} xoffset=${gxoff} yoffset=${gyoff} xadvance=${gxadv} page=0 chnl=0\n`;
    }
    const blob = new Blob([out], { type: 'text/plain' });
    // download and revoke temporary URL automatically
    downloadBlobTemporary(blob, 'bitmap-font.fnt');
  };

  const download = (url?: string, name = 'bitmap-font') => {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="hud-panel p-4 flex flex-col gap-4">
      <h1 className="font-pixel text-retro-accent text-sm">Bitmap Font Generator</h1>
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div className="flex flex-col gap-2 w-full sm:w-72 sm:flex-shrink-0 text-[10px] font-pixel">
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Font Family</span>
            <select title="Choose the font family used to render glyphs" className="bg-retro-panel border border-gray-700 px-2 py-1" value={fontFamily} onChange={e=> setFontFamily(e.target.value)}>
              {FONT_FAMILIES.map(f => <option key={f} value={f}>{f.split(',')[0]}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Font Style</span>
            <select title="Font style (normal, italic, bold, etc.) applied to the chosen family" className="bg-retro-panel border border-gray-700 px-2 py-1" value={fontStyle} onChange={e=> setFontStyle(e.target.value)}>
              {FONT_STYLES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Size ({size}px)</span>
            <input title="Set the font size (pixels) used when rendering glyphs" type="range" min={8} max={64} step={1} value={size} onChange={e => setSize(Number(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Outline ({outline}px)</span>
            <input title="Add an outline (stroke) around glyphs" type="range" min={0} max={8} step={1} value={outline} onChange={e=> setOutline(parseInt(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Shadow ({shadow}px)</span>
            <input title="Drop shadow offset (pixels) applied behind glyphs" type="range" min={0} max={6} step={1} value={shadow} onChange={e=> setShadow(parseInt(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Padding ({padding}px)</span>
            <input title="Padding inside each glyph cell (pixels) to avoid clipping effects" type="range" min={0} max={8} step={1} value={padding} onChange={e=> setPadding(parseInt(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Atlas Columns ({cols})</span>
            <input title="Number of columns in the generated atlas grid" type="range" min={8} max={32} step={1} value={cols} onChange={e=> setCols(parseInt(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Characters</span>
            <textarea title="List of characters to include in the atlas (one string)" className="bg-retro-panel border border-gray-700 p-2 h-28" value={chars} onChange={e=> setChars(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <div title="Outline color picker"><PopoverPicker color={outlineColor} onChange={setOutlineColor} /></div>
            </div>
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Shadow Color</span>
            <div className="flex items-center gap-2">
              <div title="Shadow color picker"><PopoverPicker color={shadowColor} onChange={setShadowColor} /></div>
            </div>
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Fill Mode</span>
            <select title="Choose fill type for glyphs (solid, gradient, radial)" className="bg-retro-panel border border-gray-700 px-2 py-1" value={fillMode} onChange={e => setFillMode(e.target.value as any)}>
              <option value="solid">Solid</option>
              <option value="linear">Linear Gradient</option>
              <option value="radial">Radial Gradient</option>
              <option value="multi">Multi (linear)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Gradient Start</span>
            <div className="flex items-center gap-2">
              <div title="Gradient start color"><PopoverPicker color={gradStart} onChange={setGradStart} /></div>
            </div>
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Gradient End</span>
            <div className="flex items-center gap-2">
              <div title="Gradient end color"><PopoverPicker color={gradEnd} onChange={setGradEnd} /></div>
            </div>
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Glow ({glow}px)</span>
            <input title="Glow blur radius (pixels) applied around glyphs" type="range" min={0} max={32} step={1} value={glow} onChange={e => setGlow(parseInt(e.target.value))} />
            <div className="flex items-center gap-2 mt-1">
              <div title="Glow color picker"><PopoverPicker color={glowColor} onChange={setGlowColor} /></div>
            </div>
          </label>
          <label className="flex items-center gap-2">
            <input title="Toggle emboss (light/dark offset) effect" type="checkbox" checked={emboss} onChange={e => setEmboss(e.target.checked)} />
            <span className="uppercase tracking-wide">Emboss</span>
            <input title="Emboss offset (pixels)" type="range" min={0} max={4} step={1} value={embossOffset} onChange={e => setEmbossOffset(parseInt(e.target.value))} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Foreground</span>
            <div className="flex items-center gap-2">
              <div title="Foreground (fill) color picker"><PopoverPicker color={fg} onChange={setFg} /></div>
            </div>
          </label>
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-wide">Background</span>
            <div className="flex items-center gap-2">
              <div title="Background color for the atlas preview"><PopoverPicker color={bg} onChange={setBg} /></div>
            </div>
          </label>
          <div className="flex gap-2 mt-2">
            <Button title="Download the generated atlas PNG" size="sm" variant="primary" onClick={()=>download(atlasUrl, 'bitmap-font.png')}>Export PNG</Button>
            <Button title="Download metadata (glyph positions) as JSON" size="sm" variant="accent2" onClick={()=>download(jsonUrl, 'bitmap-font.json')}>Export JSON</Button>
            <Button title="Download PNG+JSON+.fnt as ZIP" size="sm" variant="primary" onClick={async () => {
              // create zip: include atlas png, json, and fnt
              const zip = new JSZip();
              // fetch atlas blob by URL
              if (atlasUrl) {
                const resp = await fetch(atlasUrl);
                const b = await resp.blob();
                zip.file('bitmap-font.png', b);
              }
              if (jsonUrl) {
                const resp = await fetch(jsonUrl);
                const jb = await resp.blob();
                zip.file('bitmap-font.json', jb);
              }
              // include .fnt
              // generate .fnt text the same way exportFnt does
              const fntText = (() => {
                if ((!glyphsMeta && !glyphsBackingState) || !cellSize) return null;
                const atlasCanvas = canvasRef.current;
                const scaleW = Math.floor((atlasCanvas?.width || 1));
                const scaleH = Math.floor((atlasCanvas?.height || 1));
                const atlasCssW = atlasCanvas ? (atlasCanvas.clientWidth || (cols * cellSize.w)) : (cols * cellSize.w);
                const atlasDpr = atlasCanvas ? (atlasCanvas.width / Math.max(1, atlasCssW)) : 1;
                let srcGlyphs: Array<any> = [];
                if (glyphsBackingState && glyphsBackingState.length) {
                  srcGlyphs = glyphsBackingState;
                } else if (glyphsMeta && glyphsMeta.length) {
                  srcGlyphs = glyphsMeta.map((g, i) => ({ ch: g.ch, x: Math.floor(g.x * atlasDpr), y: Math.floor(g.y * atlasDpr), w: Math.floor(g.w * atlasDpr), h: Math.floor(g.h * atlasDpr), cellW: Math.floor(g.cellW * atlasDpr), cellH: Math.floor(g.cellH * atlasDpr), col: i % cols, row: Math.floor(i / cols) }));
                } else {
                  return null;
                }
                const lineHeight = srcGlyphs.length ? srcGlyphs[0].cellH : Math.floor(cellSize.h * atlasDpr);
                let out = '';
                out += `info face=\"${fontFamily}\" size=${size} bold=0 italic=0 charset=\"\" unicode=0 stretchH=100 smooth=1 aa=1 padding=0,0,0,0 spacing=1,1\n`;
                out += `common lineHeight=${lineHeight} base=0 scaleW=${scaleW} scaleH=${scaleH} pages=1 packed=0\n`;
                out += `page id=0 file=\"bitmap-font.png\"\n`;
                out += `chars count=${srcGlyphs.length}\n`;
                for (let i = 0; i < srcGlyphs.length; i++) {
                  const g: any = srcGlyphs[i];
                  const charId = g.ch.charCodeAt(0);
                  out += `char id=${charId} x=${g.x} y=${g.y} width=${g.w} height=${g.h} xoffset=0 yoffset=0 xadvance=${g.w} page=0 chnl=0\n`;
                }
                return out;
              })();
              if (fntText) zip.file('bitmap-font.fnt', fntText);
              const content = await zip.generateAsync({ type: 'blob' });
              downloadBlobTemporary(content, 'bitmap-font-bundle.zip');
            }}>Export ZIP</Button>
            <Button title="Toggle trimming of glyphs to tight bounds" size="sm" onClick={() => setTrimGlyphs(s => !s)}>{trimGlyphs ? 'Disable Trim' : 'Enable Trim'}</Button>
            <Button title="Toggle the glyph grid preview" size="sm" onClick={() => setShowGlyphGrid(s => !s)}>{showGlyphGrid ? 'Hide' : 'Show'} Glyph Grid</Button>
            <Button title="Export a BMFont .fnt file (plain text)" size="sm" variant="accent2" onClick={exportFnt}>Export .fnt</Button>
          </div>
          <details className="mt-2 text-[11px]">
            <summary className="cursor-pointer">Help — Controls</summary>
            <div className="mt-2 grid gap-1 text-[11px]">
              <div><strong>Font Family:</strong> choose the font used to render glyphs.</div>
              <div><strong>Font Style:</strong> normal/italic/bold variants.</div>
              <div><strong>Size:</strong> font size in pixels; affects cell height.</div>
              <div><strong>Outline / Shadow / Glow:</strong> visual effects applied to glyphs; increase padding if clipping occurs.</div>
              <div><strong>Padding:</strong> extra spacing inside each glyph cell (prevents clipping).</div>
              <div><strong>Atlas Columns:</strong> number of columns in the generated atlas grid.</div>
              <div><strong>Characters:</strong> string of characters to include in the atlas.</div>
              <div><strong>Fill Mode / Gradient:</strong> choose solid or gradient fills for glyphs.</div>
              <div><strong>Export buttons:</strong> save PNG, JSON metadata, or BMFont .fnt file.</div>
            </div>
          </details>
        </div>
        <div className="flex flex-col gap-2 w-full sm:flex-1">
          <Panel className="p-2">
            <span className="uppercase text-[10px] opacity-70">Preview</span>
            <input
              type="text"
              className="w-full bg-retro-panel border border-gray-700 p-2 mb-2 text-xs font-pixel"
              value={previewText}
              onChange={e => setPreviewText(e.target.value)}
              placeholder="Type a sentence to preview..."
            />
            <div className="p-2 rounded" style={{ background: 'repeating-linear-gradient(45deg, #bbb 0px, #bbb 8px, #eee 8px, #eee 16px)', borderRadius: '0.5rem', minHeight: '48px', maxHeight: '240px', overflow: 'auto' }}>
              <canvas ref={previewCanvasRef} className="w-full max-w-full" style={{ background: 'none', display: 'block' }} />
            </div>
            <div className="mt-2">
              <span className="uppercase text-[10px] opacity-70">Atlas Preview</span>
              <div style={{ background: 'repeating-linear-gradient(45deg, #bbb 0px, #bbb 8px, #eee 8px, #eee 16px)', borderRadius: '0.5rem' }}>
                <canvas ref={canvasRef} className="w-full max-w-full" style={{ background: 'none' }} />
              </div>
          {selectedGlyphIndex !== null && glyphsMeta && glyphsMeta[selectedGlyphIndex] && (
            <div className="mt-2 p-2 bg-retro-panel border border-gray-700">
              <div className="text-[10px] uppercase">Glyph Editor</div>
              <div className="text-xs mt-1">Char: <strong>{glyphsMeta[selectedGlyphIndex].ch}</strong> (index {selectedGlyphIndex})</div>
              <div className="grid grid-cols-2 gap-2 mt-2 text-[11px]">
                <label className="flex flex-col gap-1">
                  <span className="opacity-70">xoffset</span>
                  <input type="number" className="bg-retro-panel border border-gray-700 p-1 text-[11px]" value={(glyphOverrides[selectedGlyphIndex]?.xoffset ?? 0)} onChange={e => {
                    const v = parseInt(e.target.value) || 0;
                    setGlyphOverrides(prev => { const copy = prev.slice(); copy[selectedGlyphIndex] = { ...(copy[selectedGlyphIndex] || {}), xoffset: v }; return copy; });
                  }} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="opacity-70">yoffset</span>
                  <input type="number" className="bg-retro-panel border border-gray-700 p-1 text-[11px]" value={(glyphOverrides[selectedGlyphIndex]?.yoffset ?? 0)} onChange={e => {
                    const v = parseInt(e.target.value) || 0;
                    setGlyphOverrides(prev => { const copy = prev.slice(); copy[selectedGlyphIndex] = { ...(copy[selectedGlyphIndex] || {}), yoffset: v }; return copy; });
                  }} />
                </label>
                <label className="flex flex-col gap-1 col-span-2">
                  <span className="opacity-70">xadvance</span>
                  <input type="number" className="bg-retro-panel border border-gray-700 p-1 text-[11px]" value={(glyphOverrides[selectedGlyphIndex]?.xadvance ?? Math.ceil(glyphsMeta[selectedGlyphIndex].w))} onChange={e => {
                    const v = parseInt(e.target.value) || 0;
                    setGlyphOverrides(prev => { const copy = prev.slice(); copy[selectedGlyphIndex] = { ...(copy[selectedGlyphIndex] || {}), xadvance: v }; return copy; });
                  }} />
                </label>
              </div>
              <div className="mt-2 flex gap-2">
                <Button size="sm" onClick={() => setSelectedGlyphIndex(null)}>Close</Button>
                <Button size="sm" variant="primary" onClick={() => {
                  // apply override to glyph backing state if available
                  if (!glyphsBackingState) return;
                  const idx = selectedGlyphIndex;
                  const gback = glyphsBackingState[idx];
                  const over = glyphOverrides[idx] || {};
                  const copy = glyphsBackingState.slice();
                  copy[idx] = { ...gback, xoffset: over.xoffset ?? 0, yoffset: over.yoffset ?? 0, xadvance: over.xadvance ?? gback.w };
                  setGlyphsBackingState(copy);
                }}>Apply</Button>
              </div>
            </div>
          )}
              {showGlyphGrid && (
                <div className="mt-2" style={{ background: 'repeating-linear-gradient(45deg, #ddd 0px, #ddd 8px, #fafafa 8px, #fafafa 16px)', borderRadius: '0.5rem', marginTop: '8px' }}>
                  <span className="uppercase text-[10px] text-retro-accent font-bold" style={{ WebkitTextStroke: '0.8px rgba(0,0,0,0.6)', textShadow: '0 1px 0 rgba(0,0,0,0.6), 0 2px 6px rgba(0,0,0,0.6)' }}>Glyph Grid</span>
                  <div className="text-[11px] text-retro-accent font-bold mt-1" style={{ WebkitTextStroke: '0.6px rgba(0,0,0,0.55)', textShadow: '0 1px 0 rgba(0,0,0,0.5)' }}>Click any glyph in the grid to edit its offsets and advance.</div>
                  <canvas ref={glyphGridCanvasRef} onClick={onGlyphGridClick} title="Click a glyph to edit its offsets and advance" aria-label="Glyph grid; click a glyph to edit" className="w-full max-w-full" style={{ background: 'none', display: 'block', cursor: 'pointer' }} />
                </div>
              )}
            </div>
          </Panel>
  </div>
      </div>
    </div>
  );
}

// cleanup object URLs on unmount
// (outside the component body is not allowed; add effect inside component instead)