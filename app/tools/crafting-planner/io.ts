export type ScenarioV2 = { version: 2; items: any[]; recipes: any[]; tiers: any[]; stations: any[] };

export function buildShareHash(data: ScenarioV2): string {
  try {
    const json = JSON.stringify(data);
    const enc = btoa(unescape(encodeURIComponent(json)));
    return `#craft=${enc}`;
  } catch {
    return '';
  }
}

export function parseShareHash(hash: string): ScenarioV2 | null {
  try {
    if(!hash || !hash.startsWith('#craft=')) return null;
    const enc = hash.slice(7);
    const json = decodeURIComponent(escape(atob(enc)));
    const data = JSON.parse(json);
    if(data && data.version === 2) return data as ScenarioV2;
    return null;
  } catch {
    return null;
  }
}
