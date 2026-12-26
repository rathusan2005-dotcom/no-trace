# Changelog

## 🏆 Official Stable Releases
<!-- Consolidated vX.0.0, vX.Y.0, and post-stable vX.Y.Z hotfix entries -->

---

## 🧪 Active Beta & Iterative Updates
<!-- Ongoing vX.Y.0 BETA N entries (archived here after graduation) -->

### `v1.0.0 BETA 1` — The Dockyard Playable Vertical Slice *(2026-12-26 · tag `v1.0.0-beta.1`)*
- **Live Build:** <https://no-trace-jet.vercel.app/>
- **Project Scaffold & Data-Driven Schema:** Set up `Vite + Three.js + TypeScript + Vitest` and defined typed compound definitions (`src/types/compound.ts`) with forward-compatible BETA 2–3 fields (`guards`, `cameras`, `hidingSpots`, `terminalLinks`, `objective`, `extraction`).
- **Compound #1 — The Dockyard (`src/compounds/dockyard.json`):** Built the outer chain-link perimeter fence (2 south entries), stacked shipping-container yard, wooden cargo crates, parked glossy black sedans, dumpsters, Extraction Van, and 2-floor `Warehouse 04` with interior stairs and a crimson-lit Security Room.
- **Noir 2.5D Visuals & Auto-Cutaway:** Fixed angled orthographic camera with smooth follow + cursor look-lead, `AgXToneMapping`, directed shadow-casting sodium-amber `SpotLight` floodlight pools, crimson Security Room + bay-door spill, cool slate-teal moonlight fill, procedural cracked weathered concrete (`roughnessMap`) & corrugated metal textures, soft grounding contact shadows, subtle corner vignette, `EdgesGeometry` ink outlines, black-capped cutaway walls, and smooth roof/upper-floor fading based on player location and floor.
- **Player Controls & Simulation:** Camera-relative `WASD`/Arrow movement, `Mouse` floor-plane aim, `C` crouch toggle with posture animation, 3-pass floor-aware circle-vs-AABB sliding collision, smooth stair elevation with hysteresis, and **Hold `R` (0.6s)** reset with cancelable HUD progress bar.
- **Verification:** `30/30` automated Vitest tests passing across 7 suites, clean `tsc --noEmit` + `vite build`, live browser verification (`0` console errors), and fresh Senior Code Review fixes landed.
- **Workspace Game-Dev Skills:** Installed 11 curated project-scoped game design, stealth AI, Three.js lighting/shaders/rain, audio, map-editor, and playtest skills in `.agents/skills/`.
