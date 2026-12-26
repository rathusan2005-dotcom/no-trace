# v1.0.0 BETA 1 — The Dockyard Design

**Date:** 2026-12-26  
**Status:** Approved

## Intent & Why
Deliver the first playable vertical slice of **No Trace**: a moody 2.5D noir Dockyard compound where the player can walk, crouch, aim, enter a 2-floor warehouse with auto-cutaway roof/floors, and reset cleanly via hold-to-restart.

## Goals
- Scaffold `Vite` + `Three.js` + `TypeScript` with zero heavy dependencies.
- Define **The Dockyard** in `src/compounds/dockyard.json` with a typed schema so BETA 2–3 plug in guards, cameras, hiding spots, terminal links, and objective data without rewriting geometry code.
- Render noir ink-shaded low-poly 3D visuals: cool slate-teal shadows, warm sodium-amber floodlights, crimson security-room accent, black-capped cutaway walls, and subtle `EdgesGeometry` ink outlines.
- Build fixed angled orthographic camera with smooth player follow and automatic fade-cutaway of the warehouse roof and upper floor based on player position/floor.
- Implement responsive player controls: `WASD` move (camera-relative on XZ plane), `Mouse` aim (cursor facing), `C` crouch (toggle or hold? — **builder call:** toggle `C` for comfortable stealth play, with lower silhouette and slower speed), and **hold `R`** (~0.6s) to restart with a subtle visual progress indicator so accidental taps never wipe a run.
- Solid circle-vs-AABB collision across both floors plus an interior stair/ramp connecting ground (`y=0`) and upper (`y=3.5`) floors.

## Non-Goals (Deferred to BETA 2–4)
- Guard AI, patrol state machines, vision cones, lure throws (`Q`), combat/health.
- Takedowns (`E`), body dragging, hiding spot interaction, silenced pistol (`Left-Click`), cameras, Security Terminal logic, extraction win state.
- Post-processing shaders, rain particles, Web Audio SFX, `?edit=1` map editor.

## Approaches Considered
- **Hardcoded Three.js scene:** Fast for a one-off demo, but fights ADR `0002` and makes BETA 2–3 and `?edit=1` harder. Rejected.
- **Heavy post-processing ink/pixel shaders:** Adds complexity and risks blurring stealth silhouettes under orthographic projection. Rejected per ADR `0003`.
- **Modular Vite/Three.js/TS + JSON Compound + `EdgesGeometry` outlines (Chosen):** Lightweight, crisp readability, instant browser startup, and directly sets up BETA 2–3.

## Builder Calls
- `C` crouch is a **toggle** (tap to crouch/stand) with distinct lower posture and slower movement speed.
- Hold-`R` reset threshold is **0.6 seconds**; releasing early cancels cleanly and hides the progress indicator.
- Interior warehouse connection uses a smooth sloped **ramp/stairway** between `y=0` and `y=3.5` with clear floor-transition gating for cutaways.
