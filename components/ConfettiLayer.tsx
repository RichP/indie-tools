"use client";
import { useEffect, useRef, useCallback } from 'react';
import { getSkills } from '@/lib/gamification';
import { events } from '@/lib/events';

interface Particle {
  x:number; y:number; vx:number; vy:number; life:number; ttl:number; size:number; color:string; rot:number; vr:number; shape:number;
}

export default function ConfettiLayer(){
  const canvasRef = useRef<HTMLCanvasElement|null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number| null>(null);
  const runningRef = useRef(false);
  const prevLevelRef = useRef<number|null>(null);

  function resize(){
    const c = canvasRef.current; if(!c) return; const dpr = window.devicePixelRatio||1;
    c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr; c.style.width = window.innerWidth+'px'; c.style.height = window.innerHeight+'px';
    const ctx = c.getContext('2d'); if(ctx){ ctx.setTransform(1,0,0,1,0,0); ctx.scale(dpr,dpr); }
  }

  const loop = useCallback(()=>{
    const c = canvasRef.current; if(!c){ runningRef.current=false; return; }
    const ctx = c.getContext('2d'); if(!ctx){ runningRef.current=false; return; }
    ctx.clearRect(0,0, c.width, c.height);
    const grav = 0.05;
    particlesRef.current.forEach(p=>{ p.life++; p.vy += grav; p.x += p.vx; p.y += p.vy; p.rot += p.vr; });
    particlesRef.current = particlesRef.current.filter(p=> p.life < p.ttl && p.y < window.innerHeight + 40);
    particlesRef.current.forEach(p=>{
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * Math.PI/180);
      ctx.fillStyle = p.color;
      if(p.shape===0){ ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size); }
      else { ctx.beginPath(); ctx.ellipse(0,0,p.size/2,p.size/3,0,0,Math.PI*2); ctx.fill(); }
      ctx.restore();
    });
    if(particlesRef.current.length===0){ runningRef.current=false; return; }
    rafRef.current = requestAnimationFrame(loop);
  },[]);

  const startLoop = useCallback(()=>{ if(!runningRef.current){ runningRef.current = true; rafRef.current = requestAnimationFrame(loop); } },[loop]);

  const spawnBurst = useCallback((strong:boolean)=>{
    const skills = getSkills().unlocked;
    const plus = skills.includes('confetti_plus');
    const colors = plus? ['#fbbf24','#34d399','#60a5fa','#f472b6','#f87171','#c084fc','#fde68a','#ff8b3d','#9dffb0','#a78bfa'] : ['#fbbf24','#34d399','#60a5fa','#f472b6','#f87171','#c084fc','#fde68a'];
    const count = strong? (plus? 200:140) : (plus? 110:70);
    const centerX = window.innerWidth/2;
    const centerY = window.innerHeight/3;
    for(let i=0;i<count;i++){
      const angle = Math.random()*Math.PI*2;
      const speed = (strong? (3+Math.random()*4):(2+Math.random()*3));
      particlesRef.current.push({
        x:centerX,
        y:centerY,
        vx: Math.cos(angle)*speed,
        vy: Math.sin(angle)*speed - 2,
        life:0,
        ttl: 180 + Math.random()*60,
        size: 4 + Math.random()*4,
        color: colors[i%colors.length],
        rot: Math.random()*360,
        vr: (Math.random()*4-2),
        shape: Math.random()<0.5?0:1
      });
    }
    startLoop();
  },[startLoop]);

  // loop now memoized above

  // startLoop now memoized above

  useEffect(()=>{
    resize();
    window.addEventListener('resize', resize);
    const xp = Number(localStorage.getItem('igdth_xp')||'0');
    prevLevelRef.current = Math.floor(xp/100)+1;
    const handler = ({ xp: xpNow, delta = 0 }: { xp:number; delta?:number })=>{
      const newLevel = Math.floor(xpNow/100)+1;
      const prev = prevLevelRef.current ?? newLevel;
      const leveled = newLevel>prev;
      if(leveled){ spawnBurst(true); }
      else if(delta >= 40){ spawnBurst(false); }
      prevLevelRef.current = newLevel;
    };
    const off = events.on('xp-update', handler as any);
    return ()=> {
      window.removeEventListener('resize', resize);
      off();
      if(rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  },[spawnBurst]);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-40" />;
}
