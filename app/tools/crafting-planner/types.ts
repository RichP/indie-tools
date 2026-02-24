export type Item = {
  id: string;
  name: string;
  basePrice?: number;
};

export type Tier = { id: string; name: string; priceFactor: number };
export type Station = { id: string; name: string; speedBonusPct?: number };

export type Recipe = {
  id: string;
  name?: string;
  stationId?: string;
  outputs: { item: string; qty: number; tier?: string; chance?: number }[];
  inputs: { item: string; qty: number; tier?: string }[];
  timeSec?: number;
  machines?: number;
  enabled?: boolean;
  tags?: string[];
  priority?: number;
};

export type ScenarioV1 = { version: 1; items: any[]; recipes: any[] };
export type ScenarioV2 = {
  version: 2;
  items: Item[];
  recipes: Recipe[];
  tiers: Tier[];
  stations: Station[];
  altLocks?: Record<string, string>;
  meta?: { name?: string; author?: string; source?: string; license?: string };
};

export type Issue = { severity: 'error' | 'warn'; where: 'item' | 'tier' | 'station' | 'recipe'; id: string; message: string; fix?: { kind: string; payload: any } };
