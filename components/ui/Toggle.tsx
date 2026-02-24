"use client";
import React from 'react';

export default function Toggle({
  checked,
  onChange,
  label,
  className = '',
  ...props
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: React.ReactNode;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'checked' | 'type'>) {
  return (
    <label className={`inline-flex items-center gap-2 ${className}`}>
      <input
        type="checkbox"
        className="appearance-none w-8 h-4 bg-black/40 border border-gray-700 rounded-full relative outline-none focus:ring-1 focus:ring-retro-accent"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        {...props}
      />
      {label && <span className="text-[10px]">{label}</span>}
    </label>
  );
}
