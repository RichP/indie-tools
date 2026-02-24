"use client";
import './fonts';
import Link from 'next/link';
import TopXPBar from './TopXPBar';
import dynamic from 'next/dynamic';
const XPToast = dynamic(()=> import('./XPToast'), { ssr:false });
const LevelUpPopup = dynamic(()=> import('./LevelUpPopup'), { ssr:false });
const ConfettiLayer = dynamic(()=> import('./ConfettiLayer'), { ssr:false });
const AchievementLayer = dynamic(()=> import('./AchievementLayer'), { ssr:false });
import React, { useEffect, useState } from 'react';
import { getSkills } from '@/lib/gamification';
const ThemeToggle = dynamic(()=> import('./ThemeToggle'), { ssr:false });
const AchievementsPanel = dynamic(()=> import('./AchievementsPanel'), { ssr:false });
const StreakBadge = dynamic(()=> import('./StreakBadge'), { ssr:false });
const QuestsPanel = dynamic(()=> import('./QuestsPanel'), { ssr:false });
const TokenBadge = dynamic(()=> import('./TokenBadge'), { ssr:false });

export default function Layout({ children }: { children: React.ReactNode }) {
  const [skillClasses,setSkillClasses]=useState('');
  useEffect(()=>{
    try {
      const skills = getSkills().unlocked;
      const cls:string[] = [];
      if(skills.includes('color_alt_theme')) cls.push('alt-accent');
      if(skills.includes('badge_glow')) cls.push('glow-badge');
      if(skills.includes('confetti_plus')) cls.push('confetti-plus');
      setSkillClasses(cls.join(' '));
    } catch {}
  },[]);
  return (
    <div className={`min-h-screen flex flex-col ${skillClasses}`}>
  <a href="#main-content" className="absolute left-2 top-2 -translate-y-16 focus:translate-y-0 transition-transform bg-retro-accent text-black font-pixel text-[10px] px-3 py-2 z-50">Skip to content</a>
      <TopXPBar />
      <header className="px-4 py-4 flex flex-col md:flex-row gap-4 md:items-center md:justify-between bg-retro-panel/90 backdrop-blur border-b border-gray-700">
        <div className="flex items-center gap-4 flex-wrap">
          <Link href="/" className="retro-heading text-retro-accent text-sm hover:underline tracking-tight text-glow">
            Indie Game Dev Tools Hub
          </Link>
          <StreakBadge />
          <TokenBadge />
        </div>
        <nav className="flex gap-4 text-xs font-pixel flex-wrap items-center">
          <Link href="/about" className="hover:text-retro-accent">About</Link>
          <Link href="/blog" className="hover:text-retro-accent">Blog</Link>
          <Link href="/leaderboard" className="hover:text-retro-accent">Leaderboard</Link>
          <ThemeToggle />
        </nav>
      </header>
  <main id="main-content" className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto">{children}</main>
      <footer className="text-[10px] font-pixel text-center py-6 text-gray-500">
        © {new Date().getFullYear()} Indie Game Dev Tools Hub — MVP
      </footer>
  <ConfettiLayer />
  <XPToast />
  <LevelUpPopup />
  <AchievementLayer />
  <AchievementsPanel />
  <QuestsPanel />
    </div>
  );
}
