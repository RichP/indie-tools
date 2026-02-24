"use client";
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { events } from '@/lib/events';

interface Toast { id:number; msg:string; }

export default function XPToast(){
  const [toasts,setToasts]=useState<Toast[]>([]);
  useEffect(()=>{
    const off = events.on('xp-update', ({ delta })=> {
      const id=Date.now()+Math.random();
      setToasts(t=>[...t,{id, msg:`+${delta ?? 10} XP!`}]);
      setTimeout(()=> setToasts(t=> t.filter(x=> x.id!==id)), 2000);
    });
    return ()=> off();
  },[]);
  return (
    <div className="fixed top-14 right-4 flex flex-col gap-2 z-50 pointer-events-none">
      <AnimatePresence initial={false}>
        {toasts.map(t=> (
          <motion.div
            key={t.id}
            initial={{ opacity:0, y:-8, scale:0.9 }}
            animate={{ opacity:1, y:0, scale:1 }}
            exit={{ opacity:0, y:-8, scale:0.9 }}
            transition={{ duration:0.25 }}
            className="px-3 py-2 text-[10px] font-pixel bg-retro-accent text-black pixel-border shadow-lg"
          >
            {t.msg}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
