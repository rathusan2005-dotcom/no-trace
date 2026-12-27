# No Trace — App Governance

> Inherits root workspace constitution (`~/Documents/GitHub/.agents/AGENTS.md`). Working codename: **`no-trace`** (public title TBD).

## Vision
A 2.5D tactical stealth game set in tight, modern guarded compounds where the highest goal is leaving **zero evidence** that an infiltration ever happened (`No Trace`). Inspired by *GTA: Chinatown Wars* camera trickery (3D under the hood + fixed angled orthographic camera), *Door Kickers 2* readability, *TLOU2* compound tension, and *Hitman* pure-stealth body hiding.

## Tech Stack & Architecture
- **Engine:** `Three.js` + `Vite` + `TypeScript` (browser-playable, zero heavy installs, instant Vercel deploy).
- **Camera:** Fixed angled orthographic 3D camera with smooth follow + auto-cutaway roofs and upper floors.
- **Data-Driven Maps:** Every Compound lives in `src/compounds/<name>.json` (walls, containers, doors, floors, guards, patrol waypoints, cameras, hiding spots, terminal links, objective, extraction).
- **Art Direction:** Moody noir low-poly 3D with subtle ink outlines — cool slate-teal shadows, warm sodium-amber & crimson warehouse lights, crisp black-capped cutaway walls (see `docs/adr/0003-noir-ink-lowpoly-art-direction.md`).

## Core Invariants
1. **No Trace Purity:** Bodies hidden in a `Hiding Spot` are permanently invisible. Unhidden bodies and shot cameras persist as `Evidence` until discovered.
2. **Camera-Shoot Dispatch:** Shooting a camera cuts its feed immediately and dispatches a Security Room guard to inspect it (no instant global alarm unless they see the broken camera Evidence).
3. **Controls:** `WASD` move · `Mouse` aim · `Left-Click` silenced shot (infinite ammo for v1 prototype) · `E` takedown / drag body / interact · `C` crouch · `Q` throw Lure · `R` instant restart.
4. **Fragile Player:** 2–3 guard shots take the player down; stealth is always the star.
5. **Quota Guardrail:** Keep `v1.0.0 BETA 1`–`BETA 3` lean and pause cleanly before the **week of Jan 12, 2027**.

## Docs
- Domain vocabulary: `GLOSSARY.md`
- Key decisions: `docs/adr/0001-*.md`, `0002-*.md`, `0003-*.md`

## Changelog & Folio Auto-Sync
- Format every entry in `.agents/CHANGELOG.md` strictly as:
  `### 🕵️ No Trace vX.Y.Z — Title — *YYYY-MM-DD*` or `### 🕵️ No Trace vX.Y.Z BETA N — Title — *YYYY-MM-DD*` (integer `N` only; no trailing tags after the date).
- Whenever a release or beta updates `.agents/CHANGELOG.md`, run `cd ~/Documents/GitHub/folio && npm run publish:journal` so the entry syncs into Folio and deploys to Vercel.
