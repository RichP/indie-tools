import React, { useRef, useState } from "react";
import { RgbaColorPicker } from "react-colorful";
import type { RgbaColor } from "./Client";

export default function PopoverPicker({ color, onChange }: { color: RgbaColor; onChange: (c: RgbaColor) => void }) {
  const [open, setOpen] = useState(false);
  const popover = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Convert RGBA to CSS string
  const rgbaString = `rgba(${color.r},${color.g},${color.b},${color.a})`;

  // Close popover on outside click
  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        popover.current &&
        !popover.current.contains(e.target as Node) &&
        button.current &&
        !button.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <button
        ref={button}
        type="button"
        style={{
          width: 28,
          height: 28,
          borderRadius: 6,
          border: "1px solid #888",
          background: rgbaString,
          cursor: "pointer",
          boxShadow: "0 0 0 1px #ccc"
        }}
        onClick={() => setOpen((o) => !o)}
        aria-label="Pick color"
      />
      {open && (
        <div
          ref={popover}
          style={{
            position: "absolute",
            zIndex: 10,
            top: 36,
            left: 0,
            background: "#fff",
            border: "1px solid #ccc",
            borderRadius: 8,
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            padding: 12
          }}
        >
          <RgbaColorPicker color={color} onChange={onChange} />
        </div>
      )}
    </div>
  );
}
