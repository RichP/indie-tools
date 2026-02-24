type Listener<T=any> = (payload:T)=> void;

interface EventMap {
  'xp-update': { xp:number; delta?:number };
  'streak-update': { streak:number; bonus:number };
  'quest-update': { daily: any[] };
  'quest-complete': { id:string };
  'prestige': { tokens:number; prestiges:number };
  'skill-unlock': { id:string };
}

class EventBus {
  private listeners: Record<string, Set<Listener<any>>> = {};
  on<K extends keyof EventMap>(event:K, fn:Listener<EventMap[K]>) {
    (this.listeners[event as string] ||= new Set()).add(fn as any);
    return () => this.off(event, fn);
  }
  off<K extends keyof EventMap>(event:K, fn:Listener<EventMap[K]>) {
    this.listeners[event as string]?.delete(fn as any);
  }
  emit<K extends keyof EventMap>(event:K, payload:EventMap[K]) {
    this.listeners[event as string]?.forEach(fn=> fn(payload));
    if(typeof window !== 'undefined'){
      window.dispatchEvent(new CustomEvent(event as string, { detail: payload }));
    }
  }
}

export const events = new EventBus();
