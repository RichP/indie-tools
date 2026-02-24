"use client";
import { useEffect, useState } from 'react';
import { getXP } from '@/lib/xp';
import { events } from '@/lib/events';

export default function XPBar() {
  const [xp, setXp] = useState(0);
  useEffect(() => {
    setXp(getXP());
  const off = events.on('xp-update', ({ xp })=> setXp(xp));
  return () => off();
  }, []);

  const level = Math.floor(xp / 100) + 1;
  const levelXP = xp % 100;
  const pct = Math.min(100, (levelXP / 100) * 100);

  return (
    <div className="w-full max-w-md mx-auto my-4">
      <div className="text-xs font-pixel mb-1 tracking-wide">Level {level} / XP {xp}</div>
      <div className="h-4 bg-gray-700 rounded pixel-border overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-retro-accent to-retro-accent2 transition-all duration-500"
          style={{ width: pct + '%' }}
        />
      </div>
    </div>
  );
}
