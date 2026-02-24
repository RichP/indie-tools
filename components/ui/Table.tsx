"use client";
import React from 'react';

export function Table({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <table className={`text-[10px] w-full ${className}`}>{children}</table>;
}

export function THead({ children }: { children: React.ReactNode }) {
  return <thead className="text-gray-400">{children}</thead>;
}

export function TR({ children, zebra }: { children: React.ReactNode; zebra?: boolean }) {
  return <tr className={zebra ? 'odd:bg-gray-800 even:bg-gray-900' : ''}>{children}</tr>;
}

export function TH({ children, align = 'left', scope = 'col' }: { children: React.ReactNode; align?: 'left' | 'right' | 'center'; scope?: 'col' | 'row' }) {
  return (
    <th scope={scope} className={`text-${align}`}>
      {children}
    </th>
  );
}

export function TD({ children, align = 'left' }: { children: React.ReactNode; align?: 'left' | 'right' | 'center' }) {
  return <td className={`text-${align}`}>{children}</td>;
}
