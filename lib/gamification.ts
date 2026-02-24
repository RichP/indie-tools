// Basic gamification systems: streaks, quests, prestige, skill tree
import { addXP, getXP } from './xp';
import { events } from './events';

// Storage keys
const STREAK_KEY = 'igdth_streak'; // { last:string, count:number }
const QUEST_KEY = 'igdth_quests'; // { generated:string, daily:QuestInstance[], completed:string[] }
const PRESTIGE_KEY = 'igdth_prestige'; // { tokens:number, prestiges:number, season:number }
const SKILL_KEY = 'igdth_skills'; // { unlocked:string[] }

export interface StreakState { last:string; count:number; }
export interface QuestDef { id:string; name:string; desc:string; type:'xp'|'uses'|'multi'; target:number; rewardXP:number; }
export interface QuestInstance extends QuestDef { progress:number; done:boolean; }
export interface PrestigeState { tokens:number; prestiges:number; season:number; }
export interface SkillNode { id:string; name:string; cost:number; desc:string; requires?:string[]; }
export interface SkillState { unlocked:string[]; }

// Default quest pool
const questPool:QuestDef[] = [
  { id:'earn_200_xp', name:'XP Earner', desc:'Earn 200 XP today.', type:'xp', target:200, rewardXP:40 },
  { id:'use_10_tools', name:'Explorer', desc:'Perform 10 tool actions.', type:'uses', target:10, rewardXP:40 },
  { id:'use_palette_5', name:'Palette Practice', desc:'Use palette extractor 5 times.', type:'multi', target:5, rewardXP:40 },
];

// Simple cosmetic skill tree
export const skillTree:SkillNode[] = [
  { id:'color_alt_theme', name:'Alt Theme Accent', cost:1, desc:'Unlock an alternate accent color.' },
  { id:'badge_glow', name:'Badge Glow', cost:2, desc:'Add glow to achievement popups.', requires:['color_alt_theme'] },
  { id:'confetti_plus', name:'Confetti+ FX', cost:3, desc:'Enhanced confetti animation.', requires:['badge_glow'] },
];

function loadJSON<T>(key:string, fallback:T):T {
  if(typeof window==='undefined') return fallback;
  try { const raw = localStorage.getItem(key); if(!raw) return fallback; return { ...fallback, ...JSON.parse(raw) }; } catch { return fallback; }
}
function saveJSON<T>(key:string, value:T){ if(typeof window!=='undefined'){ localStorage.setItem(key, JSON.stringify(value)); } }

// Streak functions
export function getStreak():StreakState { return loadJSON<StreakState>(STREAK_KEY, { last:'', count:0 }); }
export function updateStreak():StreakState {
  if(typeof window==='undefined') return { last:'', count:0 };
  const today = new Date().toISOString().slice(0,10);
  const s = getStreak();
  if(s.last === today) return s; // already updated today
  if(s.last){
    const prev = new Date(s.last); const cur = new Date(today);
    const diff = (cur.getTime()-prev.getTime())/86400000;
    if(diff === 1){ s.count += 1; } else if(diff > 1){ s.count = 1; } // streak reset
  } else { s.count = 1; }
  s.last = today; saveJSON(STREAK_KEY, s);
  // Bonus XP: 5 * streak day capped 50
  const bonus = Math.min(50, 5 * s.count);
  addXP({ tool:'streak', amount: bonus });
  events.emit('streak-update', { streak: s.count, bonus });
  return s;
}

// Quest generation (3 dailies)
interface QuestState { generated:string; daily:QuestInstance[]; completed:string[]; }
function generateQuests():QuestInstance[]{
  const shuffled = [...questPool].sort(()=> Math.random()-0.5).slice(0,3);
  return shuffled.map(q=> ({ ...q, progress:0, done:false }));
}
export function getQuestState():QuestState { return loadJSON<QuestState>(QUEST_KEY, { generated:'', daily:[], completed:[] }); }

export function ensureDailyQuests():QuestState {
  const today = new Date().toISOString().slice(0,10);
  const qs = getQuestState();
  if(qs.generated !== today){
    qs.generated = today; qs.daily = generateQuests(); qs.completed = [];
    saveJSON(QUEST_KEY, qs);
  }
  return qs;
}

export function progressQuests(ctx:{ xp:number; uses:Record<string,number>; delta:number }){
  const qs = ensureDailyQuests();
  let changed=false;
  for(const qi of qs.daily){
    if(qi.done) continue;
    if(qi.type==='xp'){
      qi.progress = ctx.xp; // total xp vs target
    } else if(qi.type==='uses'){
      const totalUses = Object.values(ctx.uses).reduce((a,b)=> a+b,0);
      qi.progress = totalUses;
    } else if(qi.type==='multi'){
      // palette extractor uses
      qi.progress = ctx.uses['/tools/palette-extractor'] || 0;
    }
    if(qi.progress >= qi.target){
      qi.done = true; qs.completed.push(qi.id); addXP({ tool:'quest:'+qi.id, amount: qi.rewardXP }); changed=true;
      events.emit('quest-complete', { id:qi.id });
    }
  }
  if(changed) saveJSON(QUEST_KEY, qs);
  else saveJSON(QUEST_KEY, qs);
  events.emit('quest-update', { daily: qs.daily });
  return qs;
}

// Prestige
export function getPrestige():PrestigeState { return loadJSON<PrestigeState>(PRESTIGE_KEY, { tokens:0, prestiges:0, season:1 }); }
export function canPrestige():boolean { return getXP() >= 10000; }
export function doPrestige(){
  if(!canPrestige()) return false;
  const p = getPrestige();
  p.tokens += 1; p.prestiges += 1; saveJSON(PRESTIGE_KEY, p);
  // Soft reset XP and usages
  localStorage.removeItem('igdth_xp');
  localStorage.removeItem('igdth_tool_uses');
  addXP({ tool:'prestige-reset', amount:0 });
  events.emit('prestige', { tokens:p.tokens, prestiges:p.prestiges });
  return true;
}

// Skills
export function getSkills():SkillState { return loadJSON<SkillState>(SKILL_KEY, { unlocked:[] }); }
export function unlockSkill(id:string){
  const p = getPrestige();
  const s = getSkills();
  if(s.unlocked.includes(id)) return false;
  const node = skillTree.find(n=> n.id===id); if(!node) return false;
  if(node.requires && !node.requires.every(r=> s.unlocked.includes(r))) return false;
  if(p.tokens < node.cost) return false;
  // spend tokens
  p.tokens -= node.cost; saveJSON(PRESTIGE_KEY, p);
  s.unlocked.push(id); saveJSON(SKILL_KEY, s);
  events.emit('skill-unlock', { id });
  events.emit('prestige', { tokens:p.tokens, prestiges:p.prestiges });
  addXP({ tool:'skill:'+id, amount: 25 });
  return true;
}

// Hook into xp updates to evaluate streak/quests
if(typeof window !== 'undefined'){
  events.on('xp-update', ({ xp, delta })=>{
    try {
      // streak check: run only once per day per session when xp gained
      updateStreak();
      const usesRaw = localStorage.getItem('igdth_tool_uses');
      const uses = usesRaw? JSON.parse(usesRaw):{};
      progressQuests({ xp, delta: delta||0, uses });
    } catch {}
  });
}
