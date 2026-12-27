# Beta 5 — Visual Overhaul, Polish & HUD Rework (Summary Write-Up)

- **Status:** Complete (`v1.0.0-beta.5`, including Beta 5.1 & 5.2 polish passes)
- **Date:** 2026-12-27
- **Commits:** `639d66e`, `9f593c1`, `f1c824c`, `781ec37`, `7c5d265`, `bf5d625`, `634124b`, `a4bf9c8` (+ final HUD/audio/docs commits)
- **Plan:** `docs/superpowers/plans/2026-12-27-beta-5-visual-overhaul.md`
- **Kit-of-Parts Spec:** `docs/superpowers/specs/2026-12-27-beta-6-compound-kit-of-parts.md`

---

## 1. Scope & Goals

Beta 5 delivered a full noir visual overhaul on **The Dockyard** (`src/compounds/dockyard.json`) while simultaneously building the reusable procedural material registry, Tier 1 prop kit, and renderer/cutaway hooks needed so **Beta 6** (Compound #2: *Abandoned Harbor Slum / Smuggler Haven*) can be assembled cleanly from JSON without redoing art or hardcoding.

Key goals achieved:
- Establish crisp warm-vs-cool noir lighting with selective wide diffused bloom and clean silhouette readability.
- Eliminate low-resolution texture tiling, polka-dot puddles, hard geometric lamp cones, and abrupt floor-zone cuts.
- Build every Tier 1 *Old Town* / *Smuggler Takeover* procedural texture, prop, roof profile, bridge fade, and blackout shader hook ahead of Beta 6.
- Strip the HUD down to minimalist diegetic essentials and add a God Mode testing toggle + player flashlight for fast visual QA.

---

## 2. Visual Inspiration Anchors (`docs/inspo/`)

| File | Role |
|---|---|
| `01-cutaway-nightvision-office.png` | Angled interior cutaway, black wall caps, glowing security/terminal accents |
| `02-cutaway-interior-lighting.png` | Multi-room cutaway layout, stark black outer mask, sharp doorway light shafts |
| `03-industrial-neon-warehouse.jpg` | Dark industrial warehouse interior with restrained glowing console screens |
| `04-dockyard-containers-amber-light.jpg` | Primary exterior target: stacked containers, cool slate-teal shadows, sodium floodlight, parked sedan |
| `05-noir-ink-warehouse-bay.jpg` | Primary style target: ink outlines, warm/crimson bay-door spill, cargo clutter |
| `06-alley-ambience-grading.jpg` | Ambience, grit & color grading: deep Prussian-teal wet shadows, rich specular bounces |
| `07-cutaway-interior-mood.jpg` | Interior cutaway mood: dark interior base pierced by sharp doorway/spill contrast |
| `08-bloom-diffusion.jpg` | Bloom & diffusion: wide soft optical glow halos radiating strictly from bright bulbs/windows |

---

## 3. Architecture & Key Changes

### A. Schema, Collision & Cutaway Generalization (`src/types/compound.ts`, `src/game/collision.ts`, `src/game/cutaway.ts`)
- Added `MaterialKey` (13 surface keys), `RoofProfile` (`flat | gable | shed`), `GroundZoneDef`, `cutawayLayer: 'always'`, 16 Tier 1 `PropKind`s, `blocksSight` / `rotationY` on props, and `candle` / `windowShaft` / `darkInterior` hooks.
- Updated `extractCompoundColliders` to honor `p.blocksSight` with default `false` for `'lightPole' | 'pillarRail' | 'bridgeRail' | 'bayShutter' | 'boardedWindow' | 'hazardDecal'`.
- Added `isUnderOverheadSpan()` (Floor 0 local walk-under fade with `0.55 m` pad for `'always'` spans `y >= 2.5`) and `isBlackoutEngaged()` (`darkInterior` buildings inside footprint or within `DOOR_PEEK_RADIUS`).

### B. Procedural Material Library (`src/scene/materials.ts`)
- Built a headless-safe named material registry covering **all 13 surface keys** plus `contactShadow`:
  - **Upgraded Dockyard:** `asphaltWet`, `corrugatedSteel` (deeper rib shading + heavier rust/grime streaks), `chainLink`, `contactShadow`.
  - **Old Town (Tier 1):** `weatheredBrick`, `peelingPlaster`, `agedStone`, `wornWoodPlank`, `cobbleAlley`.
  - **Smuggler Takeover (Tier 1):** `pouredConcrete`, `metalGrating`, `rollingShutter`, `hazardTrim`, `tileInterior`.
- Upgraded `asphaltWet` to **1024×1024 seamlessly tileable** periodic value-noise fBm via `ImageData` (eliminating blocky dots/freckles and tile seams) with continuous roughness modulation (`0.34–0.86`), and upgraded `pouredConcrete` / `tileInterior` to **512×512 seamless** textures.
- Enabled `anisotropy: 8` and trilinear mipmapping on all generated `CanvasTexture`s.

### C. Upgraded Dockyard & Tier 1 Prop Builders (`src/scene/propBuilders.ts`)
- Upgraded all **10 existing Dockyard props** with crisp ink-outlined silhouettes (`container` corner casting posts & stencil stripes, `car` skirts/cabin/wheels/HDR lights + additive forward headlight ground-spill decals, `van` windshield/rack/HDR taillights, `dumpster` split angled lids, `locker` louvers/teal beacon, `crate` battens/strapping, `desk` dual HDR monitors, `lightPole` cantilevered hood/HDR bulb, `roofUnit` fan shroud, `fencePost`).
- Built all **16 Tier 1 kit-of-parts props**: `pew`, `altar`, `pillar`, `candleCluster`, `confessional`, `woodenWardrobe`, `jerseyBarrier`, `serverRack`, `bayShutter`, `boardedWindow`, `pillarRail`, `bridgeRail`, `oilDrum`, `palletStack`, `bollard`, `hazardDecal`.
- Uniform `Group` wrapper applies `rotationY` cleanly around each prop's origin.

### D. Generalized Compound Renderer & Dockyard Migration (`src/scene/buildCompound.ts`, `src/compounds/dockyard.json`)
- Replaced hardcoded Warehouse 04 bay shutter and hazard stripe with data-driven `wh-bay-shutter` and `wh-bay-hazard` props in `dockyard.json`, migrated perimeter fences to `"material": "chainLink"`, and added `pouredConcrete` / `tileInterior` `groundZones` with feathered edge `alphaMap` blending (skipping default `interiorFloor` for covered `buildingId`s to prevent Z-fighting).
- **Fixed lamp origins:** Snapped all sodium `SpotLight`s directly onto their matching `lightPole` bulb heads (removed `+1.2 m` offset), anchored Fresnel-faded volumetric halo cone apexes directly at `(l.x, l.y, l.z)` aimed at `(targetX, 0, targetZ)`, and added soft radial diffused bulb glow orbs.
- Added **4 more yard floodlight poles** (`flood-pole-nw`, `flood-pole-north-mid`, `flood-pole-sw`, `flood-pole-ne`) to eliminate pitch-black pockets while keeping all NavGrid patrol routes clear.
- Added `gable`/`shed` roof profiles, `'always'` overhead span fade API (`setOverheadSpanOpacity`), per-building `darkInterior` blackout shader mask (`blackout-mask-*`) with flickering `candle` radial cutouts, `windowShaft` bay-door spill decals, and `dispose()`.
- Tuned balanced cool slate-teal lighting (`HemisphereLight` `0x5e9cb8` / `0x1c303e` at `0.98`, `DirectionalLight` `0x8cc0e0` at `0.78`) so cast shadows stay clearly distinct from unlit ambient zones.

### E. Atmosphere, Readability, Flashlight & Post-Processing
- **`src/scene/atmosphere.ts`:** Camera-wrapped slanted rain streaks (240 instances, clipped under building roofs), exterior puddle ripple rings (36 instances, outside building footprints), and drifting light-pool dust motes (72 points) with zero per-frame allocations.
- **`src/scene/playerMesh.ts`:** Added an always-visible X-ray pass ring and facing chevron (`depthTest: false`, `renderOrder: 30/31`) so the player is never lost behind containers/buildings, plus a **`F`**-key togglable tactical flashlight (`SpotLight` + additive volumetric cone) that rotates with aim and lowers on crouch.
- **`src/scene/cameraMesh.ts` & `src/scene/guardMesh.ts`:** Added subtle cool-steel rim readability on upper guard silhouettes and lowered vision cone peak opacities (guard patrol `0.17 → 0.10`, alert `0.48 → 0.36`, Focus `0.74 → 0.58`; camera active `0.20 → 0.11`, alarm `0.52 → 0.38`, Focus `0.72 → 0.56`).
- **`src/scene/postProcessing.ts`:** `EffectComposer` pipeline running `RenderPass` → `UnrealBloomPass` (`threshold: 0.88`, `strength: 0.44`, `radius: 0.72`) → `NoirGradeShader` (`uContrast: 1.01`, `uSaturation: 1.14`, `uVignetteStrength: 0.24`, `uGrainStrength: 0.012`, cool Prussian-teal shadow tint) → single `AgXToneMapping` `OutputPass`.

### F. Minimalist HUD & God Mode (`src/ui/hud.ts`, `src/style.css`, `src/game/engine.ts`)
- **Top-left:** Objective marker + transient location banner (`EXTERIOR`, `WAREHOUSE 04`, `WAREHOUSE 04 · 2F`) fading out after `2.4s` on room/floor transitions (removed `NO TRACE / THE DOCKYARD` brand block).
- **Top-right:** Timer + conditional gold **`GOD MODE`** badge (removed `CLEAR`, `FOCUS`, `G · GROUND`, `STAND`, `SFX ON` badges; `M` mute toggle remains active).
- **Bottom-left:** Health pips with stamina bar underneath — both auto-hide until damaged or sprinting.
- **Bottom:** Removed controls bar (reserved for future settings menu).
- **God Mode (`G` or `?god=1`):** Invincible, undetectable by guards/cameras, restores HP to full, and unlocks locked doors for fast full-compound visual inspection.

---

## 4. Verification Summary

- **Automated tests:** `npx vitest run` — **22 test files, 102 tests passing** (including NavGrid patrol reachability, spawn clearance, headless Node safety, prop builders, roof profiles, overhead span fade, blackout mask, and post-processing invariants).
- **Production build:** `npm run build` (`tsc --noEmit && vite build`) — exited `0` cleanly.
- **Live browser QA (`http://localhost:5174/?god=1`):** Zero console errors, WebGL errors, shader warnings, or failed network requests. Visually confirmed:
  - Seamless high-res wet asphalt & feathered floor-zone transitions.
  - Lamp-head anchored volumetric beams & soft wide HDR bloom diffusion orbs.
  - Balanced cool slate-teal shadows vs. cast shadows.
  - Warehouse 04 cutaway, crimson Security Room, and 2F Office cyan terminal diffusion.
  - `F` tactical flashlight beam, X-ray ring/chevron visible through double-stacked container, and minimalist HUD auto-hide behaviors.

---

## 5. Ready for Beta 6

All engine and art prerequisites for Compound #2 (*Abandoned Harbor Slum / Smuggler Haven*) are live and tested:
- 13 named procedural surfaces (`Old Town` + `Smuggler Takeover`)
- 26 prop kinds (10 upgraded Dockyard + 16 Tier 1)
- `gable`/`shed` roof profiles
- `cutawayLayer: 'always'` + local walk-under span fade for bridges/catwalks/archways
- `darkInterior` blackout shader mask + flickering `candle` radial cutouts ready to drive Beta 6 mutual-visibility and Focus attenuation rules
- God Mode (`G` / `?god=1`) & tactical flashlight (`F`) ready for rapid Compound #2 blockout QA
