# Beta 6 Compound — Kit-of-Parts Blueprint

- **Status:** Approved (locked as Beta 5 reference)
- **Date:** 2026-12-27
- **Purpose:** Deconstruct Compound #2 (Beta 6) into its individual buildings, structural pieces, props, lights, procedural textures, and schema hooks **so Beta 5's visual overhaul builds the right assets once**.
- **Companion Spatial Layout Spec:** [2026-12-27-beta-6-spatial-layout-blueprint.md](2026-12-27-beta-6-spatial-layout-blueprint.md) *(A1 Two-District Split, building jobs, 3 crossing routes, skyline height profile)*
- **Scope:** Asset inventory & architectural skeleton only — **no spatial layout or floorplan** (see companion doc above for layout).

---

## 1. Intent & Why

The first compound (`src/compounds/dockyard.json`, `50 × 42 m`, 1 enterable building) is an open container yard that can be cleared quickly once memorized. Compound #2 needs to feel **much larger, denser, and vertical** — a space that forces the player to pause, scout, and choose between genuinely different routes instead of sprinting through in under a minute.

Because **Beta 5** is a major visual overhaul (procedural textures, ink outlines, rim lighting, rain/puddles, prop silhouette upgrades), locking this kit-of-parts upfront prevents building generic or Dockyard-only textures that would have to be redone when Beta 6 introduces new building types.

### Creative Direction: Abandoned Harbor Slum Turned Smuggler Haven

An old, abandoned dockside street-town overtaken by smugglers and retrofitted into an industrial haven. Every visual choice flows from the clash between two distinct layers:

1. **Old Town Layer (Decayed, Warm, Lived-In):** weathered brick, peeling plaster, aged chapel stone, warped timber, rusted tin, cracked concrete/cobblestone, faded shop shutters.
2. **Smuggler Takeover Layer (Sharp, Industrial, Threatening):** bolted-on corrugated steel patches, shipping containers wedged into alleys/rooftops, chain-link cages, exterior steel scaffolding, sodium floodlights, crimson security hubs, cameras, and locked steel doors dropped into decaying frames.

This contrast does readability work automatically: *old* reads as world texture and cover; *bolted-on steel, sodium, and crimson* read as enemy control, routes, and hazards.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Define every **building archetype**, **structural connector kit**, **prop type**, **light type**, and **procedural texture** needed to assemble Compound #2 later.
- Split items into **Tier 1 (Core — build in Beta 5)** and **Tier 2 (Dressing — add during/after Beta 6 blockout)** so Beta 5 stays crisp and finishable.
- Flag the minimal **data-schema and renderer hooks** Beta 5 should generalize so multi-building maps aren't blocked by Dockyard-specific hardcoding.
- Keep the design faithful to the noir ink-shaded low-poly 3D direction (`docs/adr/0003-noir-ink-lowpoly-art-direction.md`) and `docs/inspo/`.

### Non-Goals
- **No floorplan, coordinates, or room-to-room layout** (that is Beta 6 blockout work).
- **No guard counts, patrol waypoints, keyholder logic, or camera placements** (Beta 6 gameplay authoring).
- **No implementation of candle-darkness visibility or Focus attenuation mechanics in Beta 5** (Beta 5 only builds the chapel's visual/light kit; Beta 6 implements the gameplay rules).

### Anti-Goals
- **No unreadable alleys:** Tight claustrophobia must never hide player/guard silhouettes under tall roofs in the fixed angled orthographic camera.
- **No generic bloat:** Do not invent bespoke one-off textures for every single prop; reuse shared *Old Town* and *Takeover* materials with tinting/weathering.
- **No breaching the Jan 12, 2027 quota guardrail:** Tier 1 must stay lean enough to execute cleanly.

---

## 3. Constraints (Current Codebase Reality)

From `src/types/compound.ts`, `src/game/cutaway.ts`, `src/scene/buildCompound.ts`, and `src/game/engine.ts`:

- **2-Floor Engine Model:** `FloorLevel = 0 | 1` (`y = 0` ground, `y = 3.5` upper floor). Bridges, catwalks, and upper balconies fit naturally at `Floor 1` without introducing a third floor.
- **Per-Building Cutaway Already Works:** `getCutawayTargets()` in `src/game/cutaway.ts` already loops over `compound.buildings[]` by `buildingId` and supports doorway/ramp peek.
- **Per-Floor Guard AI:** Guards currently patrol per floor (`ROADMAP.md` lists cross-floor AI ramp traversal in the post-Jan 12 backlog). Ground alleys (`Floor 0`) and upper bridges/balconies (`Floor 1`) therefore act naturally as two readable, interconnected stealth layers.
- **Current Hardcoding in `buildCompound.ts`:**
  - Single global `asphaltMap` / `asphaltRoughness` across the entire ground plane.
  - `corrugatedBump` applied to almost every non-railing wall and roof slab.
  - Warehouse 04's amber bay stripe and roll-up shutter header hardcoded at `(8.5, 4.0)`.
  - Currently only **10 prop kinds** (`container`, `car`, `van`, `dumpster`, `locker`, `crate`, `desk`, `fencePost`, `lightPole`, `roofUnit`), **3 light kinds** (`sodium`, `crimson`, `interior`), and **4 procedural textures** (`asphaltMap`, `asphaltRoughness`, `corrugatedBump`, `fenceAlpha`, plus `contactShadow`).

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Outcome |
|---|---|---|---|
| **1. Lean Modular Kit** | ~4 building archetypes reusing mostly Dockyard geometry + 4–5 new textures. | Fastest to finish in Beta 5, minimal bloat, but risks feeling repetitive across a much larger multi-building map. | Rejected |
| **2. Full District Kit** | 6–7 bespoke building archetypes, 10+ textures, and all street/slum dressing built upfront in Beta 5. | Richest first impression, but high risk of Beta 5 dragging out before the Beta 6 layout is even playtested. | Rejected |
| **3. Two-Tier Core + Dressing Kit** | **Tier 1 (Beta 5):** 7 distinct building archetypes + 2 structural kits + core *Old Town vs. Takeover* textures + gameplay props. **Tier 2 (Beta 6+):** pure flavor street/rooftop dressing added after blockout. | Keeps Beta 5 focused and finishable while ensuring every structural silhouette, texture, and gameplay prop exists before Beta 6 begins. | **Selected** |

---

## 5. Building Archetypes (7 Core Structures)

All 7 are **enterable** via per-building auto-cutaway (`buildingId`). Floor heights stay within `Floor 0` / `Floor 1` (`3.5 m` per floor). Mix of `1F` and `2F` preserves sightlines in the fixed angled orthographic camera.

| # | Archetype | Floors | Role / Fantasy | Shell & Silhouette | Key Interior Pieces | Dominant Materials | Lighting Signature |
|---|---|---|---|---|---|---|---|
| 1 | **Shuttered Gatehouse / Bodega** | `1F` | Low-risk entry threshold, early scouting, smuggler watch-post tucked in an old corner shop. | Half-rolled rusted steel shutter, small cracked-glass corner window, roof lip with bolted-on floodlight/camera bracket. | Counter/desk, back-room storage locker (**Hiding Spot**), crate stack cover, doorway alcove. | Weathered brick, peeling plaster, painted rolling shutter, cracked tile interior. | Dim cool interior tube + 1 exterior warm sodium spillover. |
| 2 | **Main Smuggler Warehouse** | `2F` | Large industrial anchor (likely Primary Objective / heavy cargo flow). | Evolved from Dockyard `Warehouse 04`: rolling bay door header, corrugated siding patched over old concrete columns, skylight/vented flat roof, steel mezzanine parapet. | Interior stairs/ramp, mezzanine catwalk + solid low parapets, steel cargo racks, crates, pallet stacks, office nook, indoor lockers (**Hiding Spots**). | Poured concrete floor, corrugated steel walls, rusted beam metal, hazard stripes, dark concrete roof/tar. | Harsh sodium pools + cool skylight fill + amber bay doorway spill. |
| 3 | **Cramped Tenement Block** | `2F` | Lived-in residential-turned-hideout; narrow room loops and **primary anchor for elevated bridges**. | Weathered brick/plaster facade, tight recessed window bays, small exterior balcony/landing ledge, black-capped cutaway rooms. | Tight partition walls, narrow doorway frames, worn wood floorboards, beds/tables/desks (low cover), hallway locker (**Hiding Spot**), interior stairwell. | Weathered brick, peeling plaster, worn wood planks, linoleum/tile patches. | Dim moody warm-tungsten room pools + cold hallway shadows. |
| 4 | **Abandoned Chapel** *(Signature Blackout Building)* | `1F` *(optional small choir/balcony ledge at `1F`)* | **Candle-lit blackout stealth zone.** Enemies and player are only visible inside candle radii; Tactical Focus is dampened inside *(logic in Beta 6)*. | Aged stone/brick shell, pitched/peaked roof silhouette with rusted corrugated smuggler patch over a collapsed section, arched/tall narrow window silhouettes (boarded up from inside so exterior light stays blocked), heavy double timber door. | **Broken wooden pews** (aligned rows providing low crouch-cover), stone altar/plinth at the far end, stone pillars (vertical sightline blockers), **candle/wax-cluster stands** creating isolated pockets of dim visibility, dark confessional/alcove (**Hiding Spot**). | Damp aged stone/brick, dark soot-stained wood, mossy/cracked flagstone floor, rusted corrugated roof patch. | **Pitch-dark interior base** + tiny flickering warm `candle` clusters (tight falloff, no ambient fill). |
| 5 | **Tin / Plywood Workshop Shed** | `1F` | Low-roof utility shortcut / flanking route; keeps alley sightlines open between taller `2F` buildings. | Sloped corrugated tin roof, patchy mismatched plywood & sheet-metal walls, chain-link vent panels, narrow side door + wide front opening. | Workbench/desk, tool shelves/crates, oil drums, generator box (flavor/cover), corner locker or alcove (**Hiding Spot**). | Rusted corrugated tin, weathered plywood/OSB, oil-stained concrete slab. | Harsh single hanging work-lamp (`sodium` / bare bulb) + dark corners. |
| 6 | **Container Bridge / Checkpoint** | `2-tier` *(stacked `Floor 0` + `Floor 1`)* | Fortified smuggler overpass / chokepoint built from repurposed shipping containers wedged across an alley or gap. | Stacked steel shipping containers with bolted steel framing, sandbag/concrete base piers, welded railing parapets on top deck, optional pass-through archway below. *(Archway walk-through triggers **local overhead fade** only — does not auto-cutaway like a standard building unless entering its enclosed interior/upper deck.)* | Steel floor grating, metal bulkhead walls, ammo/cargo crates (low cover), compact checkpoint desk/booth, bolted-on camera mount. | Painted/rusted corrugated container steel, diamond-plate/steel grating, concrete barrier piers. | Crisp sodium downward pool + red beacon/marker accent. |
| 7 | **Retrofit Security Hub** | `1F` or `2F` *(builder picks in Beta 6)* | Crimson nerve center jammed inside an old building shell — houses `Security Terminal`(s), camera feeds, and locked access control. | Old brick/concrete exterior shell visibly wrapped in steel reinforcement panels, barred window grilles, roof dish/antenna & AC clutter, heavy bolted security door with red/cyan status strip. | **Security Terminal** console bank (multi-monitor glow), server rack stacks (cover/sightline blockers), desk, steel locker (**Hiding Spot**), interior locked door. | Concrete/brick shell + bolted dark gunmetal steel panels, dark anti-static floor tile, crimson trim lighting. | Saturated **crimson** glow + cool cyan/green monitor console accents (matches `03-industrial-neon-warehouse.jpg`). |

---

## 6. Non-Building Structural Kits (2 Kits)

### A. Alley Cover Kit *(Ground-Level Claustrophobia & Creep Cover)*
Supports the vision of **narrow, long alleys with regular jutted walls** so players can creep cover-to-cover toward guards:

- **Wall Pilasters / Jutted Buttresses** — protruding brick/concrete columns (`~0.6–1.2 m` deep) placed at intervals along alley walls to create rhythmic step-by-step cover pockets.
- **Recessed Doorway Alcoves** — shallow dark indents with boarded doors or shuttered frames where the player can tuck out of sightlines.
- **Low Alley Cover Barriers** — concrete Jersey barriers, low brick planter walls, stacked cargo pallets/crates (`height ~1.0–1.2 m` so crouching conceals and blocks crouched shots, matching existing low-cover rules).
- **Lean-To Tin Overhangs** *(optional lightweight awning)* — narrow corrugated lip jutting from walls; must stay thin/faded or excluded over active player sightlines so the camera never loses silhouettes.

### B. Vertical Connectors Kit *(Stealth Bridges & Multi-Floor Routing)*
Connects buildings cleanly at `Floor 1` (`y = 3.5 m`) and provides exterior climbs:

- **Makeshift Plank Bridge** — narrow weathered timber planks nailed across steel I-beams/rebar with patchy rope/pipe railings; signature stealth crossing linking two rooftops/balconies high above street patrols.
- **Corrugated Steel Catwalk** — industrial bolted grating walkway with yellow/black hazard edge trim and chain-link/pipe safety rail (slightly cleaner, more "smuggler retrofit" look than the plank bridge).
- **Exterior Fire-Escape / Steel Scaffolding Stairs** — modular stair/ramp flight clamped to outer walls (`RampDef` compatible) with landing platforms connecting alleys to `Floor 1` balconies/bridges.
- **Cutaway & Walk-Under Rule (Locked Decision):** Bridges, catwalks, and exterior stairs sit on their own **non-cutaway (`always`) layer** — entering Building A must **never** fade out the bridge connecting Building A to Building B. When the player walks **directly underneath** a bridge, catwalk, or the Container Bridge archway on `Floor 0`, only that overhead span **fades locally / becomes translucent** so silhouettes never vanish in tight alleys.

---

## 7. Backdrop & Breathing-Room Zones (Non-Building)

Not enterable buildings, but essential to pacing and setting identity:

- **Harbor Pier / Crane Edge** — concrete quay edge with wooden/steel bollards, coiled mooring line silhouettes, dark rippling water plane below, and distant industrial gantry/crane leg silhouettes anchoring the map as a real port.
- **Open Courtyard / Plaza Pocket** — one slightly wider, breathable open patch between tight alleys (e.g., wet cobblestone/asphalt with a sodium lamp pool, parked sedan, and flanking dumpsters) giving players a tense pause/scout node between dense interiors.
- **Perimeter Enclosure** — mix of existing chain-link fencing on concrete base **plus** brick/concrete retaining wall segments with barbed/rail tops so the perimeter feels embedded in a city port block rather than floating in a void.

---

## 8. Procedural Texture & Material Library

Beta 5 should turn textures into a **named material registry** selectable per wall, slab, prop, and ground zone (rather than applying `corrugatedBump` everywhere and one `asphaltMap` across the whole map).

### Existing Dockyard Textures (Upgrade & Reuse)
| Material Key | Surface | Role |
|---|---|---|
| `asphaltWet` *(upgraded `asphaltMap` + `asphaltRoughness`)* | Exterior yards & main lanes | Cracked asphalt, damp puddles/ripples (Beta 5), subtle concrete expansion seams. |
| `corrugatedSteel` *(upgraded `corrugatedBump`)* | Containers, warehouse siding, tin roofs | Ribbed industrial metal with subtle rust streaks & grime. |
| `chainLink` *(upgraded `fenceAlpha`)* | Perimeter fences, cages, bridge guards | Wire mesh alpha with top/bottom rails. |
| `contactShadow` | Grounded props/vehicles | Soft radial shadow decal. |

### New Procedural Textures — Tier 1 (Build in Beta 5)
**Old Town Layer:**
1. `weatheredBrick` — staggered dark soot/red-brown brick courses with mortar recesses & damp base staining (tenements, gatehouse, alley pilasters, chapel trim).
2. `peelingPlaster` — cracked painted stucco/plaster revealing faint brick/concrete underneath (tenement rooms, interior walls).
3. `agedStone` — irregular damp dark masonry blocks with grime/moss tint (Abandoned Chapel walls, flagstone base, retaining walls).
4. `wornWoodPlank` — horizontal/vertical weathered timber boards with seam gaps & knot variation (makeshift plank bridges, tenement floors, chapel pews, boarded windows).
5. `cobbleAlley` — tight cracked damp flagstones/cobblestone distinct from main yard asphalt (narrow alleys, courtyard pocket, chapel exterior).

**Smuggler Takeover Layer:**
6. `pouredConcrete` — raw stained structural concrete slabs/columns with subtle formwork seams (warehouse interior floor, piers, Jersey barriers, bollards).
7. `metalGrating` — perforated industrial floor/catwalk steel with directional sheen (catwalks, container bridge deck, fire-escape landings).
8. `rollingShutter` — horizontal ribbed painted steel slats with lower-edge grime/rust (bodega/gatehouse & warehouse bay doors).
9. `hazardTrim` — chipped black/sodium-amber diagonal warning stripes (warehouse bays, catwalk edges, stairs, container docks).
10. `tileInterior` — worn muted checkerboard/square utility tile (bodega interior, Security Hub anti-static floor).

*(Note: Tier 1 also covers subtle surface variants via **base color tint + roughness/bump reuse**, e.g. rusty orange-brown vs. dark teal-slate corrugated steel, soot-darkened vs. cool-slate concrete, dry vs. damp chapel stone — avoiding duplicate canvas textures.)*

### Optional Textures — Tier 2 (After Beta 6 Blockout)
- `plywoodPatch` — mismatched nailed OSB/plywood sheets for shanty repairs.
- `tarpFabric` — weathered blue/olive woven tarp for awnings and roof patches.
- `graffitiDecal` / `paintedSign` — stencil numbers, arrows, and faded faded shopfront signage decals.
- `corrugatedRust` — dedicated heavily corroded patch variant if color-tinting `corrugatedSteel` isn't gritty enough.

---

## 9. Prop Catalog

### Reused & Upgraded from Dockyard (10 existing kinds — Beta 5 silhouette polish)
`container`, `car`, `van`, `dumpster` *(Hiding Spot)*, `locker` *(Hiding Spot)*, `crate`, `desk` *(with monitor glow)*, `fencePost`, `lightPole`, `roofUnit`.

### New Tier 1 Props (Gameplay & Core Identity — Build in Beta 5)
| Prop Kind | Category | Gameplay / Visual Role |
|---|---|---|
| `pew` | Cover | Low broken wooden chapel bench (`~1.0 m` crouch-cover + blocks crouched shots). |
| `altar` | Cover / Landmark | Stone chapel centerpiece / focal point for objective or tension beat. |
| `pillar` | Cover / Sightline | Thick stone/concrete column breaking long interior sightlines (chapel, warehouse, alleys). |
| `candleCluster` | Light / Mechanic | Melted wax candle group on floor/stand; anchor for `candle` tiny-radius flickering light. |
| `confessional` / `woodenWardrobe` | Hiding Spot | Old Town interior **Hiding Spot** (chapel/tenement alternative to industrial steel lockers). |
| `jerseyBarrier` | Cover | Low concrete alley/checkpoint barrier (`~1.0–1.1 m` crouch-cover). |
| `serverRack` | Cover / Landmark | Tall dark electronics cabinet with LED strip accents (Security Hub sightline blocker). |
| `bayShutter` | Structural Prop | Reusable half-open or closed rolling shutter header (replaces hardcoded Warehouse 04 mesh). |
| `boardedWindow` | Structural Prop | Nailed planks sealing windows (crucial for explaining why the Abandoned Chapel is pitch dark inside). |
| `pillarRail` / `bridgeRail` | Structural Prop | Pipe/rope/steel railing (`blocksSight: false`) for catwalks, balconies, and makeshift bridges. |
| `oilDrum` / `palletStack` | Cover / Clutter | Gritty low industrial cluster for workshop sheds and alley corners. |
| `bollard` | Backdrop / Cover | Harbor quay steel mooring post along the pier edge. |

### New Tier 2 Props (Optional Flavor Dressing — Beta 6+ Blockout)
- `awning` (faded fabric shopfront overhang; keep transparent/high-offset so camera sightlines stay clean)
- `hangingCable` / `laundryLine` (overhead tension lines linking upper roofs/tenements across alleys)
- `waterTank` / `antennaDish` (rooftop silhouette toppers for noir skylines)
- `marketCart` / `trashBagCluster` / `trafficCone` (abandoned slum street clutter)
- `abandonedBike` / `scooter` (alley storytelling prop)
- `neonSign` / `paintedNumber` (restrained glowing kanji/numeric/arrow shop markers matching `03`/`05` inspo)
- `sandbagStack` (optional smuggler checkpoint cover)
- `craneLeg` / `mooringBollard` (large background harbor silhouettes outside playable bounds)

---

## 10. Lighting & Atmosphere Catalog

| Light Kind | Status | Color / Mood | Radius & Behavior |
|---|---|---|---|
| `sodium` | Existing (upgrade in Beta 5) | Warm sodium-amber (`#ffaa48` / `#ffb86c`) | Overhead `SpotLight` flood pool, crisp shadows, volumetric halo cone in Beta 5. |
| `crimson` | Existing | Saturated crimson (`#ff2e38`) | Localized point light anchoring Security Hub & threat doors. |
| `interior` | Existing | Dim cool-teal or muted warm tungsten | Soft interior fill for Gatehouse, Tenement, Warehouse. |
| **`candle`** | **New (Tier 1)** | Warm amber-gold (`#ff9e42`) | **Very tight radius (`~2.2–3.5 m`)**, steep falloff, subtle organic flicker; **no ambient bounce** so chapel stays genuinely dark between candle islands. |
| `beacon` *(optional Tier 2)* | Optional | Cool cyan or pulsing red | Subtle rooftop antenna / harbor pier / camera-hub marker light. |
| **`windowShaft`** *(Beta 5 ambient option)* | **New (Tier 1/2)** | Warm sodium or cool moonlight tint | Directional light shafts projected through **unboarded** arched/recessed windows onto interior floors from streetlamps outside (matches `02-cutaway-interior-lighting.png`). Boarded Chapel windows block shafts so blackout rules hold. |

---

## 11. Beta 5 Schema & Renderer Hooks (Keeping Later Work Clean)

Small generalizations Beta 5 should make in `src/types/compound.ts`, `src/game/collision.ts`, and `src/scene/buildCompound.ts` so Beta 6 drops right in:

1. **Per-Surface Material Keys & `groundZones`:** Add optional `material?: MaterialKey` on `WallDef`, `SlabDef`, and a `groundZones?: GroundZoneDef[]` array (so alleys can use `cobbleAlley`, yards use `asphaltWet`, pier uses `pouredConcrete`, chapel uses `agedStone`, etc.) — stopping `corrugatedBump` from applying blindly to every wall/roof.
   - *Author call:* When a building has a `groundZone` inside its footprint, it **replaces** the auto-generated `0x202a32` `interiorFloor` plane (no Z-fighting); buildings without one keep the default fallback floor. Omitting `material` falls back to `corrugatedSteel` for Dockyard backwards compatibility. `material: 'chainLink'` supersedes `w.id.startsWith('fence-')` as the source of truth (keep `fence-` fallback only until Dockyard is migrated).
2. **Remove Hardcoded Warehouse 04 Geometry:** Move the amber bay stripe and roll-up shutter header out of `buildCompound.ts` into data-driven compound props/decals (`bayShutter`, `hazardTrim` decal) so Compound #1 and Compound #2 both render purely from JSON.
   - *Author call:* Dockyard keeps its industrial Warehouse 04 look during this migration (upgraded with Beta 5's industrial polish, **not** restyled into Old Town slum assets).
3. **Non-Cutaway Upper Layer + Local Walk-Under Fade *(Locked Decision)*:** Relax `SlabDef.buildingId` (optional) and add `cutawayLayer: 'always'` so makeshift bridges, steel catwalks, and exterior fire-escape stairs **never vanish** when adjacent buildings peel open. Add a lightweight **local walk-under occlusion fade** (player on `Floor 0` directly beneath an overhead bridge, catwalk, or the Container Bridge archway) so silhouettes remain crisp underneath without cutting away unrelated rooms.
4. **Blackout / Dark Interior Mask *(Locked Decision)*:** Because `buildCompound.ts` illuminates the whole map with global `HemisphereLight` + `DirectionalLight` (`moonKey`), simply omitting interior lamps will not darken the Abandoned Chapel. Add optional `darkInterior?: boolean` on `BuildingCutawayDef` (plus `kind: 'candle'` and optional `radius` on `LightDef`), and render a **per-building blackout mask/overlay** over `darkInterior` footprints with bright cutouts/punch-through around `candle` light radii — keeping the street outside fully lit while the chapel stays pitch-dark between candle islands.
   - *Author call:* Engage the blackout mask immediately during doorway peek (`DOOR_PEEK_RADIUS`) as well as once inside, so peeking into the chapel reads as spooky candle pockets immediately rather than flashing brightly lit.
   - **Beta 6** then hooks that exact same `darkInterior` + candle-radius data into mutual light-radius visibility and dampened Tactical Focus.
5. **Non-Box Roof Silhouettes & Window Overlays *(Author Call)*:** Add optional `roofProfile?: 'flat' | 'gable' | 'shed'` on `SlabDef` so the pitched Abandoned Chapel roof and sloped Workshop Shed roof fade cleanly with `cutawayLayer: 'roof'` and ink edges. Render arched/boarded windows as thin visual `PropDef` overlays mounted on plain box `WallDef` shells (no CSG cutouts).
   - *Locked Beta 5 lighting note:* Unboarded arched/recessed windows in lit street-town buildings should support **exterior streetlamp light shafts spilling across interior floors** (either by upgrading the lighting rig beyond the current global pair or via crisp stylized floor light-shaft decals/gobos — exact approach decided in Beta 5).
   - *Locked skyline crown note:* Support **visual-only inaccessible upper crowns** (e.g., Tenement `3F` false story, Chapel steeple, Warehouse high-bay monitor, Security Hub mast) attached to `cutawayLayer: 'roof'` with **no collision/AI** so Beta 6 gets Kowloon-style vertical height variation while keeping gameplay cleanly on `Floor 0` / `Floor 1`.
6. **Prop Collision Flags & Rotation *(Author Call)*:** Add optional `blocksSight?: boolean` on `PropDef` (and wire it in `src/game/collision.ts`, replacing the hardcoded `p.kind !== 'lightPole'` check) so `pillarRail`, `bridgeRail`, `bayShutter`, and `boardedWindow` stay visually crisp without blocking sightlines. Keep `bayShutter` and `boardedWindow` strictly visual (`solid: false`, `blocksSight: false`) in Beta 5; crouch-under half-rolled shutters are left as an optional Beta 6+ upgrade (requiring `minY` clearance on `AABBCollider`). Support optional `rotationY?: number` on non-blocking dressing props (angled clutter, broken pews, bikes).

---

## 12. Ownership Split: Beta 5 vs. Beta 6

| Area | Beta 5 (Visual Overhaul) | Beta 6 (Multi-Building Compound) |
|---|---|---|
| **Textures & Materials** | Build all 4 upgraded + 10 Tier 1 procedural textures + named material registry. | Assign textures to zones, walls, slabs, and buildings in Compound #2 JSON. |
| **Hardcoding Cleanup** | Move Warehouse 04 bay stripe/shutter into JSON; support `groundZones`, `roofProfile`, `blocksSight`, and per-surface `material`. | Author Compound #2 purely from JSON. |
| **Props & Models** | Upgrade 10 existing prop silhouettes + build Tier 1 new props (`pew`, `altar`, `pillar`, `candleCluster`, `confessional`/`woodenWardrobe`, `jerseyBarrier`, `serverRack`, `bayShutter`, `boardedWindow`, rails, `oilDrum`/`palletStack`, `bollard`). | Place props, hiding spots, and Tier 2 flavor dressing. |
| **Lighting & Atmosphere** | Rain, puddle ripples, ink outlines, rim lighting, sodium halos, interior dust motes, **`candle` flickering light visual + per-building `darkInterior` blackout mask**. | Place lights per building; tune pitch-dark balance inside Abandoned Chapel. |
| **Cutaway & Bridges** | Support `cutawayLayer: 'always'` + **local walk-under fade** when walking directly under bridges/archways. | Design and connect bridges, catwalks, fire escapes, and jutted alleys. |
| **Gameplay Mechanics** | None (keep existing Dockyard gameplay intact). | Mutual candle-radius visibility, dampened Focus inside `darkInterior`, randomized patrol routes/assignments, multi-route compound balancing. |

---

## 13. Left to the Builder

The following are intentionally left open for Beta 5 / Beta 6 implementation:
- Exact procedural canvas resolutions, seed values, noise algorithms, and hex palettes (anchored to `docs/inspo/` and `docs/adr/0003-noir-ink-lowpoly-art-direction.md`).
- Exact dimensions of individual Tier 1 props (pews, barriers, bollards, candle clusters) and exact railing geometry.
- Exact `candle` light radius, flicker curve, and mutual-visibility / Focus attenuation tuning in Beta 6.
- Whether **Retrofit Security Hub** is `1F` or `2F` and how many of each archetype appear in Compound #2 (e.g., 2–3 Tenement blocks or 2 Workshop Sheds for density).
- Compound #2's overall bounding dimensions, building coordinates, alley widths (keeping `>= 2.5–3 m` readable sightline rule in mind), and extraction/objective placement.
