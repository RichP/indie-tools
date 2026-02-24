"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import type { Route } from "next";

export interface ToolCardProps {
  name: string;
  description: string;
  href: Route;
  icon?: string;
}

const MotionLink = motion(
  React.forwardRef<HTMLAnchorElement, React.ComponentProps<typeof Link>>(
    (props, ref) => <Link ref={ref} {...props} />
  )
);

export default function ToolCard({
  name,
  description,
  href,
  icon,
}: ToolCardProps) {
  const [anim, setAnim] = useState(false);
  const [uses, setUses] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = "igdth_tool_uses";
    const raw = localStorage.getItem(key);

    try {
      const map = raw ? JSON.parse(raw) : {};
      if (map[href] !== undefined) setUses(map[href]);
      else setUses(undefined);
    } catch {}
  }, [href]);

  let badge: string | null = null;
  if (uses === undefined || uses === 0) badge = "NEW";
  else if (uses < 5) badge = uses + "x";
  else if (uses < 10) badge = "5+";
  else if (uses < 25) badge = "10+";
  else badge = "25+";

  return (
    <MotionLink
      href={href}
      onClick={() => {
        setAnim(true);
        setTimeout(() => setAnim(false), 1000);
      }}
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      whileHover={{
        scale: 1.03,
        borderColor: "var(--color-retro-accent)",
      }}
      whileTap={{ scale: 0.97 }}
      className={`relative group p-4 bg-retro-panel rounded border border-gray-700 hover:border-retro-accent transition-colors pixel-border sparkle-hover flex flex-col gap-2 ${
        anim ? "animate-bounceGlow" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        {icon && (
          <span className="text-retro-accent2 text-lg">{icon}</span>
        )}
        <h3 className="font-pixel text-[11px] tracking-tight text-retro-accent">
          {name}
        </h3>
        {badge && (
          <span className="ml-auto text-[10px] font-pixel px-2 py-0.5 chip-new">
            {badge}
          </span>
        )}
      </div>

      <p className="text-xs text-gray-400 leading-snug flex-1">
        {description}
      </p>

      <span className="text-[10px] font-pixel text-right text-retro-accent2 opacity-0 group-hover:opacity-100 transition-opacity">
        Enter →
      </span>
    </MotionLink>
  );
}