export interface Achievement {
  id:string; name:string; description:string; xpReward:number; condition:(ctx:EvalContext)=>boolean;
}
export interface EvalContext { xp:number; delta:number; uses:Record<string,number>; }

export const achievements: Achievement[] = [
  { id:'first_xp', name:'Getting Started', description:'Earn your first XP.', xpReward:0, condition:(c)=> c.xp>0 },
  { id:'tool_five', name:'Tool Tester', description:'Use any tool 5 times.', xpReward:20, condition:(c)=> Object.values(c.uses).some(v=> v>=5) },
  { id:'hundred_xp', name:'Rising Star', description:'Reach 100 total XP.', xpReward:50, condition:(c)=> c.xp>=100 },
];

const ACH_KEY='igdth_achievements';

export function loadUnlocked(): Set<string> {
  if(typeof window==='undefined') return new Set();
  try { return new Set(JSON.parse(localStorage.getItem(ACH_KEY)||'[]')); } catch { return new Set(); }
}
export function saveUnlocked(set:Set<string>){ if(typeof window==='undefined') return; localStorage.setItem(ACH_KEY, JSON.stringify([...set])); }
