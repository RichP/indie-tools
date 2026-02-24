import type { Item, Recipe, Tier, Station, ScenarioV2 } from './types';

export const PRESETS_META = [
  { id:'generic-farm', name:'Generic Farm Sim', description:'Fictional: crops, fertilizer, quality tiers' },
  { id:'generic-mining', name:'Generic Mining Survival', description:'Fictional: ore smelting and basic parts' },
  { id:'generic-horror', name:'Generic Horror Survival', description:'Fictional: crafting for survival — bandages, torches, tools' },
  { id:'generic-scifi', name:'Generic Sci-Fi', description:'Fictional: alloy, nanofiber, circuits and medkits' },
] as const;

export const GENERIC_TIERS: Tier[] = [
  { id:'normal', name:'Normal', priceFactor:1 },
  { id:'rare', name:'Rare', priceFactor:1.5 },
  { id:'epic', name:'Epic', priceFactor:3 },
];

export const GENERIC_FARM_SIM: ScenarioV2 = {
  version: 2,
  meta: { name:'Generic Farm Sim', author:'Built-in', license:'CC0-like (fictional data)' },
  items: [
    { id:'turnip_seeds', name:'Turnip Seeds', basePrice:10 },
    { id:'turnip', name:'Turnip', basePrice:30 },
    { id:'fert', name:'Fertilizer', basePrice:5 },
    { id:'quality_turnip', name:'Quality Turnip', basePrice:60 },
    { id:'wood', name:'Wood', basePrice:2 },
    { id:'fiber', name:'Fiber', basePrice:1 },
  ],
  tiers: GENERIC_TIERS,
  stations: [
    { id:'field', name:'Field', speedBonusPct:0 },
    { id:'bench', name:'Workbench', speedBonusPct:0 },
  ],
  recipes: [
    { id:'r_seed_to_turnip', name:'Grow Turnip', stationId:'field', timeSec:60, machines:1, enabled:true,
      outputs:[ { item:'turnip', qty:1, tier:'normal' } ],
      inputs:[ { item:'turnip_seeds', qty:1, tier:'normal' } ] },
    { id:'r_quality', name:'Fertilize Turnip', stationId:'field', timeSec:60, machines:1, enabled:true,
      outputs:[ { item:'quality_turnip', qty:1, tier:'rare' } ],
      inputs:[ { item:'turnip', qty:1, tier:'normal' }, { item:'fert', qty:1, tier:'normal' } ] },
    { id:'r_fert', name:'Make Fertilizer', stationId:'bench', timeSec:20, machines:1, enabled:true, priority:10, tags:['fast'],
      outputs:[ { item:'fert', qty:2, tier:'normal' } ],
      inputs:[ { item:'wood', qty:1, tier:'normal' }, { item:'fiber', qty:2, tier:'normal' } ] },
    { id:'r_fert_compost', name:'Compost Fertilizer', stationId:'bench', timeSec:30, machines:1, enabled:true, priority:5, tags:['renewable','slow'],
      outputs:[ { item:'fert', qty:2, tier:'normal' } ],
      inputs:[ { item:'fiber', qty:3, tier:'normal' } ] },
  ],
};

export const GENERIC_MINING_SURVIVAL: ScenarioV2 = {
  version: 2,
  meta: { name:'Generic Mining Survival', author:'Built-in', license:'CC0-like (fictional data)' },
  items: [
    { id:'ore', name:'Ore', basePrice:5 },
    { id:'coal', name:'Coal', basePrice:3 },
    { id:'ingot', name:'Ingot', basePrice:20 },
    { id:'gear', name:'Gear', basePrice:35 },
  ],
  tiers: GENERIC_TIERS,
  stations: [
    { id:'furnace', name:'Furnace', speedBonusPct:0 },
    { id:'anvil', name:'Anvil', speedBonusPct:0 },
  ],
  recipes: [
    { id:'r_smelting', name:'Smelt Ingot', stationId:'furnace', timeSec:30, machines:1, enabled:true, priority:8, tags:['baseline'],
      outputs:[ { item:'ingot', qty:1, tier:'normal' } ],
      inputs:[ { item:'ore', qty:2, tier:'normal' }, { item:'coal', qty:1, tier:'normal' } ] },
    { id:'r_smelting_fast', name:'Fast Smelt Ingot', stationId:'furnace', timeSec:20, machines:1, enabled:true, priority:10, tags:['fast'],
      outputs:[ { item:'ingot', qty:1, tier:'normal' } ],
      inputs:[ { item:'ore', qty:2, tier:'normal' }, { item:'coal', qty:2, tier:'normal' } ] },
    { id:'r_gears', name:'Forge Gear', stationId:'anvil', timeSec:20, machines:1, enabled:true,
      outputs:[ { item:'gear', qty:1, tier:'normal' } ],
      inputs:[ { item:'ingot', qty:2, tier:'normal' } ] },
  ],
};

export const GENERIC_HORROR_SURVIVAL: ScenarioV2 = {
  version: 2,
  meta: { name:'Generic Horror Survival', author:'Built-in', license:'CC0-like (fictional data)' },
  items: [
    { id:'wood', name:'Wood', basePrice:2 },
    { id:'cloth', name:'Cloth', basePrice:3 },
    { id:'alcohol', name:'Alcohol', basePrice:6 },
    { id:'scrap', name:'Scrap Metal', basePrice:4 },
    { id:'plank', name:'Plank', basePrice:5 },
    { id:'nails', name:'Nails', basePrice:3 },
    { id:'torch', name:'Torch', basePrice:8 },
    { id:'bandage', name:'Bandage', basePrice:12 },
    { id:'knife', name:'Improvised Knife', basePrice:20 },
  ],
  tiers: GENERIC_TIERS,
  stations: [
    { id:'workbench', name:'Workbench', speedBonusPct:0 },
    { id:'campfire', name:'Campfire', speedBonusPct:0 },
  ],
  recipes: [
    { id:'r_planks', name:'Make Planks', stationId:'workbench', timeSec:20, machines:1, enabled:true,
      outputs:[ { item:'plank', qty:2, tier:'normal' } ],
      inputs:[ { item:'wood', qty:1, tier:'normal' } ] },
    { id:'r_nails', name:'Make Nails', stationId:'workbench', timeSec:15, machines:1, enabled:true,
      outputs:[ { item:'nails', qty:4, tier:'normal' } ],
      inputs:[ { item:'scrap', qty:1, tier:'normal' } ] },
    { id:'r_torch', name:'Craft Torch', stationId:'campfire', timeSec:10, machines:1, enabled:true,
      outputs:[ { item:'torch', qty:1, tier:'normal' } ],
      inputs:[ { item:'plank', qty:1, tier:'normal' }, { item:'cloth', qty:1, tier:'normal' }, { item:'alcohol', qty:1, tier:'normal' } ] },
    { id:'r_bandage', name:'Craft Bandage', stationId:'workbench', timeSec:8, machines:1, enabled:true, priority:8, tags:['cheap'],
      outputs:[ { item:'bandage', qty:1, tier:'normal' } ],
      inputs:[ { item:'cloth', qty:2, tier:'normal' } ] },
    { id:'r_bandage_sterile', name:'Sterile Bandage', stationId:'workbench', timeSec:10, machines:1, enabled:true, priority:10, tags:['medical','sterile'],
      outputs:[ { item:'bandage', qty:1, tier:'normal' } ],
      inputs:[ { item:'cloth', qty:1, tier:'normal' }, { item:'alcohol', qty:1, tier:'normal' } ] },
    { id:'r_knife', name:'Improvised Knife', stationId:'workbench', timeSec:25, machines:1, enabled:true,
      outputs:[ { item:'knife', qty:1, tier:'normal' } ],
      inputs:[ { item:'scrap', qty:2, tier:'normal' }, { item:'cloth', qty:1, tier:'normal' } ] },
  ],
};

export const GENERIC_SCI_FI: ScenarioV2 = {
  version: 2,
  meta: { name:'Generic Sci-Fi', author:'Built-in', license:'CC0-like (fictional data)' },
  items: [
    { id:'ore', name:'Ore', basePrice:5 },
    { id:'carbon', name:'Carbon', basePrice:3 },
    { id:'alloy', name:'Alloy', basePrice:18 },
    { id:'nanofiber', name:'Nanofiber', basePrice:22 },
    { id:'plasteel', name:'Plasteel', basePrice:40 },
    { id:'circuit', name:'Circuit', basePrice:25 },
    { id:'medkit', name:'Medkit', basePrice:50 },
  ],
  tiers: GENERIC_TIERS,
  stations: [
    { id:'smelter', name:'Smelter', speedBonusPct:0 },
    { id:'fabricator', name:'Fabricator', speedBonusPct:0 },
    { id:'lab', name:'Med Lab', speedBonusPct:0 },
  ],
  recipes: [
    { id:'r_alloy', name:'Smelt Alloy', stationId:'smelter', timeSec:20, machines:1, enabled:true,
      outputs:[ { item:'alloy', qty:1, tier:'normal' } ],
      inputs:[ { item:'ore', qty:2, tier:'normal' }, { item:'carbon', qty:1, tier:'normal' } ] },
    { id:'r_nano', name:'Weave Nanofiber', stationId:'fabricator', timeSec:15, machines:1, enabled:true,
      outputs:[ { item:'nanofiber', qty:2, tier:'normal' } ],
      inputs:[ { item:'carbon', qty:2, tier:'normal' } ] },
    { id:'r_plasteel', name:'Synthesize Plasteel', stationId:'fabricator', timeSec:25, machines:1, enabled:true,
      outputs:[ { item:'plasteel', qty:1, tier:'normal' } ],
      inputs:[ { item:'alloy', qty:1, tier:'normal' }, { item:'nanofiber', qty:1, tier:'normal' } ] },
    { id:'r_circuit', name:'Assemble Circuit', stationId:'fabricator', timeSec:10, machines:1, enabled:true, priority:8, tags:['baseline'],
      outputs:[ { item:'circuit', qty:1, tier:'normal' } ],
      inputs:[ { item:'alloy', qty:1, tier:'normal' } ] },
    { id:'r_circuit_printed', name:'Print Circuit', stationId:'fabricator', timeSec:8, machines:1, enabled:true, priority:10, tags:['fast'],
      outputs:[ { item:'circuit', qty:1, tier:'normal' } ],
      inputs:[ { item:'nanofiber', qty:1, tier:'normal' }, { item:'carbon', qty:1, tier:'normal' } ] },
    { id:'r_medkit', name:'Build Medkit', stationId:'lab', timeSec:18, machines:1, enabled:true,
      outputs:[ { item:'medkit', qty:1, tier:'normal' } ],
      inputs:[ { item:'nanofiber', qty:1, tier:'normal' }, { item:'circuit', qty:1, tier:'normal' } ] },
  ],
};

export function getPreset(id: typeof PRESETS_META[number]['id']): ScenarioV2 | null {
  if(id==='generic-farm') return GENERIC_FARM_SIM;
  if(id==='generic-mining') return GENERIC_MINING_SURVIVAL;
  if(id==='generic-horror') return GENERIC_HORROR_SURVIVAL;
  if(id==='generic-scifi') return GENERIC_SCI_FI;
  return null;
}
