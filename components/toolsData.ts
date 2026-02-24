import { Route } from "next";

export interface ToolMeta {
  name: string;
  slug: string;
  href: Route;
  description: string;
  category: string;
  tags: string[];
  popularity: number;
  dateAdded: string;
  icon: string;
}

const toolsData: ToolMeta[] = [
  {
    name: 'Sprite Sheet Cutter',
    slug: 'sprite-sheet-cutter',
    href: '/tools/sprite-sheet-cutter',
    description: 'Slice sprite sheets into individual frames.',
    category: 'Art',
    tags: ['sprites', 'slicing', 'animation'],
    popularity: 90,
    dateAdded: '2025-08-15',
    icon: '🪓'
  },
  {
    name: 'Sprite Animator',
    slug: 'sprite-animator',
    href: '/tools/sprite-animator',
    description: 'Preview sprite sheets, flip, set FPS, export.',
    category: 'Art',
    tags: ['animation', 'sprites', 'preview'],
    popularity: 86,
    dateAdded: '2025-08-22',
    icon: '🎬'
  },
  {
    name: 'Pixel Art Resizer',
    slug: 'pixel-art-resizer',
    href: '/tools/pixel-art-resizer',
    description: 'Resize pixel art without blurring.',
    category: 'Art',
    tags: ['pixel', 'scaling', 'nearest'],
    popularity: 85,
    dateAdded: '2025-08-15',
    icon: '🖼️'
  },
  {
    name: 'App Icon & Splash Resizer',
    slug: 'app-icon-resizer',
    href: '/tools/app-icon-resizer',
    description: 'Generate platform icon sizes and export ZIP.',
    category: 'Art',
    tags: ['icons', 'export', 'images'],
    popularity: 75,
    dateAdded: '2025-08-22',
    icon: '🧩'
  },
  {
    name: 'Palette Extractor',
    slug: 'palette-extractor',
    href: '/tools/palette-extractor',
    description: 'Extract dominant palette from images.',
    category: 'Art',
    tags: ['palette', 'colors', 'analysis'],
    popularity: 82,
    dateAdded: '2025-08-15',
    icon: '🎨'
  },
  {
    name: 'Bitmap Font Generator',
    slug: 'bitmap-font-generator',
    href: '/tools/bitmap-font-generator',
    description: 'Create bitmap font atlases (PNG + JSON).',
    category: 'Art',
    tags: ['fonts', 'atlas', 'bitmap'],
    popularity: 80,
    dateAdded: '2025-08-22',
    icon: '🔤'
  },
  {
    name: 'Tilemap Generator',
    slug: 'tilemap-generator',
    href: '/tools/tilemap-generator',
    description: 'Paint simple tilemaps and export JSON/PNG.',
    category: 'Design',
    tags: ['level', 'tiles', 'editor'],
    popularity: 77,
    dateAdded: '2025-08-22',
    icon: '🧱'
  },
  {
    name: 'XP Curve Visualiser',
    slug: 'xp-curve-visualiser',
    href: '/tools/xp-curve-visualiser',
    description: 'Design and preview XP growth curves.',
    category: 'Design',
    tags: ['progression', 'balancing', 'math'],
    popularity: 78,
    dateAdded: '2025-08-16',
    icon: '📈'
  },
  {
    name: 'Loot Drop Calculator',
    slug: 'loot-drop-probability-calculator',
    href: '/tools/loot-drop-probability-calculator',
    description: 'Calculate weighted loot probabilities.',
    category: 'Design',
    tags: ['probability', 'loot', 'balancing'],
    popularity: 88,
    dateAdded: '2025-08-16',
    icon: '🎁'
  },
  {
    name: '8-Bit Sound Generator',
    slug: '8-bit-sound-generator',
    href: '/tools/8-bit-sound-generator',
    description: 'Generate simple chiptune sound effects.',
    category: 'Audio',
    tags: ['sound', 'sfx', 'chiptune'],
    popularity: 73,
    dateAdded: '2025-08-17',
    icon: '🎵'
  },
  {
    name: 'RPG Damage Calculator',
    slug: 'rpg-damage-calculator',
    href: '/tools/rpg-damage-calculator',
    description: 'Test damage formulas with crit and variance.',
    category: 'Design',
    tags: ['combat', 'balance', 'math'],
    popularity: 70,
    dateAdded: '2025-08-23',
    icon: '🗡️'
  },
  {
    name: 'Crafting Planner',
    slug: 'crafting-planner',
    href: '/tools/crafting-planner',
    description: 'Compute base materials from recipes and targets.',
    category: 'Design',
    tags: ['crafting', 'economy', 'planner'],
    popularity: 68,
    dateAdded: '2025-08-23',
    icon: '🧪'
  },
  {
    name: 'Dialogue Visualizer',
    slug: 'dialogue-visualizer',
    href: '/tools/dialogue-visualizer',
    description: 'Graph your dialogue nodes and options.',
    category: 'Design',
    tags: ['dialogue', 'narrative', 'graph'],
    popularity: 66,
    dateAdded: '2025-08-23',
    icon: '💬'
  },
  {
    name: 'Game Economy Generator',
    slug: 'game-economy-generator',
    href: '/tools/game-economy-generator',
    description: 'Design and simulate resource flows; export JSON/CSV and charts.',
    category: 'Design',
    tags: ['economy', 'simulation', 'balance'],
    popularity: 69,
    dateAdded: '2025-08-23',
    icon: '💱'
  },
  {
    name: 'Aspect Ratio Calculator',
    slug: 'aspect-ratio-calculator',
    href: '/tools/aspect-ratio-calculator',
    description: 'Compute and lock aspect ratios.',
    category: 'Utility',
    tags: ['display', 'resolution', 'math'],
    popularity: 65,
    dateAdded: '2025-08-17',
    icon: '🧮'
  }
];

export default toolsData;
