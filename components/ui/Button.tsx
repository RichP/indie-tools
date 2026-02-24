"use client";
import React from 'react';

type Variant = 'primary' | 'secondary' | 'accent2' | 'ghost' | 'danger';
type Size = 'xs' | 'sm' | 'md';

export default function Button({
  children,
  variant = 'secondary',
  size = 'xs',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  const base = 'inline-flex items-center justify-center font-pixel focus:outline-none focus:ring-1 focus:ring-retro-accent disabled:opacity-40';
  const sizes: Record<Size, string> = {
    xs: 'text-[11px] px-2.5 py-1.5',
    sm: 'text-[12px] px-3.5 py-2',
    md: 'text-[13px] px-4.5 py-2.5',
  };
  const variants: Record<Variant, string> = {
    primary: 'bg-retro-accent text-black',
    accent2: 'bg-retro-accent2 text-black',
    secondary: 'bg-black/40 border border-gray-700 text-white',
    ghost: 'bg-transparent text-white hover:bg-white/5',
    danger: 'bg-red-600 text-white',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
