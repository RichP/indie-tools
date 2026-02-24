# Indie Game Dev Tools Hub (MVP)

Retro-styled, gamified collection of free utilities for indie game developers.

## Stack
- Next.js 14 App Router
- TypeScript + React 18
- Tailwind CSS
- LocalStorage XP tracking (session / browser based)

## Features (MVP)
- Homepage with hero + tool grid
- 15+ Tool pages (see `components/toolsData.ts` for the full list)
- About page with RPG-style copy
- Blog placeholder
- XP bar (levels every 100 XP)
- Gamified feedback (card animation + XP events)

## Getting Started
Install dependencies:
```bash
pnpm install # or npm install / yarn install
```

Run dev server:
```bash
pnpm dev
```
Visit: http://localhost:3000

## XP System
Local only: each XP-worthy action calls `addXP({ tool: '<id>' })`. Level = floor(XP / 100) + 1.

## Adding a New Tool
1. Create a folder under `app/tools/<slug>/page.tsx`.
2. Export `metadata` for SEO.
3. Implement client component logic and call `addXP` on interactions.
4. Add card entry to the tools array in `app/page.tsx`.

## Roadmap Ideas
- Quest / daily streak system
- Unlockable cosmetic themes
- Export / import settings
- Blog content & RSS feed
- Auth + cloud sync

## License
MVP proprietary (decide later). Do not redistribute without permission.
