# Changelog

## 🏆 Official Stable Releases
<!-- Consolidated vX.0.0, vX.Y.0, and post-stable vX.Y.Z hotfix entries -->

---

## 🧪 Active Beta & Iterative Updates
<!-- Ongoing vX.Y.0 BETA N entries (archived here after graduation) -->

### `v1.0.0 BETA 2` — Guards, Sightlines, Focus Instinct & Escalation *(2026-12-26 · tag `v1.0.0-beta.2`)*
- **6 Dockyard Guards (`src/compounds/dockyard.json`):** Populated 2 container-yard patrollers, 1 loading-bay / Warehouse 04 ground patroller, 1 crimson Security Room watch guard, and 2 Warehouse 04 2F mezzanine & office patrollers — all verified walkable and reachable on per-floor nav grids.
- **Height-Aware Visibility & Per-Floor 2D A\* (`src/game/visibility.ts`, `src/game/navGrid.ts`):** Extended colliders with height and sight-blocking metadata so full cover (`>= 1.8m`) always blocks sight and clips vision cones while low cover (`0.85m–1.8m`, crates/sedans/dumpsters) hides crouched players and exposes standing players. Built corner-safe per-floor 2D occupancy A\* with union-of-slabs 2F walkability, connected-region checks, and grid-LOS path smoothing.
- **2-Stage Escalation State Machine & Non-Visual Detection (`src/game/guards.ts`):** Implemented `Patrol → Suspicious → Investigating → Alert` with distance/posture-scaled awareness, Stage 1 last-known-position investigation (`?`), Stage 2 lethal telegraphed gunfire (`!`, `0.45s` first shot, `0.85s` follow-up) with 14m gunshot noise propagation and ~9s Alert cooldown, plus close standing footsteps (`3.1m`), louder sprint footsteps (`6.2m`), and physical bump (`0.92m`) behind guards.
- **Hybrid Vision Cones & Hold-`Space` Tactical Focus (`src/scene/guardMesh.ts`, `src/game/engine.ts`):** Custom GLSL radial distance-fading cones that naturally brighten and shift color with escalation (**slate-teal → amber → crimson**); holding `Space` smoothly boosts cones to ~70% full-range opacity, applies `0.5x` tactical slow-mo, and reveals nearby guards behind closed roofs or across floors as translucent sonar Instinct silhouettes with facing chevrons.
- **Generous Doorway & Ramp Peek Cutaways (`src/game/cutaway.ts`):** Approaching within `4.2m` of Warehouse 04's doorways peels back the roof early, and approaching or stepping onto the interior stairs reveals 2F early so transitions never feel blind.
- **Hold-`Q` Aim & Release Lure (`src/game/lure.ts`, `src/scene/lureMesh.ts`):** Hold `Q` to aim a high-clearance parabolic arc (`8.0m` max horizontal range, clearing low crates/cars while stopping at tall walls) with a landing reticle, dashed `8.5m` sound-ring preview, and amber target-guard highlight (`Release Q` to throw, `Esc` / `RMB` to cancel). Isolates the closest reachable guard in range.
- **Stamina Sprint (`Hold Shift`) & 3-Hit Lethality (`src/game/stamina.ts`, `src/ui/hud.ts`, `src/style.css`):** Added `7.8 m/s` sprint with a `3.2s` stamina pool, slim auto-hiding HUD stamina bar, and subtle footstep noise ripples (`6.2m`), plus 3-pip player health, hit flash, Compound Escalation badge, and **Agent Down** overlay with single-tap `R` instant retry.
- **Verification:** `57/57` automated Vitest tests passing across 12 suites (including A\* Dijkstra admissibility, 12s headless Dockyard patrol check, low-cover LOS, cutaway peeks, stamina, and lure preview), clean `tsc --noEmit && vite build`, and live browser playtesting (`0` console/WebGL errors).

### `v1.0.0 BETA 1` — The Dockyard Playable Vertical Slice *(2026-12-26 · tag `v1.0.0-beta.1`)*
- **Live Build:** <https://no-trace-jet.vercel.app/>
- **Project Scaffold & Data-Driven Schema:** Set up `Vite + Three.js + TypeScript + Vitest` and defined typed compound definitions (`src/types/compound.ts`) with forward-compatible BETA 2–3 fields (`guards`, `cameras`, `hidingSpots`, `terminalLinks`, `objective`, `extraction`).
- **Compound #1 — The Dockyard (`src/compounds/dockyard.json`):** Built the outer chain-link perimeter fence (2 south entries), stacked shipping-container yard, wooden cargo crates, parked glossy black sedans, dumpsters, Extraction Van, and 2-floor `Warehouse 04` with interior stairs and a crimson-lit Security Room.
- **Noir 2.5D Visuals & Auto-Cutaway:** Fixed angled orthographic camera with smooth follow + cursor look-lead, `AgXToneMapping`, directed shadow-casting sodium-amber `SpotLight` floodlight pools, crimson Security Room + bay-door spill, cool slate-teal moonlight fill, procedural cracked weathered concrete (`roughnessMap`) & corrugated metal textures, soft grounding contact shadows, subtle corner vignette, `EdgesGeometry` ink outlines, black-capped cutaway walls, and smooth roof/upper-floor fading based on player location and floor.
- **Player Controls & Simulation:** Camera-relative `WASD`/Arrow movement, `Mouse` floor-plane aim, `C` crouch toggle with posture animation, 3-pass floor-aware circle-vs-AABB sliding collision, smooth stair elevation with hysteresis, and **Hold `R` (0.6s)** reset with cancelable HUD progress bar.
- **Verification:** `30/30` automated Vitest tests passing across 7 suites, clean `tsc --noEmit` + `vite build`, live browser verification (`0` console errors), and fresh Senior Code Review fixes landed.
- **Workspace Game-Dev Skills:** Installed 11 curated project-scoped game design, stealth AI, Three.js lighting/shaders/rain, audio, map-editor, and playtest skills in `.agents/skills/`.
