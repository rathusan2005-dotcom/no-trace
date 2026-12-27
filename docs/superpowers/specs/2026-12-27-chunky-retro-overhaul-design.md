# Chunky Retro Visual & Gameplay Overhaul — Design Spec

**Date:** 2026-12-27  
**Status:** Approved  
**Applies to:** Global rendering pipeline, cutaway system, **Smuggler's Haven**, and **The Dockyard**

## Intent & Why
Smooth PBR lighting over procedural low-poly box primitives created an uncanny-valley mismatch: simple architectural boxes read as placeholder geometry, and realistic inverse-square light falloff oscillated between flat/overlit and pitch-black unlit corners. Committing to an intentional **Chunky Retro 3D** identity (*Signalis* × *GTA: Chinatown Wars* silhouette language + *Disco Elysium* non-black shadow readability) turns low-poly forms into stylized pixel-3D art, locks high frame rates, and eliminates crushed shadows permanently.

## Goals
1. **Intentional Chunky Retro 3D Look:** Default **`RETRO`** (`pixelSize = 2.6`) with nearest-neighbor textures, screen-space normal/depth edge outlines, and subtle mid-tone 4×4 Bayer dithering; keep **`CLEAN INK`** (`pixelSize = 1.0`) as a live toggle (`V` / HUD pill) and drop `RETRO 2×`.
2. **Amber-Orange × Prussian-Teal Split Toning:** Shift exterior sodium streetlamps to warm **amber-orange** (`#ff7a20`–`#ff8c2c`) carving crisp contrast against a guaranteed non-black **Prussian-slate shadow floor** (`uShadowFloor = (0.011, 0.02, 0.032)`).
3. **Lived-In Interiors:** Add lightweight non-colliding floor storytelling decals (`rug`, `paperScatter`, `oilStain`) across **Smuggler's Haven** interiors so rooms feel inhabited without obstructing stealth lanes.
4. **Snappier, Earlier Cutaway:** Expand `DOOR_PEEK_RADIUS` (`4.2m → 6.0m`), add 3D camera-ray building occlusion detection (so roofs/walls sitting southeast of the player fade before obscuring them), and increase fade speed (`10 → 14`).
5. **Tighter Smuggler's Haven Stealth Density:** Expand guards (`10 → 13`) and terminal-linked security cameras (`4 → 6`) so every major district and elevated crossing carries real stealth pressure.

## Non-Goals
- Full perspective third-person/first-person 3D camera conversion.
- Hand-painted 2D/3D external asset replacement (kept open as an optional future texture pass).

## Approaches Considered
1. **Chunky Retro 3D Only (`pixelSize = 3`):** Fast and cohesive, but no way to compare full-res cel/ink readability live.
2. **Full-Res Painterly Cel-Shading:** Relies heavily on hand-painted assets; exposes simple box silhouettes at native resolution.
3. **Chunky Retro (`2.6×` default) + `CLEAN INK` Toggle (Chosen):** Hits the exact chunky-yet-readable pixel sweet spot while preserving a clean crisp ink alternate mode on the same lighting and outline pipeline.
