# Beta 6 Implementation Plan — Smuggler's Haven (Multi-Building Compound)

**Goal:** Build and ship Compound #2 (**Smuggler's Haven**, `92 × 68 m`, 7 enterable buildings, 3 crossing routes, per-building auto-cutaway, local walk-under bridge fade, Abandoned Chapel candle blackout rules, randomized patrol variants & Keyholder pool, and Dockyard/Smuggler's Haven compound switching).

**Specs:**
- [2026-12-27-beta-6-compound-kit-of-parts.md](../specs/2026-12-27-beta-6-compound-kit-of-parts.md)
- [2026-12-27-beta-6-spatial-layout-blueprint.md](../specs/2026-12-27-beta-6-spatial-layout-blueprint.md)

## Tasks
1. **Schema Generalization, Non-Solid Visual Crowns & Large-Compound Shadow/Camera Scaling** (`src/types/compound.ts`, `src/game/collision.ts`, `src/scene/buildCompound.ts`, `src/scene/cameraRig.ts`, `src/game/engine.ts`)
2. **Abandoned Chapel Darkness Mechanics** (`src/game/darkness.ts`, `src/game/guards.ts`, `src/scene/guardMesh.ts`, `src/game/engine.ts`)
3. **Multi-Door Unlocks & Randomized Patrols / Keyholder Pool** (`src/game/objectives.ts`, `src/game/guards.ts`, `src/scene/objectiveMesh.ts`, `src/game/engine.ts`)
4. **Author `src/compounds/smugglers-haven.json` & Automated Reachability / Isolation Tests** (`src/compounds/smugglers-haven.json`, `tests/smugglersHaven.test.ts`)
5. **Compound Registry & Minimalist Compound Switcher** (`src/compounds/index.ts`, `src/main.ts`, `src/game/engine.ts`, `src/ui/hud.ts`, `src/style.css`, `tests/compoundRegistry.test.ts`)
6. **Live Visual Playtest, Polish & Docs Update** (`.agents/STATUS.md`, `.agents/ROADMAP.md`)
