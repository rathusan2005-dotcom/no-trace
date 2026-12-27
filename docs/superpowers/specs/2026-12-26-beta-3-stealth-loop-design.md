# v1.0.0 BETA 3 — Full Stealth Loop ("No Trace") Design

**Date:** 2026-12-26  
**Status:** Approved

## Intent & Why
Complete the core playable infiltration loop in **The Dockyard** with maximum raw-gameplay polish: fixing two BETA 2 visual/cover bugs (2F cutaway Z-fighting flicker and 2F parapet crouch-cover), surgical silenced pistol combat with a live aim laser, 100% silent `E` takedowns, brisk body dragging into indoor & outdoor **Hiding Spots**, sweeping Floor-0 security cameras wired to the **Security Room** and **Security Terminal**, a randomized **Keyholder** guard with an intro camera flyover that unlocks the **2F Office**, and the **Primary Objective** briefcase + extraction van loop.

The end-of-run **No Trace / Unseen / Compromised** rating screen is intentionally deferred so BETA 3 focuses 100% on making the moment-to-moment stealth, combat, camera, and body-hiding mechanics feel crisp, readable, and fair.

## Goals

### 0. BETA 2 Carryover Fixes (Pre-Requisite Polish)
- **Fix 2F Cutaway Z-Fighting Flicker (`src/scene/buildCompound.ts`):** Eliminate coplanar depth-fighting between ground-floor wall tops, `blackCap` strips, and 2F walkable floor slabs (`y = 3.5`) by offsetting `blackCap` tops slightly above wall tops (`+0.004m` with `polygonOffset`), raising upper-floor walkable slab tops to `s.y + 0.014m`, and slightly insetting upper-floor slab outer edges (`0.03m`) from exterior wall faces so zero faces are coplanar.
- **Fix 2F Parapet Crouch Cover (`src/compounds/dockyard.json`):** Remove `isRailing: true` from `wh-u-rail-north-mid` and `wh-u-rail-east-atrium` (`height: 1.1m`) so those solid waist-high parapet walls act as true **low cover** — blocking guard sightlines when the player is crouched behind them while still allowing standing visibility over the top.

### 1. Movement Polish & Dragging Speed
- **Base Walk Speed Bump:** Increase standard standing walk speed from `5.4` → `6.1` m/s (crouch `2.75` → `3.0` m/s, sprint remains `7.8` m/s) so movement feels snappy even under the ~45° orthographic vertical foreshortening.
- **Diagonal Verification:** Audit and test cardinal vs. diagonal (`W+D`, etc.) world-space displacement and wall-sliding in `collision.ts` / `engine.ts` to guarantee zero unintended diagonal slowdowns or snagging.
- **Body Dragging Speed & Crouch-Dragging:** While dragging a neutralized body standing, move at **80% of base walk speed** (`~4.88` m/s) with sprint disabled. Players can also **crouch while dragging** (`~2.4` m/s, 80% of crouch speed) to stay concealed behind low cover (cars, crates, 2F parapets) along hiding routes.

### 2. Silenced Pistol (`Left-Click`) & Live Aim Laser (`src/game/combat.ts`)
- **Live Diegetic Sightline:** Render a subtle, crisp suppressed-pistol aim laser from the player's muzzle along `player.yaw` to the exact first obstacle (full cover wall/prop, guard, or camera) on the player's floor. A small impact dot sits at the termination point and brightens/shifts tint when locked onto a shootable guard or camera.
- **Option A Combat Balance:**
  - **Unaware (`Patrol` / `Suspicious`) guards:** 1-shot neutralize.
  - **Active (`Investigating` / `Alert`) guards:** 2-shot neutralize (1st shot staggers/alerts them toward the shooter if not already `Alert`; 2nd shot neutralizes).
  - **Muffled Shot Audio Radius:** Firing emits a small `~4.2m` same-floor sound ring (plus a tiny `~2.5m` bullet impact noise if hitting a wall/prop), rewarding positioning and keeping `E` takedowns uniquely valuable up close.
  - **Infinite Ammo (v1):** Infinite silenced ammo with a crisp short fire cooldown (`~0.28s`) and subtle muzzle flash + fast tracer. (Ammo boxes and looting are deferred to post-BETA 3.)
  - **Cover & Floor Rules:** Shots and the live aim laser respect `visibility.ts` height-aware cover based on **player posture**: when standing (`mode = 'full'`), only full cover (`>= 1.8m`) blocks shots so you can shoot over low cover; when **crouched** (`mode = 'crouched'`), **low cover (`>= 0.85m` — cars, crates, dumpsters, 2F parapets) blocks both the aim laser and pistol shots** so players must pop up (`C`) to take a shot instead of sniping invisibly behind cover. Shots only hit targets on the player's current floor (or within ramp elevation tolerance).
  - **Firing While Dragging:** Pressing `Left-Click` while dragging automatically drops the body and fires so players are never locked out in an emergency.

### 3. `E` Silent Takedowns, Bodies & Hiding Spots (`src/game/bodies.ts`)
- **Context-Sensitive `E` Interaction:** A single `E` key handles all stealth interactions with a clear, high-contrast on-screen prompt (e.g., `[E] TAKEDOWN`, `[E] DRAG BODY`, `[E] HIDE BODY`, `[E] DROP BODY`, `[E] DISABLE CAMERAS`, `[E] TAKE BRIEFCASE`, `[E] LOCKED — NEED OFFICE KEY`):
  - Priority order when multiple interactables overlap: `Hide Body` (if dragging near a Hiding Spot) → `Drop Body` (if dragging) → `Takedown` (near eligible guard) → `Take Briefcase` / `Disable Cameras` → `Drag Body`.
- **Silent Takedown:** Within `~1.55m` of a non-Alert guard (any angle if crouched behind, or outside the guard's immediate front awareness arc; 100% silent — zero noise ring). Instantly neutralizes the guard into a draggable body at their position.
- **Body Dragging & Hiding:**
  - Neutralized guards become persistent **Evidence** (`BodyRuntime`) lying on the floor until stashed in a **Hiding Spot**.
  - Pressing `E` near a body grabs it; the body trails smoothly behind the player (resolved against wall colliders so it doesn't clip through walls) while moving at `80%` base walk speed.
  - Pressing `E` within `~1.8m` of an available **Hiding Spot** (capacity: 2 bodies per dumpster/locker) permanently hides the body — it disappears from world rendering and is completely invisible to guards and cameras.
- **Evidence Discovery by Guards:**
  - Any patrolling/non-Alert guard whose vision cone has unobstructed LOS to an unhidden body immediately jumps to `Investigating` at the body's position (and escalates to `Alert` / heightened search on reaching it, alerting nearby guards within earshot). Each discovered body triggers discovery once per guard so guards don't infinite-loop on the same body.
- **Expanded Dockyard Hiding Spots (`src/compounds/dockyard.json`):**
  - Keep the 3 existing exterior dumpsters (`dumpster-west`, `dumpster-north`, `dumpster-east`).
  - Add **3 indoor Hiding Spots** (industrial steel lockers):
    1. Warehouse 1F north wall (`floor: 0`, near interior crates)
    2. Warehouse 1F Security Room corridor (`floor: 0`, just outside Security Room north wall)
    3. Warehouse 2F east wing (`floor: 1`, near the south corridor)

### 4. Sweeping Security Cameras, Security Terminal & Camera-Operator Guard (`src/game/cameras.ts`)
- **Warehouse Roster Tuning (`dockyard.json`):** Remove `guard-warehouse-2f-mezz` so Warehouse 04 feels less cramped (5 total guards: 2 yard patrollers, 1 loading-bay/interior patroller, 1 Security Room watch, 1 wider-roaming 2F guard outside the locked office).
- **3 Floor-0 Cameras Intersecting Guard Routes (`dockyard.json`):**
  1. `cam-wh-interior` — Warehouse 1F interior wall, sweeping the main warehouse floor across `guard-bay-patrol`'s route.
  2. `cam-loading-bay` — Warehouse 1F south exterior wall, sweeping the loading bay apron across `guard-bay-patrol` and `guard-yard-south` routes.
  3. `cam-north-yard` — West exterior warehouse/container wall, sweeping the north container lane across `guard-yard-north`'s route.
  - All 3 cameras are linked to `sec-term-main` (`Security Terminal` in the crimson Security Room).
- **Camera Vision, Tracking & Alarm Visuals:**
  - Each active camera sweeps smoothly back and forth across `sweepDeg` around `yaw` with brief endpoint pauses, projecting a floor-clipped vision cone using the exact same color language as guards: **cool blue/cyan (`Active`) → amber (`Suspicious` / body spotted) → red (`Alarm`)** (enhanced during Hold-`Space` Tactical Focus).
  - **Active Target Tracking:** When spotting the player (filling awareness or in `Alarm`), the camera smoothly pivots to track the player within its sweep/range cone.
  - **Local Alarm Visuals (Body Spotted):** Emits a pulsing red floor sound ring (`~12m`) and displays a flashing alarm icon above the camera.
  - **Global Alarm Visuals & Subtle Audio (Player Spotted at 100%):** Activates rotating red sweeping warning beacons around the compound + a subtle, non-jarring synthesized Web Audio alarm pulse (gentle low-volume ping that stops automatically once the alarm cools down or on reset).
- **Camera Detection Rules:**
  - **Spots Player (Global Siren):** Fills a camera awareness meter (`0 → 100`, faster up close, slower when crouched). At `100%`, triggers a **global Compound siren**: camera cone turns crimson, dispatches the Security Room guard (if alive), and alerts guards across the Compound to investigate/hunt the spotted position. **This siren is autonomous** — even if `guard-security-room` is already neutralized, stepping into a live camera's cone still triggers the global siren, keeping the **Security Terminal (`E`)** high-value.
  - **Spots Unhidden Body or Takedown/Kill in View (Local Siren):** Immediately flags that body (once per body, no infinite re-trigger), turns the camera cone amber/crimson briefly, dispatches `guard-security-room` (if alive) to the body's coordinates, and emits a **local siren (`~12m` same-floor)** pulling nearby Floor-0 guards to investigate.
  - **Camera Alarm Cooldown State Machine:** While in `Alarm` (player spotted), the camera locks onto the player's last spotted bearing and throttles guard position updates (`~3s` interval) while the player remains visible; once the player breaks LOS for `~6s`, the camera cools down back to sweeping `Active` so lanes are never permanently soft-locked.
  - **Shot by Player (`Left-Click`):** Cuts the camera feed immediately, stops its cone, leaves a sparking broken-camera mesh (**Evidence**) on the wall, and dispatches the Security Room guard (if alive) to inspect the broken camera.
  - **Broken Camera Evidence:** Any patrolling Floor-0 guard who walks within sight of a shot/sparking camera spots the **Evidence** and investigates the area.
  - **Security Room Payoff:**
    - Put a clear diegetic **camera-operator icon** (camera/monitor badge) floating above `guard-security-room` so players immediately identify them.
    - If `guard-security-room` is already neutralized, shooting a camera triggers **no dispatch** (only patrolling guards who physically see the sparking camera react), while live cameras still sound their autonomous sirens if tripped.
    - Interacting with the **Security Terminal (`E`)** silently disables all linked cameras (`disabled` state — cones vanish, no sparks, no sirens, **zero Evidence**, no dispatch).

### 5. Random Keyholder Guard, Locked 2F Office & Intro Camera Flyover (`src/game/objectives.ts`, `src/scene/cameraRig.ts`)
- **Random Keyholder Assignment:**
  - At the start of each Infiltration (and on each `R` restart), randomly assign **1 eligible guard** as the **Keyholder** — excluding `guard-security-room` so the **key icon** and **camera-operator icon** never collide on the same guard.
  - Render a clear diegetic **key icon** (amber/gold key badge) above the Keyholder guard (visible through Tactical Focus / during intro flyover, and respecting building cutaway opacity during normal play).
- **Locked 2F Office Door:**
  - Seal the 2F Office doorway at `x = 14` with a partition wall + locked security door collider/mesh (adjusting `guard-warehouse-2f-office`'s patrol waypoints to roam the 2F mezzanine & east corridor outside the locked office).
  - Neutralizing the Keyholder guard (via `E` takedown or silenced pistol) **automatically unlocks the 2F Office** with a crisp HUD notification (`OFFICE KEY ACQUIRED — 2F OFFICE UNLOCKED`), turning the door indicator from crimson to teal and removing/opening the door collider.
- **Intro Camera Flyover (`cameraRig.ts`):**
  - When a fresh Infiltration begins, run a smooth 3-beat scripted camera sequence (~4.2s total, **skippable anytime** with `Space`, `Left-Click`, or `Esc`):
    1. **Zoom In on Keyholder (~1.5s):** Pan & tighten ortho zoom (`frustumHalfHeight` ~6.2) directly onto the randomly chosen Keyholder guard with their key icon pulsing; if the Keyholder is inside Warehouse 04, temporarily force the relevant roof/upper-floor cutaway open so they are clearly visible.
    2. **Zoom Out to Compound Overview (~1.5s):** Pull back (`frustumHalfHeight` ~22.5) to center the whole Compound so the player sees where the Keyholder sits relative to the warehouse, cameras, and spawn.
    3. **Return to Player (~1.2s):** Smoothly glide and zoom back to normal gameplay framing (`11.2`) on the player and unlock controls.
  - During the flyover, simulation AI/timers pause cleanly so guards don't wander off or spot the player before control is handed over, and a subtle `PRESS SPACE / CLICK TO SKIP` hint appears at the bottom.

### 6. Primary Objective Briefcase & Extraction Loop (`src/game/objectives.ts`)
- **Briefcase (`obj-dockyard-intel`):** Sits on `upper-office-desk` inside the 2F Office with a clean glowing teal/amber briefcase mesh and diegetic marker. Pressing `E` picks it up and updates the HUD objective banner to `EXTRACT AT VAN (SOUTH GATE)`.
- **Extraction Zone:** Once the briefcase is secured, the extraction van zone (`x: -20.5, z: 20.6, radius: 2.8`) activates with a subtle pulsing ground ring. Walking into the zone completes the Infiltration, locks controls, and displays a clean minimal **INFILTRATION COMPLETE** overlay with a single-tap `R` replay prompt (full rating breakdown deferred).

## Non-Goals (Deferred Post-BETA 3)
- **No Trace / Unseen / Compromised** rating calculation & end-of-run breakdown screen.
- **Lethal vs. Non-Lethal** distinction (pistol kill vs. `E` knockout feeding separate ratings).
- **Ammo boxes, limited ammo, and looting bodies** (e.g., looting keycards/ammo off downed guards).
- **Recon Drone** gadget for scouting the Compound.
- **Cross-floor AI ramp traversal** (Floor-0 guards walking up/down the warehouse ramp to Floor 1).
- Web Audio SFX, ink outlines, rain particles, and `?edit=1` map editor.

## Anti-Goals
- **Sluggish dragging** or getting stuck on doorways/containers while moving a body.
- **Unreadable aim:** Guessing where a 2.5D angled shot will land without a laser sightline.
- **Icon clutter:** Stacking the key icon and camera-operator icon on the same guard.
- **Unfair intro:** Guards moving or spotting the player during the intro camera flyover, or an unskippable flyover on repeat runs.
- **Soft-locked office:** Keyholder spawning unreachable or locked inside the very office their key opens.

## Constraints
- Keep `src/game/` simulation modules pure TypeScript (zero Three.js imports) and covered by `Vitest` unit tests.
- Keep `v1.0.0 BETA 3` lean to stay comfortably ahead of the **Jan 12, 2027** quota guardrail.
- Use `GLOSSARY.md` domain vocabulary (`Compound`, `Infiltration`, `Primary Objective`, `Evidence`, `Hiding Spot`, `Security Terminal`, `Lure`, `Escalation State`).

## Approaches Considered
- **Approach 1 — Modular Pure-TS Sim Systems + Thin Three.js Visuals (Chosen):** Dedicated pure-TS modules (`combat.ts`, `bodies.ts`, `cameras.ts`, `objectives.ts`) paired with thin scene visualizers (`cameraMesh.ts`, `bodyMesh.ts`, `objectiveMesh.ts`, aim laser in `lureMesh.ts`, diegetic role icons in `guardMesh.ts`) and zoom/flyover support in `cameraRig.ts`. Matches BETA 2's architecture, keeps every stealth rule unit-testable in Vitest, and leaves clean seams for post-BETA 3 looting, drones, and ratings.
- **Approach 2 — Guard-Centric Extension:** Fold combat, bodies, and cameras directly into `guards.ts` (already 761 lines) and `engine.ts` (already 589 lines). Rejected because it creates a dense monolith that slows down tuning and debugging.
- **Approach 3 — Generic Event-Bus / ECS Architecture:** Introduce a pub/sub bus and generic interactable/evidence registries. Rejected as unnecessary boilerplate for BETA 3's lean scope.

## Decisions Made by User
- **BETA 2 Bug Fixes Included:** Fix 2F cutaway Z-fighting wall/slab flicker and make 2F parapet walls (`wh-u-rail-*`) block guard sightlines when crouched.
- **Option A Pistol vs. Takedown Balance:** 1-shot silenced pistol on unaware guards (2-shot on Alert) with small muffled noise; 100% silent `E` takedowns; low cover blocks crouched shots & aim laser so you pop up to shoot.
- **Live Aim Laser:** Visible sightline showing exact bullet termination point; infinite ammo for now.
- **Movement & Dragging:** Bump base walk speed slightly, verify/fix diagonal feel, and set body dragging to ~80% of the new walk speed.
- **Floor-0 Cameras & Dual Sirens:** Keep cameras on Floor 0 for now (cross-floor AI deferred); camera spotting the **player** triggers an autonomous **global siren** (even if Security Room guard is neutralized, keeping the Security Terminal essential); camera spotting a **body/kill** triggers a **local siren** + Security Room dispatch; Security Room guard gets a distinct camera-operator icon; neutralizing them first disables camera-shoot dispatches.
- **Warehouse De-cluttering:** Remove one warehouse guard in lieu of the interior camera; add indoor Hiding Spots (including 2F).
- **Random Keyholder + Intro Flyover:** Randomly pick 1 guard with the 2F Office key (auto-unlocks on neutralize for now), show a key icon on them, and run an intro camera zoom-in → full-map zoom-out → return-to-player sequence.
- **Scope Priority:** Keep Primary Objective briefcase + extraction; defer rating screen, lethal/non-lethal split, looting/ammo, and recon drone to later updates.
- **Approach 1** architecture.

## Builder Calls (For User Review)
- **Guard Roster Swap:** Remove `guard-warehouse-2f-mezz` (leaving 5 total guards) and reroute `guard-warehouse-2f-office` to patrol the 2F mezzanine + east corridor outside the locked 2F Office so the office stays sealed until unlocked.
- **No Icon Collision:** Exclude `guard-security-room` from the random Keyholder roll so the camera-operator icon and key icon always belong to two distinct guards.
- **Crouch-Dragging Allowed:** Players can crouch while dragging (`~2.4` m/s, 80% of crouch speed) so yard & 2F body-hiding routes can use low cover behind cars, crates, and parapets.
- **Camera Alarm Cooldown:** Alarmed cameras throttle guard callouts (`~3s`) while the player stays in view and cool down back to sweeping `Active` ~6s after LOS is broken; body sightings flag each body once so cameras don't infinite-spam.
- **Firing While Dragging:** `Left-Click` while dragging auto-drops the body and fires immediately so combat never feels jammed.
- **Hiding Spot Capacity:** Each dumpster or locker holds up to `2` hidden bodies.
- **Intro Flyover on `R` Restart:** Replays on `R` restart (since a new random Keyholder is rolled each run) and is instantly skippable with `Space` / `Left-Click` / `Esc`.
- **Pistol on `Investigating` Guards:** `Patrol` and `Suspicious` = 1-shot; `Investigating` and `Alert` = 2-shot, so sneaking up before a guard starts actively hunting stays cleanly rewarded.

## Left to the Builder
- Exact 3D mesh styling for cameras, sparking broken-camera particles, steel lockers, briefcase glow, locked/unlocked office door indicator, and floating role icons (camera & key badges).
- Exact tuning of camera sweep speeds, endpoint pause durations (`~1.2s`), camera awareness fill/decay rates, and drag-body follow offset/smoothing.
- Exact HUD styling for the `[E]` context prompt pill, objective banner, and minimal `INFILTRATION COMPLETE` overlay.
