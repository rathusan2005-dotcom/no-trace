# v1.0.0 BETA 1 — The Dockyard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the playable `v1.0.0 BETA 1` vertical slice of **No Trace**: walk, crouch, and mouse-aim around **The Dockyard** in moody 2.5D noir lighting with a 2-floor auto-cutaway warehouse and hold-`R` restart.

**Architecture:** `Vite` + `Three.js` + `TypeScript` with pure, Vitest-tested simulation modules (`collision.ts`, `cutaway.ts`, `holdReset.ts`), a data-driven compound file (`src/compounds/dockyard.json`) typed via `src/types/compound.ts`, and focused Three.js builders (`buildCompound.ts`, `cameraRig.ts`, `playerMesh.ts`).

**Tech Stack:** Vite, TypeScript, Three.js, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-26-beta-1-dockyard-design.md`

## Global Constraints
- Engine stack: `Three.js` + `Vite` + `TypeScript`, zero heavy dependencies.
- Data-driven compound layout in `src/compounds/dockyard.json` (leave placeholder fields for BETA 2–3: `guards`, `cameras`, `hidingSpots`, `terminalLinks`, `objective`, `extraction`).
- Noir ink-shaded low-poly 3D art direction (cool slate-teal shadows, warm sodium-amber floodlights, crimson security-room accent, black-capped cutaway walls, subtle `EdgesGeometry` ink outlines).
- Controls: `WASD` move (camera-relative XZ), `Mouse` aim, `C` toggle crouch, **hold `R` for 0.6s** to restart (releasing early cancels cleanly).
- 2-floor warehouse: ground `y = 0`, upper floor `y = 3.5`, roof `y = 7.0`, linked by interior sloped ramp/stairs.

## Review Focus
- Holding `R` for `< 0.6s` and releasing must cancel without resetting and hide the progress indicator.
- Walking diagonally into a wall or corner must slide smoothly along the unobstructed axis without snagging or clipping through.
- Walking up and down the interior ramp must smoothly interpolate `y` between `0` and `3.5` and prevent jittery cutaway flickering at the floor boundary.
- Stepping just inside the warehouse doorway vs outside must smoothly fade the roof (and fade the upper floor while on ground floor) without hiding ground-floor walls.
- Window resize must preserve orthographic aspect ratio and cursor aim plane accuracy.

---

### Task 1: Project Scaffold, Compound Schema & Dockyard JSON

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/style.css`
- Create: `src/types/compound.ts`
- Create: `src/compounds/dockyard.json`
- Test: `tests/compound.test.ts`

**Interfaces:**
- Produces: `CompoundData`, `BoxDef`, `WallDef`, `RampDef`, `PropDef`, `LightDef`, `BuildingCutawayDef` in `src/types/compound.ts`, and valid `dockyard.json`.

- [ ] **Step 1: Initialize `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/style.css` and install `three`, `@types/three`, `typescript`, `vite`, `vitest`.**
- [ ] **Step 2: Write `src/types/compound.ts`** defining typed interfaces for bounds, ground, walls (with `floor: 0 | 1`, `cutawayGroup?: string`), slabs (floor/roof cutaway groups), ramps, props (shipping container, car, dumpster, van, desk, fence), lights (sodium floodlight, crimson accent, warehouse overhead), spawn point, and empty BETA 2–3 arrays (`guards`, `cameras`, `hidingSpots`, `terminalLinks`, `objective`, `extraction`).
- [ ] **Step 3: Author `src/compounds/dockyard.json`** representing **The Dockyard**:
  - Perimeter fence (~48m × 36m) with 2 entries (west pedestrian gate, east service gap).
  - Container yard with shipping containers forming stealth lanes.
  - Parked cars, dumpsters, and extraction van near west entry.
  - 2-floor warehouse with interior ramp (`y = 0` to `y = 3.5`), upper overlook/floor slab, roof slab (`y = 7.0`), and distinct `buildingId`.
  - Security room annex with crimson accent light and terminal desk prop.
  - Sodium-amber floodlight poles positioned for strong noir pools of light and slate-teal shadows.
- [ ] **Step 4: Write `tests/compound.test.ts`** verifying `dockyard.json` parses cleanly, has positive bounds, spawn inside bounds and not overlapping solid colliders, a ramp connecting `y=0` to `y=3.5`, and at least 2 perimeter openings.
- [ ] **Step 5: Run `npx vitest run tests/compound.test.ts` and verify PASS.**

---

### Task 2: Pure Simulation Modules (Collision, Cutaway, Hold-to-Restart)

**Files:**
- Create: `src/game/collision.ts`
- Create: `src/game/cutaway.ts`
- Create: `src/game/holdReset.ts`
- Test: `tests/collision.test.ts`, `tests/cutaway.test.ts`, `tests/holdReset.test.ts`

**Interfaces:**
- Produces:
  - `resolveCircleAABBs(x, z, radius, colliders): { x: number; z: number }`
  - `sampleElevation(x, z, currentY, ramps, upperSlabs): { y: number; floor: 0 | 1; onRamp: boolean }`
  - `getCutawayTargets(playerX, playerZ, floor, building): { roofOpacity: number; upperFloorOpacity: number }`
  - `HoldResetController` with `update(holding: boolean, dt: number): { progress: number; triggered: boolean; active: boolean }` and `reset(): void`

- [ ] **Step 1: Write failing unit tests** in `tests/collision.test.ts`, `tests/cutaway.test.ts`, and `tests/holdReset.test.ts` covering:
  - Diagonal wall sliding and corner clamping.
  - Ramp interpolation between `y = 0` and `y = 3.5` and upper-floor persistence.
  - Roof fade when player enters building; upper-floor fade on floor `0` vs solid on floor `1`.
  - Hold-`R` threshold (`0.6s`), early release cancel, and clean re-arm after reset.
- [ ] **Step 2: Run `npx vitest run` to confirm tests fail.**
- [ ] **Step 3: Implement `collision.ts`, `cutaway.ts`, and `holdReset.ts`.**
- [ ] **Step 4: Run `npx vitest run` and confirm all tests PASS.**

---

### Task 3: Noir 3D Scene Builder, Ortho Camera & Player Mesh

**Files:**
- Create: `src/scene/buildCompound.ts`
- Create: `src/scene/cameraRig.ts`
- Create: `src/scene/playerMesh.ts`

**Interfaces:**
- Consumes: `CompoundData` from `src/types/compound.ts`.
- Produces:
  - `buildCompoundScene(compound: CompoundData)` returning `{ root, colliders, cutawayMeshes, floorPlaneY }`
  - `createOrthoCameraRig(aspect: number)` with `update(target, dt)`, `resize(width, height)`, `getAimPoint(ndcX, ndcY, planeY)`
  - `createPlayerMesh()` with `setState(x, y, z, yaw, crouched)`

- [ ] **Step 1: Implement `src/scene/buildCompound.ts`** with:
  - Dark cool-slate ground plane & subtle yard grid/asphalt variation.
  - Black-capped cutaway walls (`#0d1117` top caps for readable *Door Kickers* / noir silhouettes).
  - Subtle `EdgesGeometry` ink outlines (`#0a0d12`) on walls, containers, cars, dumpsters, and van.
  - Transparent-capable materials grouped for roof & upper-floor cutaway fading.
  - Lighting rig: cool slate-teal hemisphere + dim ambient fill, directional moon/key light with soft PCF shadows, sodium-amber floodlights (`#ff9e3d`), crimson security-room light (`#e03131`).
- [ ] **Step 2: Implement `src/scene/cameraRig.ts`** with fixed angled orthographic projection (Chinatown Wars / Door Kickers feel), smooth damped player follow, and ray-plane intersection for accurate cursor aim at any elevation.
- [ ] **Step 3: Implement `src/scene/playerMesh.ts`** with low-poly noir operative silhouette, ink outlines, subtle shoulder/head facing cue, and smooth crouch height/posture compression.

---

### Task 4: Game Engine, Minimal HUD & Verification

**Files:**
- Create: `src/game/engine.ts`
- Create: `src/ui/hud.ts`
- Create: `src/main.ts`

**Interfaces:**
- Consumes: `dockyard.json`, `buildCompoundScene`, `createOrthoCameraRig`, `createPlayerMesh`, `resolveCircleAABBs`, `sampleElevation`, `getCutawayTargets`, `HoldResetController`.

- [ ] **Step 1: Implement `src/game/engine.ts`** wiring `WASD` camera-relative movement, `C` toggle crouch, mouse aim, `R` hold-to-restart, collision + ramp elevation, smooth cutaway opacity lerp, and instant state reset on trigger.
- [ ] **Step 2: Implement `src/ui/hud.ts`** showing minimal noir corner overlay: `NO TRACE` title tag, floor badge (`G` / `2F`), posture badge (`STAND` / `CROUCH`), compact keybind legend (`WASD · Mouse · C Crouch · Hold R Reset`), and a sleek hold-`R` progress ring/bar that appears only while holding `R`.
- [ ] **Step 3: Wire everything in `src/main.ts` and update `index.html` title to `No Trace — The Dockyard (BETA 1)`.**
- [ ] **Step 4: Run `npx tsc --noEmit`, `npx vitest run`, and `npm run build` — verify zero errors.**
- [ ] **Step 5: Update `.agents/STATUS.md` and `.agents/ROADMAP.md` (`BETA 1` progress) and commit cleanly.**
