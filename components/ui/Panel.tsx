"use client";
import React from 'react';

export default function Panel({ title, actions, children, className = '' }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
  <div className={`panel-root bg-retro-panel border border-gray-700 p-2 pixel-border sparkle-hover ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between">
          <div className="text-gray-300 text-[11px] font-pixel">{title}</div>
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}
