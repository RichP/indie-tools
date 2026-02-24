"use client";
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import ToolCard from './ToolCard';
import { Route } from 'next';

interface Tool { name:string; href:Route; description:string; icon?:string; }
export default function FeaturedToolsRotator({ tools }: { tools: Tool[] }){
  const [index,setIndex]=useState(0);
  useEffect(()=>{
    const id=setInterval(()=> setIndex(i=> (i+1)%tools.length), 4000);
    return ()=> clearInterval(id);
  },[tools.length]);
  const t=tools[index];
  return (
    <div className="hud-panel p-4 flex flex-col gap-2 relative overflow-hidden">
      <div className="text-[10px] font-pixel text-retro-accent2 tracking-wide">Featured Tool</div>
      <div className="relative min-h-[140px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={t.href}
            initial={{ opacity:0, x:20 }}
            animate={{ opacity:1, x:0 }}
            exit={{ opacity:0, x:-20 }}
            transition={{ duration:0.4, ease:'easeOut' }}
            className="absolute inset-0"
          >
            <ToolCard name={t.name} description={t.description} href={t.href} icon={t.icon} />
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex gap-1 mt-1">
        {tools.map((_,i)=>(<span key={i} className={`w-2 h-2 ${i===index?'bg-retro-accent':'bg-gray-600'} rounded-sm`} />))}
      </div>
    </div>
  );
}
