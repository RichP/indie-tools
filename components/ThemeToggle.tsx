"use client";
import { useEffect, useState } from 'react';
import { addXP } from '@/lib/xp';

export default function ThemeToggle(){
  const [theme,setTheme] = useState<'dark'|'light'>('dark');
  const [rewarded,setRewarded] = useState(false);
  useEffect(()=>{
    if(typeof window === 'undefined') return;
    const saved = localStorage.getItem('igdth_theme');
    if(saved === 'light'){
      document.documentElement.classList.add('theme-light');
      setTheme('light');
    }
  },[]);
  function toggle(){
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if(next === 'light') document.documentElement.classList.add('theme-light');
    else document.documentElement.classList.remove('theme-light');
    localStorage.setItem('igdth_theme', next);
    if(!rewarded){
      addXP({ tool: 'theme-toggle', amount: 5 });
      setRewarded(true);
    }
  }
  return (
    <button onClick={toggle} aria-label="Toggle theme" className="font-pixel text-[10px] px-3 py-2 bg-retro-panel border border-gray-700 hover:border-retro-accent transition-colors">
      {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
    </button>
  );
}
