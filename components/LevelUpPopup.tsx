"use client";
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { events } from '@/lib/events';

export default function LevelUpPopup(){
  const [level,setLevel]=useState<number|null>(null);
  useEffect(()=>{
  const h=({ xp }: { xp:number })=>{
      const newLevel = Math.floor(xp/100)+1;
      const prev = Number(sessionStorage.getItem('igdth_prev_level')||'1');
      if(newLevel>prev){
        setLevel(newLevel);
        setTimeout(()=> setLevel(null), 3000);
      }
      sessionStorage.setItem('igdth_prev_level', String(newLevel));
    };
  const off = events.on('xp-update', h as any);
  return ()=> off();
  },[]);
  return (
    <AnimatePresence>
      {level!==null && (
        <motion.div className="fixed inset-0 flex items-center justify-center pointer-events-none z-50"
          initial={{ opacity:0 }}
          animate={{ opacity:1 }}
          exit={{ opacity:0 }}
        >
          <motion.div
            initial={{ scale:0.6, rotate:-5 }}
            animate={{ scale:1, rotate:0 }}
            exit={{ scale:0.6, opacity:0 }}
            transition={{ type:'spring', stiffness:220, damping:18 }}
            className="px-6 py-4 bg-retro-accent text-black font-pixel text-xs pixel-border shadow-lg"
          >
            LEVEL UP! → LV {level}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
