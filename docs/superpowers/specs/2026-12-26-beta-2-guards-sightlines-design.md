# v1.0.0 BETA 2 — Guards, Sightlines & Escalation Design

**Date:** 2026-12-26  
**Status:** Approved

## Intent & Why
Add the core stealth tension loop to **The Dockyard**: patrolling guards, height-aware raycast sightlines, hybrid vision cones with Hold-`Space` Tactical Focus, 2-stage human-feeling detection, thrown `Q` Lure distractions, and 3-hit player lethality. Shipping this before takedowns and combat (BETA 3) lets us playtest pure ghosting, cover geometry, patrol timing, and Alert recovery across both floors of the compound.

## Goals
- **Data-Driven Guards (`src/compounds/dockyard.json`):** Populate 6 guards across The Dockyard (2 exterior container-yard patrollers, 1 loading-bay patroller, 1 crimson Security Room guard on short/stationary watch, and 2 Warehouse 04 upper-floor/mezzanine guards) with typed patrol waypoints and wait durations.
- **Height-Aware Cover & Raycast Sightlines (`src/game/visibility.ts`):**
  - Extend `AABBCollider` with `height` and `blocksSight` metadata derived from `WallDef` and `PropDef`.
  - **Full cover** (`height >= 1.8m`, e.g., walls, shipping containers, extraction van) blocks sight regardless of player posture.
  - **Low cover** (`0.9m <= height < 1.8m`, e.g., crates, parked sedans, dumpsters) blocks sight only when the player is **crouched**; standing exposes the player over low cover.
  - Thin/open elements (`isRailing: true`, `lightPole`) do not block sight.
  - Floor-aware LOS: guards only detect the player on the same floor (`guard.floor === player.floor`, with a small elevation tolerance on the interior ramp).
- **Per-Floor 2D Grid A\* Navigation (`src/game/navGrid.ts`):**
  - Bake a lightweight per-floor 2D occupancy grid (0.5m cells, inflated by guard radius) once at compound load from `colliders` and walkable slabs/ramps.
  - Fast A\* pathfinding + simple line-of-sight string-pulling so guards cleanly round shipping containers, parked cars, and doorways when investigating a `Q` Lure, chasing a last-known position, or returning to their patrol route.
- **2-Stage Escalation State Machine (`src/game/guards.ts`):**
  - States: `Patrol → Suspicious → Investigating → Alert`.
  - **Awareness meter (`0` to `100`):** Fills continuously while the player is inside the guard's vision cone with unobstructed LOS, scaled by distance and posture (faster when close/standing, slower when far/crouched); decays smoothly when LOS is broken.
  - **Stage 1 (`40%` awareness → `Suspicious` → `Investigating`):** After a very short delay (~0.35s–0.55s), the guard pauses briefly with an amber `?` facing the glimpse (assuming movement/an animal), then paths to the player's **last known position** to investigate. If the player stays hidden, the guard sweeps the area (~3s), cools down, and returns to `Patrol`.
  - **Stage 2 (`100%` awareness → `Alert`):** After a slightly longer exposure (~0.9s–1.3s total, faster at point-blank range), the guard positively IDs the player with a crimson `!`, enters `Alert`, telegraphs aim (~0.45s), and fires lethal shots while LOS holds. If the player breaks LOS, the guard hunts the last known position for ~9s before cooling down back through `Investigating` → `Patrol`.
  - **Sound propagation:** Gunshots emit a ~14m same-floor noise event that pulls nearby non-Alert guards into `Investigating` toward the disturbance.
- **Hybrid Vision Cones + Hold `Space` Tactical Focus:**
  - Dynamic floor-projected cone polygons built from 2D ray-AABB casts against full cover so cones clip crisply around walls and shipping containers.
  - **Normal mode:** Very faint floor wash with **radial distance falloff** (readable near the guard, fading to nearly invisible toward max sight range) so facing direction is intuitive while noir lighting dominates. **As a guard escalates, the cone brightens and shifts color** (cool slate-teal `Patrol` → brighter warm amber `Suspicious`/`Investigating` → vivid crimson `Alert`) so threat level reads at a glance without pressing Focus.
  - **Hold `Space` Tactical Focus:** Smoothly lerps focus weight `0 → 1` (~0.15s), raising cone opacity to **~70%** with flat range visibility and a crisp outer range arc so exact sight reach is unmistakable, while smoothly scaling simulation `dt` to **0.35x** slow motion (camera smoothing, focus blend, and Hold-`R` reset remain on unscaled `dt`).
- **Close Footstep Hearing & Physical Bump:**
  - Standing movement within ~3.0m of a same-floor guard (when unobstructed or adjacent) alerts the guard to turn toward the sound (`Suspicious`), rewarding `C` crouch for silent approach behind guards.
  - Physically bumping into a guard (< 0.9m) immediately turns them toward the player (`Suspicious` / rapid awareness ramp) so players cannot phase through a guard's back.
- **Thrown Lure (`Q`) (`src/game/lure.ts`):**
  - Throws a small metallic bolt/coin in a parabolic arc toward the player's mouse aim point (clamped to ~11m max throw distance and clipped before solid walls so lures never land inside containers).
  - On landing, emits an expanding floor sound ring (~8.5m radius) that pulls nearby non-Alert guards on the same floor into `Investigating` toward the landing point.
  - Infinite throws with a short cooldown (~1.5s) for v1 prototype playtesting.
- **3-Hit Player Lethality & Fast Retry:**
  - Player starts with 3 HP. Guard shots are telegraphed (visible laser/aim line or muzzle flash + fast tracer) and deal 1 damage per hit with brief hit feedback.
  - At 0 HP, player enters **Downed** state: controls lock, a clean noir overlay prompts instant retry, and a **single tap of `R`** resets the entire Infiltration immediately (while alive, `Hold R` stays 0.6s to prevent accidental resets).
- **Cutaway Sync & HUD:**
  - Upper-floor guards, their vision cones, and state markers (`?` / `!`) respect Warehouse 04's `upperFloor` cutaway opacity so they never float over an opaque roof.
  - HUD adds: 3-pip health indicator, Compound Escalation badge (`CLEAR` / `SUSPICIOUS` / `ALERT`), `FOCUS` indicator, and updated controls legend (`Q` Lure · `Hold Space` Focus).

## Non-Goals (Deferred to BETA 3–4)
- `E` silent takedowns, body dragging, hiding bodies in Hiding Spots, `Left-Click` silenced pistol, security cameras, Security Terminal interaction, Primary Objective pickup, extraction & rating screen.
- Web Audio SFX, rain/atmosphere particles, post-processing shaders, guard X-ray outlines through walls, `?edit=1` map editor.

## Anti-Goals
- Instant binary detection on touching a vision cone edge (must preserve the 2-stage human reaction window).
- Guards snagging on shipping container corners or clipping through walls when lured or chasing.
- Vision cones washing out the noir sodium-amber and crimson lighting during normal play.
- Breaking browser reload shortcuts (`Cmd+R` / `Ctrl+R`) or accidental-reset protection while alive.

## Constraints
- Keep `src/game/` simulation modules pure TypeScript (no Three.js imports) and covered by `Vitest` unit tests, matching Beta 1's architecture.
- Keep `v1.0.0 BETA 2` lean to stay comfortably ahead of the **Jan 12, 2027** quota guardrail.
- Maintain `GLOSSARY.md` domain terms (`Compound`, `Infiltration`, `Escalation State`, `Lure`).

## Approaches Considered
- **Approach A — Pure-TS Stealth Sim + Per-Floor 2D Grid A\* (Chosen):** Dedicated pure-TS modules (`visibility.ts`, `navGrid.ts`, `guards.ts`, `lure.ts`) paired with Three.js visualizers in `src/scene/`. Unit-testable, crisp clipped vision cones, rock-solid container navigation, and directly reusable for Beta 3's Security Room camera-dispatch.
- **Approach B — Direct Wall-Sliding Steering (No Pathfinding):** Faster initially, but guards lured around shipping containers or warehouse doorways snag on corners and would require a rewrite in Beta 3. Rejected.
- **Approach C — `THREE.Raycaster` Against Scene Meshes:** Couples stealth rules to Three.js rendering, harder to test, heavier per-frame across multi-ray cones, and vulnerable to false occlusion from roofs/decorative props. Rejected.

## Decisions Made by User
- **Tactical & Recoverable stealth loop:** Always-readable tactical feedback, low-cover crouch stealth, and recoverable `Alert` cooldown after breaking line of sight.
- **2-Stage Detection:** Short delay (`Suspicious` → `Investigating` last known spot) before a longer delay triggers full `Alert` combat/search.
- **Hybrid Vision Cones + Hold `Space` Tactical Focus:** Very faint distance-fading cones in normal play; holding `Space` boosts cones to ~70% opacity with full-range readability and smooth ~0.35x slow-mo timescale.
- **Approach A** architecture.

## Builder Calls (Resolved & Confirmed)
- **Floor-Locked Guards (BETA 2):** Guards patrol, investigate, and hunt on their spawned floor (`0` or `1`) via independent per-floor 2D grids. If the player escapes up/down the warehouse ramp to another floor, guards lose LOS and sweep the ramp entrance before cooling down.
- **Perimeter Fences (`fence-*`):** Block movement, sight, shots, and thrown Lures so players can safely scout outside the south gate at spawn without getting spotted through chain-link.
- **Multi-Guard Noise Rules:** A `Q` Lure pulls only the **closest** eligible non-Alert guard in range (clean single-guard isolation). A **gunshot** pulls **all** nearby non-Alert guards in range, with soft guard-to-guard separation so guards never stack on the same pixel.
- **Guard Roster (6 guards in The Dockyard):** 2 container-yard patrollers, 1 loading-bay patroller, 1 Security Room watch guard, and 2 Warehouse 04 2F/mezzanine patrollers (tuned so a pure-stealth ghost path exists from south gate → 2F office → extraction van).
- **Vision Cone Spec:** ~72° full FOV, ~11.5m sight range, 44 rays per cone for crisp wall/container clipping.
- **Lure Spec:** Infinite `Q` throws with 1.5s cooldown, 11m max throw range, 8.5m sound ring radius.
- **Lethality & Downed Reset:** 3 player HP; 0.45s aim telegraph before first shot, ~0.85s between follow-up shots while LOS holds; single tap `R` resets immediately when Downed (alive still uses 0.6s Hold `R`).
- **Guard Shot Accuracy:** Telegraphed line-of-sight hitscan/fast-tracer check at fire moment — if the player ducks behind cover before the telegraph finishes, the shot hits cover and misses cleanly.

## Left to the Builder
- Exact patrol waypoint coordinates, pause durations, and movement speeds (patrol ~2.2 m/s, investigate ~3.0 m/s, alert ~4.2 m/s) tuned for fair ghosting in `dockyard.json`.
- Exact shader/vertex-color gradient implementation for radial cone fade-out and crisp range arc in `visionConeMesh.ts`.
- Visual styling of guard meshes (distinct silhouette/visor/flashlight tint from the player), floating `?` / `!` status pips, and bullet tracer/muzzle flash cleanup.
