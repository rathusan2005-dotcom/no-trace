# v1.0.0 BETA 3 — Full Stealth Loop ("No Trace") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the complete BETA 3 raw-gameplay stealth loop in **The Dockyard** — fixing the 2F cutaway Z-fighting and parapet crouch-cover bugs, adding silenced pistol combat with live aim laser, `E` silent takedowns, brisk body dragging & Hiding Spots, sweeping Floor-0 security cameras with dual sirens and Security Terminal shutdown, a randomized Keyholder guard with intro camera flyover unlocking the 2F Office, and the Primary Objective briefcase + extraction loop.

**Architecture:** Modular pure-TypeScript simulation systems (`combat.ts`, `bodies.ts`, `cameras.ts`, `objectives.ts`) paired with focused `guards.ts` hooks and thin Three.js visualizers (`cameraMesh.ts`, `bodyMesh.ts`, `objectiveMesh.ts`, `guardMesh.ts`, `lureMesh.ts`, `cameraRig.ts`), plus subtle Web Audio global alarm synthesis (`alarmAudio.ts`).

**Tech Stack:** TypeScript, Three.js, Vite, Vitest, Web Audio API.

**Spec:** `docs/superpowers/specs/2026-12-26-beta-3-stealth-loop-design.md`

## Global Constraints
- `src/game/` simulation modules must remain pure TypeScript with zero Three.js imports (except optional browser-safe Web Audio in `alarmAudio.ts`) and be covered by Vitest unit tests.
- Follow `GLOSSARY.md` domain vocabulary (`Compound`, `Infiltration`, `Primary Objective`, `Evidence`, `Hiding Spot`, `Security Terminal`, `Lure`, `Escalation State`).
- Keep BETA 3 lean ahead of the **Jan 12, 2027** quota guardrail; defer rating screen, lethal/non-lethal split, ammo/looting, recon drone, and cross-floor AI ramp traversal.

## Review Focus
- **Crouched shots behind low cover:** Aim laser and pistol raycast must both stop at low cover (`height >= 0.85m`) while crouched so players cannot snipe invisibly behind cars, crates, or 2F parapets.
- **Security Room guard down vs. live camera:** Neutralizing `guard-security-room` stops camera-shoot dispatches, while stepping into a live camera cone still triggers the autonomous global siren until disabled at the Security Terminal.
- **Locked 2F Office soft-lock prevention:** Keyholder roll must exclude `guard-security-room` and never spawn inside the locked office; neutralizing the Keyholder must immediately remove the locked door collider.
- **Dragging into walls/doorways & firing while dragging:** Dragged bodies must resolve against solid colliders without snagging the player; pressing `Left-Click` while dragging auto-drops the body and fires immediately.
- **Intro flyover safety:** Guards and cameras must not move or spot the player while the intro camera flyover is active, and skipping (`Space`/`Click`/`Esc`) must immediately restore normal framing and cutaways.

---

### Task 1: BETA 2 Bug Fixes & Dockyard BETA 3 Compound Layout

**Files:**
- Modify: `src/types/compound.ts`
- Modify: `src/compounds/dockyard.json`
- Modify: `src/scene/buildCompound.ts`
- Modify: `src/game/collision.ts`
- Modify: `tests/compound.test.ts`, `tests/buildCompound.test.ts`

**Interfaces:**
- Produces:
  - `GuardSpawnDef.role?: 'patrol' | 'security'`
  - `PropKind` includes `'locker'`
  - `CameraDef` adds optional `floor?: FloorLevel`, `range?: number`, `fovDeg?: number`, `sweepSpeedDeg?: number`
  - `LockedDoorDef` (`id`, `x`, `z`, `y`, `width`, `depth`, `height`, `floor`, `buildingId`, `cutawayLayer`) on `CompoundData.lockedDoors?: LockedDoorDef[]`
  - `BuiltCompoundScene.setDoorUnlocked(doorId: string, unlocked: boolean): void` and dynamic door collider toggle in `extractCompoundColliders` / collider list

- [ ] **Step 1: Add schema types in `src/types/compound.ts`** (`role`, `'locker'`, `LockedDoorDef`, extended `CameraDef`).
- [ ] **Step 2: Update `src/compounds/dockyard.json`**:
  - Remove `isRailing: true` from `wh-u-rail-north-mid` and `wh-u-rail-east-atrium` so both act as solid `1.1m` low cover.
  - Remove `guard-warehouse-2f-mezz`; set `role: "security"` on `guard-security-room`; reroute `guard-warehouse-2f-office` to patrol the 2F mezzanine and east corridor outside `x = 14`.
  - Add 2F Office north partition wall (`wh-u-office-part-n`) and `lockedDoors: [{ id: "door-2f-office", x: 14, z: -11.3, y: 3.5, width: 0.3, depth: 2.6, height: 3.5, floor: 1, buildingId: "warehouse", cutawayLayer: "upperFloor" }]`.
  - Add 3 indoor `locker` props + 3 matching `hidingSpots` (2 on Warehouse 1F, 1 on Warehouse 2F).
  - Add 3 Floor-0 cameras (`cam-wh-interior`, `cam-loading-bay`, `cam-north-yard`) intersecting guard routes, wired into `sec-term-main.cameraIds`.
- [ ] **Step 3: Fix 2F Z-fighting flicker & build locker/door meshes in `src/scene/buildCompound.ts`**:
  - Offset `blackCap` top by `+0.004m` with `polygonOffset: true`.
  - Place `upperFloor` walkable slab tops at `s.y + 0.014` and inset outer perimeter slab edges by `0.03m` so zero faces are coplanar with ground walls/caps or exterior walls.
  - Render `locker` props and `lockedDoors` with a visual locked (crimson) / unlocked (teal + retracted) state via `setDoorUnlocked`.
- [ ] **Step 4: Update & run tests (`tests/compound.test.ts`, `tests/buildCompound.test.ts`)** verifying 5 reachable guards, 3 cameras linked to terminal, 6 hiding spots (including Floor 1), non-railing 2F parapets blocking crouched sight, and zero overlap.

---

### Task 2: Guard Neutralization, Dispatch, Global Alarm & Evidence Discovery

**Files:**
- Modify: `src/game/guards.ts`
- Modify: `tests/guards.test.ts`

**Interfaces:**
- Consumes: `AABBCollider`, `CompoundData`, `visibility.ts`
- Produces:
  - `GuardRuntime`: adds `alive: boolean`, `hp: number`, `role: 'patrol' | 'security'`, `isKeyholder: boolean`, `hitStaggerTimer: number`
  - `EvidenceItem`: `{ id: string; kind: 'body' | 'brokenCamera'; x: number; z: number; floor: FloorLevel }`
  - `GuardManager`: adds `setKeyholder(guardId: string | null)`, `damageGuard(guardId, dmg, shooterX, shooterZ)`, `neutralizeGuard(guardId)`, `dispatchGuard(guardId, x, z, alert?)`, `triggerGlobalAlarm(x, z, floor)`, `checkEvidenceSightings(items: readonly EvidenceItem[])`

- [ ] **Step 1: Add unit tests in `tests/guards.test.ts`** for 1-shot unaware vs. 2-shot Investigating/Alert, silent neutralization, Security Room dispatch (no-op if neutralized), global alarm escalation, and one-time Evidence sighting per guard.
- [ ] **Step 2: Implement the extensions in `src/game/guards.ts`** (skipping dead guards during perception, movement, collision, and lure selection).
- [ ] **Step 3: Run `npx vitest run tests/guards.test.ts`** and verify PASS.

---

### Task 3: Silenced Pistol Combat, Live Aim Laser & `E` Silent Takedowns

**Files:**
- Create: `src/game/combat.ts`
- Create: `tests/combat.test.ts`

**Interfaces:**
- Consumes: `GuardRuntime`, `CameraRuntime`, `AABBCollider`, `visibility.ts`
- Produces:
  - `AimLaserResult`: `{ fromX, fromY, fromZ, toX, toY, toZ, hitKind: 'none' | 'cover' | 'guard' | 'camera', targetId: string | null, dist: number }`
  - `computeAimLaser(origin, yaw, floor, crouched, colliders, guards, cameras, maxRange?)`
  - `createCombatController()` with `canFire()`, `update(dt)`, `reset()`, `fire(origin, yaw, floor, crouched, colliders, guards, cameras)` returning `PistolFireResult` (shot tracer, hit target, `4.2m` shot noise, `2.5m` impact noise)
  - `findTakedownCandidate(player, guards, colliders)` (`1.55m` range, non-Alert, same floor, clear LOS)

- [ ] **Step 1: Write unit tests in `tests/combat.test.ts`** covering aim laser termination on walls/guards/cameras, crouched low-cover blocking shots & laser, standing shots clearing low cover, fire cooldown, and `E` takedown eligibility (rejecting Alert or wall-occluded guards).
- [ ] **Step 2: Implement `src/game/combat.ts`**.
- [ ] **Step 3: Run `npx vitest run tests/combat.test.ts`** and verify PASS.

---

### Task 4: Neutralized Bodies, Dragging & Hiding Spots

**Files:**
- Create: `src/game/bodies.ts`
- Create: `tests/bodies.test.ts`

**Interfaces:**
- Consumes: `GuardRuntime`, `HidingSpotDef`, `AABBCollider`, `resolveCircleAABBs`
- Produces:
  - `BodyRuntime`: `{ guardId, name, x, y, z, floor, yaw, hidden, hiddenInSpotId, beingDragged }`
  - `createBodyManager(hidingSpots)` with `bodies`, `draggedBodyId`, `spawnBody(guard)`, `startDrag(guardId)`, `dropDrag()`, `updateDrag(player, colliders, bounds)`, `findDraggableBody(x, z, floor, maxDist?)`, `findAvailableHidingSpot(x, z, floor, maxDist?)`, `hideDraggedBody(spotId)`, `getSpotCount(spotId)`, `getVisibleEvidence()`, `reset()`

- [ ] **Step 1: Write unit tests in `tests/bodies.test.ts`** for spawning bodies, dragging collision resolution, hiding up to capacity `2` per spot, hidden bodies excluded from `getVisibleEvidence()`, and reset.
- [ ] **Step 2: Implement `src/game/bodies.ts`**.
- [ ] **Step 3: Run `npx vitest run tests/bodies.test.ts`** and verify PASS.

---

### Task 5: Sweeping Security Cameras, Dual Sirens & Security Terminal

**Files:**
- Create: `src/game/cameras.ts`
- Create: `tests/cameras.test.ts`

**Interfaces:**
- Consumes: `CameraDef`, `TerminalLinkDef`, `AABBCollider`, `visibility.ts`, `BodyRuntime`
- Produces:
  - `CameraState`: `'Active' | 'Suspicious' | 'Alarm' | 'Broken' | 'Disabled'`
  - `CameraRuntime`: `{ id, x, y, z, floor, baseYaw, currentYaw, sweepRad, fovRad, range, state, awareness, terminalId, alarmTimer, calloutTimer, localAlarmPulseTimer, trackingPlayer }`
  - `CameraStepResult`: `{ globalAlarmActive, globalAlarmTriggered, globalAlarmTarget, localBodyAlarms, securityDispatches }`
  - `createCameraManager(compound, colliders)` with `cameras`, `update(dt, player, visibleBodies)`, `shootCamera(cameraId)`, `disableTerminal(terminalId)`, `isTerminalDisabled(terminalId)`, `getBrokenCameraEvidence()`, `reset()`

- [ ] **Step 1: Write unit tests in `tests/cameras.test.ts`** for sweep & endpoint pause, active tracking on player sighting, 100% global siren & 6s cooldown, body sighting one-time local siren + dispatch, shooting camera → Broken Evidence + dispatch, and Security Terminal disabling all linked cameras with zero Evidence.
- [ ] **Step 2: Implement `src/game/cameras.ts`**.
- [ ] **Step 3: Run `npx vitest run tests/cameras.test.ts`** and verify PASS.

---

### Task 6: Keyholder, Locked 2F Office, Briefcase, Extraction & Intro Flyover

**Files:**
- Create: `src/game/objectives.ts`
- Create: `tests/objectives.test.ts`
- Modify: `src/scene/cameraRig.ts`
- Modify: `tests/cameraRig.test.ts`

**Interfaces:**
- Produces:
  - `createObjectiveController(compound)` with `keyholderGuardId`, `officeUnlocked`, `briefcaseSecured`, `extracted`, `reset(guards, rng?)`, `onGuardNeutralized(guardId)`, `canPickupBriefcase(player)`, `pickupBriefcase()`, `checkExtraction(player)`, `getObjectiveBanner()`, `resolveInteractPrompt(...)`
  - `OrthoCameraRig`: adds `setZoom(frustumHalfHeight)` / smooth zoom interpolation and `IntroFlyoverState` helper (`startIntro(keyholderPos, compoundBounds, playerPos)`, `skipIntro()`, `updateIntro(dt)`)

- [ ] **Step 1: Write unit tests in `tests/objectives.test.ts` and `tests/cameraRig.test.ts`** verifying Keyholder excludes `security` guard, neutralizing Keyholder unlocks office, briefcase → extraction progression, `E` context prompt priority, and 3-beat intro flyover + instant skip.
- [ ] **Step 2: Implement `src/game/objectives.ts` and extend `src/scene/cameraRig.ts`**.
- [ ] **Step 3: Run `npx vitest run tests/objectives.test.ts tests/cameraRig.test.ts`** and verify PASS.

---

### Task 7: 3D Visuals, Subtle Global Alarm Audio, HUD & Full Engine Wiring

**Files:**
- Create: `src/scene/cameraMesh.ts`
- Create: `src/scene/bodyMesh.ts`
- Create: `src/scene/objectiveMesh.ts`
- Create: `src/game/alarmAudio.ts`
- Modify: `src/scene/guardMesh.ts` (role badges: camera operator & keyholder icons + hide when neutralized)
- Modify: `src/scene/lureMesh.ts` (live aim laser + target lock dot + player suppressed tracer)
- Modify: `src/ui/hud.ts`, `src/style.css` (`[E]` context pill, objective tracker, toast banner, intro skip hint, `INFILTRATION COMPLETE` overlay, updated controls)
- Modify: `src/game/engine.ts` (wire all BETA 3 systems, bump base walk speed `6.1`, crouch `3.0`, drag `80%`, auto-drop on fire, diagonal test, global alarm beacons & audio, intro flyover cutaway sync)
- Modify: `tests/collision.test.ts`, `.agents/STATUS.md`, `.agents/ROADMAP.md`, `package.json` (`1.0.0-beta.3`)

- [ ] **Step 1: Build `src/scene/cameraMesh.ts`, `src/scene/bodyMesh.ts`, `src/scene/objectiveMesh.ts`, and `src/game/alarmAudio.ts`**.
- [ ] **Step 2: Update `src/scene/guardMesh.ts` and `src/scene/lureMesh.ts`** with role badges and live aim laser.
- [ ] **Step 3: Update `src/ui/hud.ts` and `src/style.css`** with `[E]` context prompt, objective HUD, toast notifications, flyover skip hint, and extraction complete card.
- [ ] **Step 4: Wire everything in `src/game/engine.ts`**, update `.agents/STATUS.md`, `.agents/ROADMAP.md`, and `package.json`.
- [ ] **Step 5: Run full verification:** `npm test` + `npm run build` + live browser smoke/visual check (confirm zero console errors, zero 2F Z-fighting flicker, working intro flyover, aim laser, cameras, takedowns, dragging, hiding, briefcase & extraction).
