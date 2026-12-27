# No Trace — v3.0.0 BETA 1 Design Spec: *Saltgate Annex* ("Start From Nothing")

> **Status:** Final draft — ready for user approval (post builder check)
> **Target Milestone:** `v3.0.0 BETA 1` (Mission 3)
> **Follows:** `v2.0.0` Stable (`Dockyard` M1, `Smuggler's Haven` M2, Dual-Caliber Loadout, Settings, Dialogue/Cutscene Engine, Real Foley Audio)

---

## 1. Intent & Why

Mission 2 (*Smuggler's Haven*) ends with Voss suffocating Ghost in the extraction van and stamping him `ERASED.`. *Saltgate Annex* pays that betrayal off emotionally and mechanically:

- **Emotional core:** Ghost wakes up freezing inside an OIS black-site sub-zero holding wing—not as a special target, just the latest disposable asset dumped on a conveyor belt behind `SPECTER`, `WRAITH`, and `PHANTOM`. OIS isn't evil in a loud cartoon way; they're cold, bureaucratic, and already recruiting his replacement while converting *Dockyard 04* into a holding cage for the cancer-trial researchers.
- **Mechanical arc:** Strip the player down to **`1 HP` and unarmed**, force fragile pure-stealth survival through Zone 1 and Zone 2, give them a genuine 3-way sandbox breach across the Inner Fence, and then trigger a huge mid-level pivot at the **Armory / Weapons Lab** (Full Heal + Ghost's own logged `9MM` + **Checkpoint 1** + **Recon Drone** + limited **Suppressed Sniper**) so the final stretch through Zone 3 feels like becoming the predator again.
- **Contrast with Mission 5:** Keep *Saltgate Annex* cold, icy, sterile white-LED, and surgical. The big compound-burning explosion finale stays reserved for **Mission 5 (OIS Headquarters)**.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. Ship **Compound #3: `Saltgate Annex`** (`src/compounds/saltgate-annex.json`, ~`96 × 84 m`, 2 walkable floors `0 | 1` plus visual-only upper structures/crowns), set `playable: true` in the Campaign Dossier as Mission `03` (matching M1/M2 so it is immediately selectable without replaying M2, and directly playable via `?map=saltgate-annex`).
2. Deliver the **3-zone progression**:
   - **Zone 1 (Cold Block + Mess Hall / Kitchen):** `1 HP`, hunched posture, unarmed (`0 EMP / 0 Smoke`; improvised `[Q]` Lures available), 3 unarmed detention orderlies, 3 dead former Ghosts, 1 dying former Ghost with quiet `[E] Mercy`, `[E] Wire Cutters` + `[E] Lighter`.
   - **Zone 2 (Central Snow Yard + Personnel Admin + War Room + Firing Range):** Armed mercs carrying loud `.45` sidearms, split Primary Objectives across two buildings, **active sweeping white LED Searchlight #1** (disablable via terminal/breaker), **3-way Inner Fence breach** (`Wire Cutters` / `Lighter + Propane Tank` masked by live Firing Range / `Hard Tactical Gate` with overlapping guards + camera).
   - **Zone 3 (Armory / Evidence Lock + Weapons Lab + Upper Yard + Gatehouse Overpass + Outer Perimeter):** Full Heal + Signature `9MM` (**Checkpoint 1**), OIS prototype **Recon Drone**, **Suppressed Sniper (3 rounds, same-floor)**, first-time **EMP + Smoke** unlock/restock, heavy final squad + **active Searchlight #2**, and idling **Snowcat** extraction.
3. Ship **Alpine White-LED Visual & Atmospheric Theme** (M3 only): snow ground/drifts, blowing snow particles, player/guard cold breath puffs, **3-tier guard-detectable snow footprints** (crouch = none · walk = short fade, detectable while visible · sprint = permanent, detectable), bright cool-white LED lamps & active sweeping white searchlights (replacing amber sodium), continuous `horror_ambience.mp3` layered over stealth BGM, and `footstep_snow_1..3.mp3` surface audio.
4. Ship **global `.45` blood drag trails**: dragging any guard neutralized by a **`.45` shot** paints a persistent crimson trail behind the body across all compounds (high visual contrast on snow; visual-only, never `Evidence`).
5. Ship **Checkpoint 1** at Armory recovery (`Full Heal` + `Signature 9MM`) so dying in the tougher Zone 3 finale never forces replaying Zone 1–2 at `1 HP`.
6. Keep **`No Trace` purity intact**: every required path and the Mercy interaction must permit a `NO_TRACE` rating with zero forced `Evidence`.

### Non-Goals
- No full compound-wide fire/explosion chain (saved for Mission 5).
- No automatic rifles, shotguns, or SMGs (would flatten stealth balance).
- No new 3D walkable floor index beyond `FloorLevel = 0 | 1`.
- No AI-vs-AI faction combat or friendly NPC escort (escort starts in Mission 4).
- No voice acting or pre-rendered cutscenes (stay strictly within *Escapists*-style floating world text + garble synth).

### Anti-Goals (Would Ruin It Even If It Worked)
- **No rotting corpses / "basement smells" humor** — Cold Block must feel sterile, sub-zero, and grimly bureaucratic.
- **No sloppy Voss** — Ghost survived because OIS used clean asphyxiation (`bag_crinkle` callback) and exhausted contractors dropped him without double-checking his pulse during a blizzard.
- **No `Sin City` crimson flash or kill thump on `[E] Mercy`** — it must feel completely distinct from a combat kill and never penalize stealth or leave `Evidence`.
- **No forced `Evidence` on the mandatory Inner Fence breach** — cut wire never triggers `Evidence`.
- **No unfair `1 HP` trial-and-error** — Zone 1 cells act as safe hiding alcoves with generous patrol gaps; Checkpoint 1 protects the final act.

---

## 3. Approaches Considered

| Decision Area | Alternatives Considered | Picked & Why |
|---|---|---|
| **Wake-up & Cell Block** | (A) Body-bag drop in sub-zero Cold Hold due to tired contractor crew; (B) Cell 5 dying Ghost somehow opens Ghost's door; (C) Interrogation hold + power flicker | **A** — Preserves Voss's competence, links directly to M2's `bag_crinkle` ending, removes cartoonish rotting-body smell, and grounds the "We're Just the Janitors" merc theme in frame 1. |
| **Inner Fence Breach** | Single Wire Cutters lock (linear backtracking) vs. Loud compound-wide propane explosion vs. **3-way sandbox breach** | **3-way breach** — Wire Cutters (quiet, non-Evidence) · Kitchen Lighter + small Propane Tank inside live Firing Range acoustic mask · Hard tactical Gate (2–3 guards in ~90% overlapping cones + camera). Keeps Smuggler's Haven's route freedom while saving the big explosion for M5. |
| **Armory Weapons Payoff** | Improvised baffle only vs. `9MM` + Recon Drone only vs. **`9MM` + Recon Drone + 3-round Suppressed Sniper + EMP/Smoke** | **Full black-ops payoff** — Recovering Ghost's *own* tagged `9MM` carries huge emotional punch; adding the prototype Recon Drone and a 3-round Suppressed Sniper (naturally constrained by vertical buildings/overpasses on the ortho camera) makes Zone 3 an unforgettable "become the predator again" climax. |
| **Lighting Palette** | Reuse sodium-amber exterior lighting vs. **Cool white LEDs & white searchlights (M3 only)** | **Cool white LEDs** — Visually signals sterile government black-site vs. street-noir docks/slums; small warm tungsten desk lamps can remain inside Planning/Barracks rooms for readable figure-ground contrast. |

---

## 4. Story Beats, Cutscenes & Minimal Dialogue

Follows the existing `src/game/dialogue.ts` / `src/game/cutscenes.ts` / `src/game/overheard.ts` / `src/game/lore.ts` patterns—short, punchy *Escapists*-style floating world text, zero exposition dumps.

1. **Intro Cutscene — *Cold Block* (skipped on `R` / checkpoint retry):**
   - Tight camera on Ghost waking up hunched at `1 HP` on a frosted concrete slab next to a **zipped-down black body bag**. Blinking `TEMP: -4°C` wall display. Blowing snow visible through a barred ceiling slit. `horror_ambience.mp3` + cold wind bed, no radio.
   - Ghost (`ghost_quiet`): *"Still breathing. Voss didn't use a bullet."*
2. **Cells 1–3 — *Retired Assets* (environmental, no cutscene):**
   - Frozen, tagged former Ghosts in shredded black-ops gear behind frosted bars. Door tags (hover/read): `SPECTER — PENDING DISPOSAL`, `WRAITH — PENDING DISPOSAL`, `PHANTOM — PENDING DISPOSAL`.
3. **Cell 4 — *The Dying Ghost* (proximity dialogue + optional moral beat):**
   - Former Ghost (`ghost_quiet`, lower/ragged pitch): *"...new guy? ...He told you... you were the best... didn't he?"*
   - Former Ghost: *"...don't let me freeze... down here."*
   - Prompt: **`[E] Mercy`** (optional; player can also walk past). Triggering plays a soft exhale/cloth hush, fades him to still, **no `Sin City` impact frame, no kill thump, no `Evidence`, no alarm, does not count toward `guardsNeutralized` or `unhiddenBodies`**.
4. **Overheard "Janitors" — *Central Yard / Barracks* (`src/game/overheard.ts`):**
   - Merc A: *"Storm grounded the disposal truck. Four stiffs in Cold Block till Thursday."*
   - Merc B: *"Leave it. Keep the Dockyard transfer warm—they're already pulling his replacement from Fort Mercer."*
5. **Primary Objective A — *Personnel / Barracks Admin* (`src/compounds/saltgate-annex.json`):**
   - Ghost's `ERASED` burn notice + draft intake folder for the next Ghost (`POTENTIAL ASSET — PENDING SIGNATURE`).
   - Ghost (`ghost_quiet`): *"They're already signing the next one."*
6. **Primary Objective B — *Camp Office / War Room*:**
   - Redlined `DOCKYARD 04` corkboard (black container placements, camera arcs, guard posts foreshadowing Mission 4) + `DOCKYARD 04 — DETAINEE HOLDING` transfer order.
   - Ghost (`ghost_quiet`): *"And they turned the Dockyard into a cage."*
7. **Firing Range Propane Cue (internal monologue, non-blocking):**
   - Muffled gunfire loop + flashing targets behind netted wall. Approaching the small propane tank without the lighter:
     - Ghost (`ghost_quiet`): *"Range gunfire covers a blast. Need a lighter."*
   - With the lighter: prompt reads **`[E] Ignite Tank (2.5s)`**.
8. **Armory / Evidence Lock — *Signature Recovery* (mini-beat + Checkpoint 1):**
   - Evidence crate tagged **`ASSET-04 — REASSIGNMENT PENDING`** beside empty/retired tags for `SPECTER`, `WRAITH`, `PHANTOM`.
   - First-Aid Kit (`[E] Heal`: `1 HP → max HP`, straightens hunched posture).
   - Signature `9MM` (`[E] Recover 9MM`: restores silenced `9MM` with starting reserve ammo, e.g. `8` rounds).
   - Once **both** are picked up (or upon picking up the `9MM` — **Checkpoint 1 triggers on `9MM` recovery**, saving full objective/heal/inventory state? *Builder call below:* if player grabs `9MM` before First-Aid Kit, checkpoint still captures current state cleanly and never locks them out of healing):
     - Ghost (`ghost`): *"My piece. Tagged for the next guy. Full pulse—time to finish this."*
     - *(If `9MM` is grabbed while still at `1 HP`, omit "Full pulse—" or play the line when the second of the two is collected.)*
9. **Weapons Lab — *Prototype Annex* (optional/side reward in Zone 3):**
   - Briefing sheet lore prop noting OIS field R&D prototypes (`RECON MICRO-DRONE`, `BOLT-ACTION SUPPRESSED MARKSMAN — 3 RDS`, plus `EMP` / `Smoke` gear unlock crate).
10. **Extraction — *Alpine Ridge Snowcat*:**
    - Unlocks once **both** Primary Objectives (`ERASED`/Personnel + `DOCKYARD 04`/War Room) are collected.
    - Idling Snowcat parked beyond the outer perimeter fence in pines and blowing snow, white headlights cutting through storm—no handler inside.
    - Ghost (`ghost`): *"Voss thinks I'm dead. Good. That makes me a ghost again."*
    - Summary screen displays normal mechanical rating (`NO TRACE` / `UNSEEN` / `COMPROMISED`) for Dossier tracking, with story stamp override: **`EVIDENCE: 0`** (when zero) / **`STATUS: UNLISTED`**.

---

## 5. Spatial Blueprint & Zone Pacing (`96 × 84 m`, South → North)

```text
                [ ALPINE PINES / BLIZZARD / IDLING SNOWCAT (EXT) ]
                                        |
      ============ OUTER PERIMETER FENCE + SEARCHLIGHT #2 ============
                   [ Gatehouse Overpass (Floor 1) + Guard Pairs ]
                   [ + Side Control Booth (unlocks outer gate)  ]
                                        |
    +---------------------+             |             +---------------------+
    | ARMORY /            |    <-- Upper Yard -->     | WEAPONS LAB /       |
    | EVIDENCE LOCK       |   Snowdrifts, Snowcat     | TEST ANNEX          |
    | [E] First-Aid Kit   |   Fuel Tanks, Dumpsters,  | [E] Recon Drone     |
    | [E] Signature 9MM   |   Pine Clusters, Crates   | [E] Suppressed      |
    | ★ CHECKPOINT 1      |   (Heavy Final Squad,     |     Sniper (3 rds)  |
    | (Retired Asset Tags)|    2F Watchtower/Walkway) | [E] EMP + Smoke     |
    +---------------------+                           +---------------------+
               |                        |                        |
    === [Cut Fence Gap] === [Main Gate: 2-3 Guards] === [Small Propane Tank] ===
       (Wire Cutters;       (~90% overlapping cones     [FIRING RANGE (masked]
        non-Evidence)        + un-shootable camera)     [acoustic zone; 2.5s ]
               |                        |               [fuse w/ Lighter]    |
    +---------------------+             |             +---------------------+
    | CAMP OFFICE /       |    ( Central Snow Yard )  | PERSONNEL /         |
    | WAR ROOM            |   White LED Searchlight   | BARRACKS ADMIN      |
    | [OBJ B] DOCKYARD 04 |   #1, Parked Snowplow,    | [OBJ A] ERASED +    |
    | Redlined Corkboard  |   Barrels, Fuel Tank,     | Next Ghost Folder   |
    | [Sec. Terminal #1]  |   Heavy Cover, .45 Trails | Potential Asset Wall|
    | [Backdoor / Side]   |   Armed .45 Merc Patrols  | Armed .45 Mercs     |
    +---------------------+                           +---------------------+
                                  |            |
                     +------------------+------------------+
                     | COLD BLOCK       | MESS HALL /      |
                     | (Sub-Zero Hold)  | KITCHEN          |
                     | Cells 1-3: Dead  | [E] Wire Cutters |
                     | Cell 4: Dying    | [E] Lighter      |
                     | [SPAWN: 1 HP]    | Warm Desk Spill  |
                     | Body-Bag Slab    | Dumpster / Exit  |
                     | (3 Unarmed       |                  |
                     |  Orderlies)      |                  |
                     +------------------+------------------+
```

### Pacing & Sightline Rules
- **Heavy prop density target:** Match *Smuggler's Haven*'s richness (**180+ props**) so no snowy yard reads flat under the fixed angled orthographic camera: snowplows, snowbanks/drifts, pine clusters, rusted oil drums, fuel tanks, jersey barriers, crates, pallets, dumpsters, barbed-wire fence posts, wall-mounted `TEMP: -4°C` LED readouts, body bags, metal cell slabs, redlined corkboards, recruitment clipboards, ammo racks, weapon test benches, shooting-range targets/sandbags/netting.
- **Zone 1 fairness (`1 HP`):** Every cell doorway doubles as a tight alcove/hiding retreat. The 3 unarmed detention orderlies sweep on readable staggered waits (`patrolWaitSec` 2.0–3.0s) and **do not drop firearms** (`dropsWeapon: false` on their spawn defs!).
- **Zone 1 → Zone 2 transition:** Mess Hall sits directly adjacent to the Cold Block corridor on the natural exit path toward the yard, with warm light spilling out to telegraph `[E] Wire Cutters` and `[E] Lighter` clearly—zero forced backtracking.
- **Inner Fence (3 ways across, all `NO_TRACE`-capable):**
  1. **West — Wire Cutters:** `[E] Cut Fence` silently opens a permanent gap in the barbed wire. Non-`Evidence`.
  2. **Center — Main Gate:** Open physical route guarded by 2–3 armed mercs whose patrol loops keep them in each other's sight cones ~90% of the time + an active surveillance camera (`floor: 0`) that cannot be shot while unarmed (and the player spawns with `0 EMP / 0 Smoke`). Passable via disciplined timing, improvised `[Q]` Lures, or disabling the camera from Camp Office `Sec. Terminal #1` first.
  3. **East — Firing Range Propane Breach:** Small red propane tank pressed against a weak fence panel directly inside the **Firing Range acoustic mask zone** (radius ~`11m`, continuous muffled gunfire loop + flashing muzzle light behind ballistic netting). Interact **`[E] Ignite Tank`** (requires Kitchen **Lighter**, starts 2.5s fuse) **or** shoot it from inside the range noise bubble. Creates a small scorched fence gap with localized snow burst + camera shake. Sound is completely masked by the range; breach gap is **non-Evidence** (consistent with Wire Cutters so any player reaching Zone 3 cleanly can still earn `NO_TRACE`).
- **Zone 3 ("Become the Predator Again"):** Must feel substantial—not a 10-second hallway! Houses the **Armory**, **Weapons Lab**, **Upper Snowy Yard** with heavy cover & 4–5 well-equipped guards (incl. Radio Officer + patrolling pairs), **Searchlight #2** sweeping from the **Gatehouse Overpass** (`Floor 1` ramp-accessible catwalk + Floor 0 walk-under pass with local fade), and the locked outer perimeter gate (openable via the Gatehouse booth terminal/key OR sneaking under/around via a north-corner wire-cut fence panel if you still have the Wire Cutters).

---

## 6. New Systems & Technical Design

All additions extend existing repository seams cleanly rather than rewriting core systems:

### 6.1 Compound Schema Extensions (`src/types/compound.ts`)
Add optional fields (backwards-compatible with `dockyard.json` and `smugglers-haven.json`):
- `theme?: 'noirRain' | 'alpineSnow'` — swaps particle system (rain → blowing snow), puddle/snow materials, ground footprints, cold breath puffs, LED white light palette, and BGM ambience layer.
- `startingHp?: number` — defaults to max HP (`3`); Saltgate sets `1` (plus `startsHunched?: boolean` visual flag cleared by first-aid kit).
- `objectives?: ObjectiveDef[]` — array support alongside legacy singular `objective: ObjectiveDef | null` so `src/game/objectives.ts` requires **all** listed objectives before extraction unlocks.
- `guard.dropsWeapon?: boolean` — defaults to `true` for armed guards; set `false` for Zone 1's 3 unarmed detention orderlies (and `unarmed?: boolean` so they punch/grab/tackle up close rather than firing a pistol!).
- `tools?: ToolPickupDef[]` — `{ id, kind: 'wireCutters' | 'lighter' | 'firstAid' | 'signature9mm' | 'reconDrone' | 'sniper', label, x, z, floor, buildingId? }`.
- `breaches?: FenceBreachDef[]` — `{ id, kind: 'wireCut' | 'propane', wallId, x, z, floor, requiresTool: 'wireCutters' | 'lighter', fuseSec?, noiseMaskZoneId?, openWidth? }`.
- `acousticMaskZones?: AcousticMaskZoneDef[]` — `{ id, kind: 'firingRange', x, z, radius, floor }`. New general acoustic masking check in `src/game/guards.ts` (note: existing `isMaskedByGenerator` at `src/game/guards.ts:993` only masks standing footsteps and halves sprint hearing radius—extend or add a sibling helper so Firing Range zones mask **gunshots, footsteps, AND the small propane blast** within `radius`).
- `searchlights?: SearchlightDef[]` — `{ id, x, y, z, floor, yaw, sweepDeg, sweepSpeedDeg, range, fovDeg, terminalId?, breakerId?, buildingId? }`. Active stealth hazards: standing inside the ground projection cone ramps detection (`Suspicious` → dispatches nearest guard / triggers `Alert` if the player lingers), blocked by tall cover/walls/overpasses, and shut off cleanly via linked `terminalId` (Camp Office `Sec. Terminal #1` for `#1`, Gatehouse booth terminal for `#2`) or `breakerId`.
- `loadout` in `saltgate-annex.json`: `startsUnarmed: true`, `empDarts: 0`, `smokeCanisters: 0` (Weapons Lab crate grants first-time `EMP` / `Smoke` gadgets; `[Q]` Lures remain available from spawn as improvised pebbles/bolts).
- `mercyNpc?: { id, label, x, z, floor, lines: OverheardLineDef[] }`.
- `checkpoint?: { triggerToolId: string; x: number; z: number; floor: FloorLevel; yaw: number }`.
- `extractionSummaryOverride?: { statusLabel: string }` (Saltgate: `'UNLISTED'`).
- New `LightDef['kind']` value: `'ledWhite' | 'searchlightWhite'` (cool crisp white `#e8f2ff` / `#d6e9ff` + higher contrast volumetric sweep cone).
- New `PropKind` values (lightweight low-poly builders in `src/scene/propBuilders.ts`): `'bodyBag'`, `'cellSlab'`, `'snowDrift'`, `'pineTree'`, `'snowplow'`, `'snowcat'`, `'propaneTank'`, `'corkboard'`, `'rangeTarget'`, `'sandbagWall'`, `'barbedWireFence'`, `'weaponRack'`, `'medKit'`, `'tempDisplay'`.
- New `MaterialKey` values: `'snowPacked'`, `'snowDrift'`, `'frostedConcrete'`.

### 6.2 Unarmed Orderlies (`src/game/guards.ts`)
- Guards with `unarmed: true` use the exact same vision cones, patrol/investigate/alert states, and A* pathfinding, but at melee reach (`1.25m`) deliver a close-quarters hit instead of firing a gun (still lethal at `1 HP`, keeping Zone 1 tense!).
- `dropsWeapon: false` prevents `loadout.spawnGuardDrop(...)` from spawning a `.45` pickup when neutralized.

### 6.3 Tool Pickups, Inner Fence Breaches & Firing Range Masking
- **Inventory flags (`src/game/loadout.ts`):** Track `hasWireCutters`, `hasLighter`, `hasReconDrone`, `hasSniper`, `sniperAmmo` (max/start `3`).
- **`[E]` interact priority (`src/game/objectives.ts`):** Keep existing safe ordering (`hideBody` → `dropBody` → `takedown` → `mercy` → `pickupTool` → `breachFence` → `pickupObjective` → `disableTerminal` → `pickupKey` → `pickupSuppressor` → `pickupAmmo` → `sabotageBreaker` → `dragBody` → `readLore` → `lockedDoorInfo`).
- **Propane breach:** On `[E] Ignite Tank` (with lighter) or bullet impact inside the propane hitbox:
  - Starts `2.5s` sizzling/sparking fuse indicator (tiny glowing ring + fuse sound).
  - Detonates with local scorched snow puff, brief camera trauma shake, `explosion_small` SFX (trimmed/filtered from `182429__qubodup__explosion.flac` via `scripts/process_sfx.py`).
  - Sets `wall.active = false` on the linked `breach.wallId` collider and swaps visual fence mesh to a torn/open gap, invalidating/rebuilding navGrid obstacle walkability on that cell so both player and AI can cross cleanly.
  - Emits noise radius checked against `acousticMaskZones` — inside the active Firing Range radius, noise is masked (zero global alert).
- **Wire-cut breach:** On `[E] Cut Fence` (with `hasWireCutters`), plays crisp metallic snip SFX, toggles collider inactive, swaps fence mesh to snipped curl gap, rebuilds navGrid cells, non-`Evidence`.
- **Gatehouse Outer Gate:** Unlocks via Gatehouse booth terminal/key **or** optional north-corner `wireCut` breach panel (reuses the same `breaches` array!).

### 6.4 Checkpoints (`src/game/engine.ts` + UI)
- Single clean in-memory snapshot captured **once** when `checkpoint.triggerToolId` (`signature9mm`) is picked up:
  - Player spawn override (`x, z, floor, yaw`), `hp` (or full HP if First-Aid already collected; plus tracks collected pickups so player isn't trapped missing a heal), `loadout` snapshot (tools, weapons, ammo, gadgets), `objectives` secured set, `breaches` opened set, `guards` neutralized set, `bodies` positions/hidden states, `cameras` disabled/destroyed states, `breakers`/`terminals` states, `runStats` elapsed/alerts/evidence counters.
- **Downed screen flow when checkpoint is active:**
  - Single tap `R` (or click): **Respawn at Checkpoint 1** (restores full Armory snapshot cleanly, preserving run fairness).
  - `Hold R (0.6s)` or Pause menu `Restart Mission`: **Full Mission Restart** back to Cold Block at `1 HP`.
- Checkpoint resets cleanly when switching compounds or doing a full restart.

### 6.5 Recon Drone (`src/game/drone.ts`, `src/scene/droneMesh.ts`)
- Unlocked via `[E]` pickup in the Weapons Lab.
- **Controls:** Press **`5`** (or **`Tab`**? — let's use **`5`** to match `1` 9MM / `4` .45 / `2` EMP / `3` Smoke without hijacking browser `Tab` focus!). Toggle back with `5`, `Esc`, or `Space`.
- **Behavior:**
  - Player crouches stationary on the ground (vulnerable to physical sightlines if spotted in the open — classic stealth tradeoff!).
  - Smooth low-altitude orthographic camera pan follows the tiny silent quad-rotor (`maxRange` ~`36m` from player so you can scout all of Zone 3 + Gatehouse + Snowcat without leaving the map bounds; soft static tint past range).
  - Flies over low cover & walls cleanly, reveals guard vision cones, keyholders, cameras, and ammo/gadgets through rooftops (reuses local cutaway peek at drone position!).
  - Silent by default; zero combat attack (pure scouting power!).

### 6.6 Suppressed Sniper (`src/game/loadout.ts`, `src/scene/cameraRig.ts`)
- Unlocked via `[E]` pickup in the Weapons Lab.
- **Tool slot:** Select via **`6`** (or cycling primary firearms via `1`? Keep `1` cleanly toggling `9MM ↔ .45`, and bind **`5` = Recon Drone**, **`6` = Suppressed Sniper** — zero muscle-memory breakage on existing keys!).
- **Balance & Orthographic Feel:**
  - **3 rounds total**, non-replenishable from regular ammo boxes (pure precision reserve).
  - **Same-floor targeting only** (matches `computeAimLaser` in `src/game/combat.ts` cleanly without requiring 3D slab/roof occlusion rewrites for one weapon).
  - **1-shot lethal** on any guard at any state (including future armor), suppressed noise radius (`4.2m`, same as `9MM`), blocked by solid walls/roofs/overpasses so the map's verticality naturally limits firing lanes without arbitrary caps.
  - Holding **Right-Click** (or simply aiming with the Sniper equipped) applies a subtle **camera look-ahead offset** (~`+5.5m` along aim vector) + extended crisp laser line so you can line up satisfying long diagonal shots across the snowy Upper Yard.
  - Uses the heavy `100ms` `Sin City` kill impact frame + crisp suppressed rifle crack.

### 6.7 Global Update: `.45` Body-Drag Blood Trails (`src/game/bodies.ts`, `src/scene/combatVfx.ts`)
- Add `killedBy?: 'takedown' | '9mm' | '45'` to `BodyRuntime` in `src/game/bodies.ts`.
- When `updateDrag` moves a body with `killedBy === '45'` by ≥ `0.28m`, spawn a small directional crimson smear/streak decal on the ground at the body's previous point (visual-only, capped ring buffer e.g. `180` decals so long drags stay 60 FPS).
- Renders on **all** compounds (`Dockyard`, `Smuggler's Haven`, `Saltgate Annex`), popping dramatically against white snow in M3. Never counts as `Evidence`.
- Rain compounds gently fade decals over time; in `alpineSnow`, trails persist crisply through the run (snow doesn't wash them out).

### 6.8 Alpine Snow Visuals & Audio (`src/scene/atmosphere.ts`, `src/scene/buildCompound.ts`, `src/game/audio.ts`)
- **Theme swap (`theme: 'alpineSnow'`):**
  - Replace slanted rain streaks with drifting wind-angled **snow particles**.
  - Crisp **white breath puffs** spawning every ~`2.2s` near Ghost's & guards' mouths (stronger outdoors & inside sub-zero Cold Block).
  - **3-tier guard-detectable snow footprints** stamped behind Ghost on outdoor `snowPacked`/`snowDrift` ground zones:
    - **Crouching (`C`):** Leaves **no** footprints.
    - **Walking:** Footprints fade away after a short window (default ~`14s`); **while visible**, patrolling guards whose vision cones pass over them become `Suspicious` and investigate the track's direction/end.
    - **Sprinting (`Shift`):** Footprints are **permanent** for the run and **detectable** by guards on sight.
    - Visual-only guard prints don't trigger self-investigation (only player prints attract guards). Snow footprints do **not** break `NO_TRACE` by themselves unless a guard enters `Alert` / spots the player directly.
  - **Bright white LED lights** (`#e8f2ff` / `#d6e9ff`) and **active sweeping white searchlight cones** (`Searchlight #1` central yard, `Searchlight #2` Gatehouse overpass) replacing amber sodium pools; both detect the player inside their beam and can be disabled via Security Terminal / breaker.
- **Audio:**
  - Layer `bgm/horror_ambience.mp3` **continuously** under `mission_stealth.mp3` for the entire M3 mission (muted during Extraction/Pause as usual).
  - Use existing `public/audio/footstep_snow_1..3.mp3` whenever player/guards step on `snowPacked` / `snowDrift` zones.
  - Process new compact SFX via `scripts/process_sfx.py`:
    - `explosion_small.mp3` (from `/Users/rath/Downloads/sfx/182429__qubodup__explosion.flac`, trimmed tight & punchy for the small propane breach).
    - `firing_range_loop.mp3` (subtle distant muffled gunfire loop for the Firing Range acoustic mask zone — spatialized by distance!).
    - `wire_snip.mp3`, `lighter_flick.mp3`, `fuse_sizzle.mp3`, `heal_kit.mp3`, `drone_hum.mp3`, `sniper_suppressed.mp3` (lightweight Web Audio procedural fallbacks if raw downloads aren't staged yet, so nothing blocks shipping!).

---

## 7. Verification & Testing Plan

- **Unit tests (Vitest):**
  - `objectives`: multi-objective completion gating extraction, tool pickup ordering, Mercy interaction leaving zero `Evidence`/alerts/kill-count.
  - `loadout`: unarmed start, `dropsWeapon: false` orderlies, Wire Cutters / Lighter flags, Signature `9MM` recovery, `sniper` 3-round cap, `drone` range/toggle.
  - `breaches` & `acousticMaskZones`: Wire Cutters & Firing Range propane tank disabling wall collider + rebuilding navGrid; blast & shots masked inside Firing Range radius.
  - `bodies`: `killedBy: '45'` emits blood drag trail segments; `9mm` / `takedown` do not; trails never appear in `getVisibleEvidence()`.
  - `searchlights`: sweeping cone projection & LOS occlusion, detection ramp on linger, terminal/breaker shutdown turning off hazard + cone cleanly.
  - `snowFootprints`: crouch emits none; walk emits fading prints detectable only while active; sprint emits permanent detectable prints; guards never trigger on their own prints; footprints alone never break `NO_TRACE` unless a guard escalates to `Alert`.
  - `checkpoint`: capturing/restoring Checkpoint 1 state cleanly on respawn vs. full mission restart.
  - `saltgate-annex.json` structural validator: all building footprints, colliders, spawn positions, guard waypoints, navGrid reachability through all 3 Inner Fence routes, both Primary Objectives reachable, Extraction reachable.
- **Visual / Playtest Verification:**
  - Verify `1 HP` Cold Block intro + body bag + Cells 1–4 + `[E] Mercy` quiet hush.
  - Verify white LEDs, sweeping searchlights, blowing snow, breath puffs, snow footprints, `.45` crimson drag trail contrast on snow.
  - Verify all 3 Inner Fence breaches allow reaching Zone 3 cleanly with `NO_TRACE`.
  - Verify Armory `9MM` + First-Aid recovery triggers Checkpoint 1 & straightens Ghost's posture.
  - Verify Recon Drone scouting + 3-round Suppressed Sniper look-ahead + Snowcat extraction (`STATUS: UNLISTED`).
  - Confirm `Dockyard` and `Smuggler's Haven` still pass all existing tests (`173+`) with zero regressions.

---

## 8. Left to the Builder (Sensible Defaults)

- Exact meter coordinates of buildings, cover props, lamps, and guard patrol loops inside `src/compounds/saltgate-annex.json` (so long as they obey the ASCII spatial blueprint, reachability checks, and ~180+ prop density).
- Exact tuning numbers for breath-puff cadence, snowdrift heights, drone flight speed, sniper look-ahead smoothing, walking-footprint fade duration (default ~`14s`), searchlight suspicion ramp rate, and Firing Range gunfire loop volume attenuation.
- HUD icon SVGs for `Suppressed Sniper`, `Recon Drone`, `Wire Cutters`, and `Lighter` matching the existing GTA-style weapon card aesthetic in `src/ui/hud.ts`.
- Minor call confirmed: Mission 3 ships `playable: true` in `src/game/campaign.ts` (matching M1/M2, no forced M2 replay lock).
