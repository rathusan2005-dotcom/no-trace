# Beta 5 — Visual Overhaul & Kit-of-Parts Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the Beta 5 noir visual overhaul on Dockyard while building the reusable procedural material registry, Tier 1 prop kit, atmosphere system, post-processing pipeline, and schema/cutaway hooks required for Beta 6's multi-building compound.

**Architecture:** Split visual construction into focused modules under `src/scene/` (`materials.ts`, `propBuilders.ts`, `atmosphere.ts`, `postProcessing.ts`) while generalizing `src/types/compound.ts`, `src/game/collision.ts`, `src/game/cutaway.ts`, and `src/scene/buildCompound.ts`. Dockyard keeps its industrial Warehouse 04 identity (migrating hardcoded bay shutter/stripe into JSON) while gaining ink-edged upgraded silhouettes, rain/puddles/lamp halos, subtle rim lighting, and selective noir bloom + vignette.

**Tech Stack:** `Three.js` (`^0.174.0`, WebGLRenderer + `three/examples/jsm/postprocessing/*`), `TypeScript`, `Vite`, `Vitest`.

**Spec:** [docs/superpowers/specs/2026-12-27-beta-6-compound-kit-of-parts.md](../../specs/2026-12-27-beta-6-compound-kit-of-parts.md) (Sections 8–12) and `.agents/ROADMAP.md` (BETA 5).

## Global Constraints

- Follow `docs/adr/0003-noir-ink-lowpoly-art-direction.md` and `docs/inspo/` (`04-dockyard-containers-amber-light.jpg`, `05-noir-ink-warehouse-bay.jpg`, `02-cutaway-interior-lighting.png`): cool slate-teal shadows, punchy sodium-amber & crimson pools, crisp dark ink outlines, black-capped cutaway walls.
- Keep Dockyard gameplay, collisions, and industrial Warehouse 04 aesthetic intact (do not restyle Dockyard into Old Town slum assets).
- No character/skeletal animation work in Beta 5; no Beta 6 gameplay rules (candle mutual visibility or Focus attenuation) in Beta 5.
- Zero per-frame heap allocations in rain/ripple/atmosphere update loops.
- All Vitest tests run in Node (`document === undefined`) and must pass without DOM/WebGL mocks.
- Pause cleanly before the **week of Jan 12, 2027** quota guardrail.

## Review Focus

- **Headless Node safety:** Procedural canvas texture generators in `src/scene/materials.ts` run under Vitest where `document` is undefined — every material key must still return a valid `THREE.MeshStandardMaterial` with `null` maps without throwing (pinned in Task 2).
- **Ground-zone Z-fighting:** When a `groundZone` targets a `buildingId`, `buildCompoundScene` must omit the default `0x202a32` `interiorFloor` plane for that building so coplanar planes never flicker (pinned in Task 4).
- **Non-cutaway bridge isolation:** Entering a building must never fade slabs/walls/props with `cutawayLayer: 'always'`, and walking on `Floor 0` directly beneath an `'always'` upper slab must trigger local walk-under fade only for that span (pinned in Tasks 1 & 4).
- **Blackout doorway peek & bounds:** A `darkInterior` building's blackout mask must engage immediately on doorway peek (`DOOR_PEEK_RADIUS`) as well as inside the footprint, and must not darken exterior ground outside the footprint (pinned in Tasks 1 & 4).
- **Single tone-mapping pass & restrained bloom:** `EffectComposer` must apply `AgXToneMapping` once via `OutputPass` with bloom threshold `>= 0.80` so wet asphalt and concrete stay crisp rather than hazy (pinned in Task 6).

---

### Task 1: Schema, Collision & Cutaway Generalization

**Files:**
- Modify: `src/types/compound.ts`
- Modify: `src/game/collision.ts`
- Modify: `src/game/cutaway.ts`
- Test: `tests/collision.test.ts`
- Test: `tests/cutaway.test.ts`

**Interfaces:**
- Consumes: existing `FloorLevel`, `RectBounds`, `BuildingCutawayDef`, `SlabDef`, `PropDef` in `src/types/compound.ts`.
- Produces:
  - `MaterialKey` union (13 keys: `'asphaltWet' | 'corrugatedSteel' | 'chainLink' | 'weatheredBrick' | 'peelingPlaster' | 'agedStone' | 'wornWoodPlank' | 'cobbleAlley' | 'pouredConcrete' | 'metalGrating' | 'rollingShutter' | 'hazardTrim' | 'tileInterior'`)
  - `RoofProfile = 'flat' | 'gable' | 'shed'`
  - `CutawayLayer = 'roof' | 'upperFloor' | 'always'`
  - `GroundZoneDef` interface (`id`, `x`, `z`, `width`, `depth`, `material: MaterialKey`, `color?: string`, `y?: number`, `buildingId?: string`)
  - Extended `PropKind` (10 existing + 16 Tier 1: `'pew' | 'altar' | 'pillar' | 'candleCluster' | 'confessional' | 'woodenWardrobe' | 'jerseyBarrier' | 'serverRack' | 'bayShutter' | 'boardedWindow' | 'pillarRail' | 'bridgeRail' | 'oilDrum' | 'palletStack' | 'bollard' | 'hazardDecal'`)
  - Extended `WallDef` (`material?: MaterialKey`), `SlabDef` (`buildingId?: string`, `material?: MaterialKey`, `roofProfile?: RoofProfile`), `PropDef` (`blocksSight?: boolean`, `rotationY?: number`, `material?: MaterialKey`), `LightDef` (`kind: 'sodium' | 'crimson' | 'interior' | 'candle' | 'windowShaft'`, `radius?: number`, `flicker?: boolean`, `targetX?: number`, `targetZ?: number`), `BuildingCutawayDef` (`darkInterior?: boolean`), `CompoundData` (`groundZones?: GroundZoneDef[]`)
  - `isUnderOverheadSpan(playerX: number, playerZ: number, floor: FloorLevel, slab: SlabDef): boolean` in `src/game/cutaway.ts`
  - `isBlackoutEngaged(playerX: number, playerZ: number, floor: FloorLevel, building: BuildingCutawayDef): boolean` in `src/game/cutaway.ts`

- [ ] **Step 1: Write failing tests for `blocksSight` prop colliders, `isUnderOverheadSpan`, and `isBlackoutEngaged`**

In `tests/collision.test.ts`, add tests asserting:
- A solid `pillarRail` or `bridgeRail` prop produces a collider with `blocksSight: false` by default.
- A solid prop with explicit `blocksSight: false` (or `true`) honors the flag in `extractCompoundColliders`.
- A `bayShutter` or `boardedWindow` with `solid: false` produces no collider.

In `tests/cutaway.test.ts`, add tests asserting:
- `isUnderOverheadSpan(x, z, 0, bridgeSlab)` returns `true` when `(x, z)` is within the slab footprint (+ `0.55` m pad) on `Floor 0` and `slab.cutawayLayer === 'always'` with `slab.y >= 2.5`; returns `false` on `Floor 1` or outside the padded footprint or for non-`'always'` slabs.
- `isBlackoutEngaged(x, z, 0, chapel)` returns `true` for a `darkInterior: true` building when inside its footprint OR within `DOOR_PEEK_RADIUS` of a doorway, and `false` when far outside or when `darkInterior` is falsy.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/collision.test.ts tests/cutaway.test.ts`
Expected: FAIL (missing exports `isUnderOverheadSpan`, `isBlackoutEngaged`, and `blocksSight` handling).

- [ ] **Step 3: Update `src/types/compound.ts`, `src/game/collision.ts`, and `src/game/cutaway.ts`**

- Add the new types and optional fields in `src/types/compound.ts` without breaking any existing `dockyard.json` types.
- In `src/game/collision.ts`, compute `blocksSight` on prop colliders as `p.blocksSight ?? !NON_SIGHT_BLOCKING_PROPS.has(p.kind)` where `NON_SIGHT_BLOCKING_PROPS` contains `'lightPole'`, `'pillarRail'`, `'bridgeRail'`, `'bayShutter'`, `'boardedWindow'`, `'hazardDecal'`.
- In `src/game/cutaway.ts`, implement `OVERHEAD_FADE_PAD = 0.55`, `isUnderOverheadSpan`, and `isBlackoutEngaged` reusing `DOOR_PEEK_RADIUS`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/collision.test.ts tests/cutaway.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types/compound.ts src/game/collision.ts src/game/cutaway.ts tests/collision.test.ts tests/cutaway.test.ts
git commit -m "feat(beta5): generalize compound schema, prop blocksSight, and bridge/blackout cutaway helpers"
```

---

### Task 2: Procedural Texture & Named Material Registry

**Files:**
- Create: `src/scene/materials.ts`
- Test: `tests/materials.test.ts`

**Interfaces:**
- Consumes: `MaterialKey` from `src/types/compound.ts`.
- Produces:
  - `ALL_MATERIAL_KEYS: readonly MaterialKey[]`
  - `SurfaceMaterialOptions`: `{ color?: string | number; repeatX?: number; repeatY?: number; roughness?: number; metalness?: number; transparent?: boolean; opacity?: number; side?: THREE.Side }`
  - `MaterialRegistry`:
    - `createSurfaceMaterial(key: MaterialKey, options?: SurfaceMaterialOptions): THREE.MeshStandardMaterial`
    - `getContactShadowTexture(): THREE.CanvasTexture | null`
    - `dispose(): void`
  - `createMaterialRegistry(): MaterialRegistry`

- [ ] **Step 1: Write failing tests in `tests/materials.test.ts`**

Assert:
- `ALL_MATERIAL_KEYS` contains all 13 `MaterialKey` entries.
- `createMaterialRegistry()` succeeds in Node (`document === undefined`), `createSurfaceMaterial(key)` returns a `THREE.MeshStandardMaterial` for every key in `ALL_MATERIAL_KEYS`, honors custom `color` / `opacity` overrides, sets `transparent: true` and `side: THREE.DoubleSide` for `'chainLink'`, and `dispose()` can be called safely.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/materials.test.ts`
Expected: FAIL (`Cannot find module '../src/scene/materials'`).

- [ ] **Step 3: Implement `src/scene/materials.ts`**

- Use a deterministic seeded PRNG (`mulberry32` or LCG) so textures look consistent across reloads.
- Implement canvas generators for all 13 surface keys + `contactShadow`:
  - **Upgraded Dockyard (4):** `asphaltWet` (dark cracked concrete/asphalt + high-contrast puddle roughness map with smooth wet patches at `0.14–0.28` roughness and damp concrete at `0.68–0.88`), `corrugatedSteel` (ribbed bump + weathered grime/rust streak albedo), `chainLink` (wire mesh alpha + top/bottom bars), `contactShadow` (radial soft shadow).
  - **Old Town (5):** `weatheredBrick` (staggered dark brick courses + mortar bump + damp base stain), `peelingPlaster` (cracked stucco revealing brick patches), `agedStone` (irregular damp dark masonry blocks + moss/grime tint), `wornWoodPlank` (weathered horizontal planks with seam lines & knots), `cobbleAlley` (cracked damp flagstones/cobblestone with wet seam roughness).
  - **Smuggler Takeover (5):** `pouredConcrete` (stained formwork slabs + tie-hole dots), `metalGrating` (perforated diamond/grid industrial steel + bump), `rollingShutter` (horizontal ribbed steel slats + lower grime/rust), `hazardTrim` (chipped black/sodium-amber diagonal warning stripes), `tileInterior` (worn muted utility/anti-static floor tile grid).
- Clone `CanvasTexture` wrapper only when custom `repeatX`/`repeatY` differs from `(1, 1)` so base canvas pixels are shared and `dispose()` cleans up all textures.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/materials.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/scene/materials.ts tests/materials.test.ts
git commit -m "feat(beta5): add procedural texture and named material registry"
```

---

### Task 3: Upgraded & Tier 1 Prop Builders

**Files:**
- Create: `src/scene/propBuilders.ts`
- Test: `tests/propBuilders.test.ts`

**Interfaces:**
- Consumes: `PropDef`, `PropKind`, `CutawayLayer`, `MaterialKey` from `src/types/compound.ts`; `MaterialRegistry` from `src/scene/materials.ts`.
- Produces:
  - `PropBuildContext`: `{ materials: MaterialRegistry; registerCutaway: (obj: THREE.Object3D, mat: THREE.Material, buildingId?: string, layer?: CutawayLayer, baseOpacity?: number) => void; addInkEdges: (mesh: THREE.Mesh, buildingId?: string, layer?: CutawayLayer, opacity?: number) => void }`
  - `ALL_PROP_KINDS: readonly PropKind[]`
  - `buildPropVisual(prop: PropDef, ctx: PropBuildContext): THREE.Group`

- [ ] **Step 1: Write failing tests in `tests/propBuilders.test.ts`**

Assert:
- `ALL_PROP_KINDS` covers all 26 prop kinds (10 existing + 16 Tier 1).
- For every kind in `ALL_PROP_KINDS`, `buildPropVisual(sampleProp, ctx)` returns a `THREE.Group` named `prop-${prop.id}` with at least 1 mesh child and applies `prop.rotationY` when provided.
- `bayShutter` and `hazardDecal` render cleanly at their specified `(x, y, z)`.
- `candleCluster` includes warm emissive flame meshes (`MeshBasicMaterial`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/propBuilders.test.ts`
Expected: FAIL (`Cannot find module '../src/scene/propBuilders'`).

- [ ] **Step 3: Implement `src/scene/propBuilders.ts`**

- Wrap every prop in a `THREE.Group` positioned at `(p.x, baseY, p.z)` with `group.rotation.y = p.rotationY ?? 0` so local child geometry is centered at `(0, *, 0)` and `rotationY` works uniformly.
- **Upgrade existing 10 silhouettes** with crisp noir detail & ink outlines (`addInkEdges`):
  - `container`: stacked units with corner casting posts, corrugated side ribs (`corrugatedSteel`), and horizontal stencil stripe.
  - `car`: dark noir sedan with lower body, wheel-well skirts, tapered cabin glass, hood seam, subtle headlights, and crimson taillight bar.
  - `van`: matte extraction van with front windshield recess, side trim rib, roof rack bars, and dual red taillights.
  - `dumpster`: tapered ribbed bin, split angled black lids, side lifting pockets.
  - `locker`: steel body, louvered vent slots, handle recess, and teal/accent top status strip.
  - `crate`: wooden box with corner battens and crossed strapping bands (`wornWoodPlank`).
  - `desk`: tabletop, side pedestals, and multi-monitor glowing console (`accentColor`).
  - `lightPole`: tapered steel pole, cantilevered arm, industrial hood, and bright sodium emissive lens (`MeshBasicMaterial` above bloom threshold).
  - `roofUnit`: HVAC box with top fan shroud and exhaust louver.
  - `fencePost`: steel post with cap.
- **Implement all 16 Tier 1 props:**
  - `pew` (broken wooden bench with backrest & end legs, `wornWoodPlank`), `altar` (stepped stone plinth + altar cloth trim, `agedStone`), `pillar` (thick stone/concrete column with base & capital plinth), `candleCluster` (wax cylinder cluster + warm glowing flame tips), `confessional` / `woodenWardrobe` (tall dark timber hiding cabinet with slatted doors + subtle teal hiding accent), `jerseyBarrier` (tapered concrete highway barrier, `pouredConcrete`), `serverRack` (tall gunmetal cabinet with vertical cyan/red LED indicator strips), `bayShutter` (ribbed rolling shutter header + side guide tracks, `rollingShutter`), `boardedWindow` (dark recessed window frame sealed with staggered wooden planks, `wornWoodPlank`), `pillarRail` / `bridgeRail` (steel posts + top/mid horizontal pipe rails), `oilDrum` (ribbed steel cylinder drum with rolled rims), `palletStack` (stacked wooden pallets with slat gaps), `bollard` (cast-iron harbor mooring post with flared cap), `hazardDecal` (flat `PlaneGeometry` with `hazardTrim` material at `y + 0.02`, `receiveShadow = true`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/propBuilders.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/scene/propBuilders.ts tests/propBuilders.test.ts
git commit -m "feat(beta5): add upgraded dockyard and Tier 1 kit-of-parts prop builders"
```

---

### Task 4: Compound Renderer Generalization, Blackout Mask & Dockyard JSON Migration

**Files:**
- Modify: `src/scene/buildCompound.ts`
- Modify: `src/compounds/dockyard.json`
- Test: `tests/buildCompound.test.ts`

**Interfaces:**
- Consumes: `createMaterialRegistry` (`src/scene/materials.ts`), `buildPropVisual` (`src/scene/propBuilders.ts`), extended types (`src/types/compound.ts`).
- Produces on `BuiltCompoundScene`:
  - Existing: `root`, `colliders`, `cutaways`, `setCutawayOpacity`, `setDoorUnlocked`
  - New:
    - `overheadSpans: { slab: SlabDef; entries: CutawayFadeEntry[]; currentOpacity: number }[]`
    - `setOverheadSpanOpacity(slabId: string, opacity: number): void`
    - `setBlackoutOpacity(buildingId: string, opacity: number): void`
    - `updateLights(elapsedSeconds: number): void`
    - `dispose(): void`

- [ ] **Step 1: Write failing tests in `tests/buildCompound.test.ts`**

Add tests asserting:
1. **Ground zones replace fallback interior floor:** A synthetic compound with a `groundZone` specifying `buildingId: 'b1'` renders `ground-zone-<id>` and does NOT render `interior-floor-b1`; a building without a `groundZone` still renders `interior-floor-<id>`.
2. **Non-box roof profiles:** Slabs with `roofProfile: 'gable'` and `roofProfile: 'shed'` build valid meshes under `cutawayLayer: 'roof'` that hide when `setCutawayOpacity(id, 0, 1)` is called.
3. **Non-cutaway `'always'` bridge + local walk-under fade:** A slab with `cutawayLayer: 'always'` is NOT faded by `setCutawayOpacity`, is listed in `built.overheadSpans`, and fades via `built.setOverheadSpanOpacity(slabId, 0.28)`.
4. **Blackout mask + `candle` light:** A building with `darkInterior: true` and a `candle` light builds a `blackout-mask-<buildingId>` mesh whose opacity toggles via `setBlackoutOpacity`, and `updateLights(1.5)` modulates candle intensity without throwing.
5. **Dockyard migration:** `dockyard` scene contains `prop-wh-bay-shutter` and `prop-wh-bay-hazard` (loaded from JSON, zero hardcoded Warehouse 04 meshes) and all existing 5 `buildCompound.test.ts` tests continue to pass.

- [ ] **Step 2: Run test to verify failures**

Run: `npx vitest run tests/buildCompound.test.ts`
Expected: FAIL on the 5 new tests.

- [ ] **Step 3: Refactor `src/scene/buildCompound.ts` and update `src/compounds/dockyard.json`**

In `src/scene/buildCompound.ts`:
- Replace `createProceduralTextures()` with `const materials = createMaterialRegistry()`.
- Replace `buildProp()` with `buildPropVisual(p, propCtx)` (still attaching `contact-shadow-${p.id}` decals for grounded vehicles, containers, dumpsters, crates).
- Render `compound.groundZones ?? []` using `materials.createSurfaceMaterial(z.material, ...)` at `y = z.y ?? 0.016`; track covered `buildingId`s and skip default `interior-floor-${building.id}` when covered.
- Remove hardcoded `bayStripe` and `shutterHeader` blocks.
- In `buildWall`: treat `w.material === 'chainLink' || w.id.startsWith('fence-')` as chain-link fence; otherwise resolve `w.material ?? 'corrugatedSteel'` (or plain rail material when `w.isRailing`). Skip `registerCutaway` when `w.cutawayLayer === 'always'`.
- In `buildSlab`: support `roofProfile`: `'flat'` (box), `'gable'` (extruded triangular prism spanning depth/width), `'shed'` (sloped wedge). When `s.cutawayLayer === 'always'` and `s.y >= 2.5`, push its mesh + ink edges into `overheadSpans` instead of `cutaways`.
- In lights loop:
  - `'sodium'`: `SpotLight` + subtle additive volumetric halo cone mesh (`ConeGeometry`, `depthWrite: false`, `opacity: 0.09`, warm amber) positioned under the lamp.
  - `'candle'`: tight-radius warm `PointLight` (`distance: l.radius ?? l.distance ?? 3.2`, `decay: 2.0`) registered in `flickerLights` for smooth organic multi-sine flicker in `updateLights(elapsed)`.
  - `'windowShaft'`: angled soft additive floor/beam shaft decal quad (`PlaneGeometry`, gradient alpha, `depthWrite: false`) casting light onto interior floors.
  - `'crimson'` & `'interior'`: `PointLight` (with subtle pulse support if `l.flicker` is set).
- For every building with `darkInterior: true`: create a `ShaderMaterial` horizontal plane (`blackout-mask-${b.id}`) covering `b.footprint` at `y = b.upperFloorY - 0.04` (`renderOrder = 20`, `depthWrite: false`, `transparent: true`) that darkens the interior to `rgb(3, 5, 8)` at `0.94 * uOpacity` while smoothly punching circular cutouts around up to 8 `candle` lights inside that footprint (`uCandles[8]` as `vec4(x, z, radius, intensityFactor)`). Update candle flicker factors inside `updateLights(elapsed)`.
- Implement `dispose()` to call `materials.dispose()`.

In `src/compounds/dockyard.json`:
- Add `"material": "chainLink"` on all 6 `fence-*` walls.
- Add `groundZones` for Warehouse 04 concrete floor (`pouredConcrete`, `buildingId: "warehouse"`) and Security Room anti-static tile (`tileInterior`, `x: 15.5, z: 0.25, width: 6.8, depth: 7.2, y: 0.022`).
- Add `wh-bay-shutter` (`kind: "bayShutter"`, `x: 8.5, y: 2.6, z: 4.0, width: 4.1, height: 0.9, depth: 0.35, solid: false, blocksSight: false`) and `wh-bay-hazard` (`kind: "hazardDecal"`, `x: 8.5, y: 0, z: 4.35, width: 4.2, height: 0.05, depth: 0.42, solid: false, blocksSight: false`) to `props`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/buildCompound.test.ts tests/compound.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/scene/buildCompound.ts src/compounds/dockyard.json tests/buildCompound.test.ts
git commit -m "feat(beta5): generalize compound renderer, roof profiles, blackout mask, and migrate dockyard JSON"
```

---

### Task 5: Noir Atmosphere (Rain, Puddle Ripples, Dust Motes) & Character Rim Silhouettes

**Files:**
- Create: `src/scene/atmosphere.ts`
- Modify: `src/scene/playerMesh.ts`
- Modify: `src/scene/guardMesh.ts`
- Test: `tests/atmosphere.test.ts`

**Interfaces:**
- Consumes: `CompoundData`, `RectBounds` from `src/types/compound.ts`.
- Produces:
  - `AtmosphereSystem`: `{ root: THREE.Group; update(focusX: number, focusZ: number, dt: number): void; dispose(): void }`
  - `createAtmosphereSystem(compound: CompoundData): AtmosphereSystem`

- [ ] **Step 1: Write failing tests in `tests/atmosphere.test.ts`**

Assert:
- `createAtmosphereSystem(dockyard)` returns a `root` group containing named children `rain-streaks` (`THREE.InstancedMesh`), `puddle-ripples` (`THREE.InstancedMesh`), and `atmosphere-motes` (`THREE.Points`).
- Calling `update(0, 0, 0.016)` 30 times succeeds without throwing and keeps every active puddle ripple outside all `compound.buildings` footprints.
- Calling `dispose()` succeeds cleanly.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/atmosphere.test.ts`
Expected: FAIL (`Cannot find module '../src/scene/atmosphere'`).

- [ ] **Step 3: Implement `src/scene/atmosphere.ts` and add subtle rim highlights to `playerMesh.ts` & `guardMesh.ts`**

- In `src/scene/atmosphere.ts`:
  - Pre-allocate scratch `THREE.Object3D` (`dummy`) and typed arrays (zero per-frame allocations).
  - **Slanted rain streaks (`240` instances):** Thin translucent cool-slate quads tilted along a constant wind vector `(-0.18, -1, 0.10)`, wrapping in a `38 × 38 m` box around `(focusX, focusZ)` from `y = 14` down to `y = 0` (clamped/hidden when inside a building footprint below `roofY` so rain never falls through cutaway roofs).
  - **Puddle ripple rings (`36` instances):** Thin `RingGeometry(0.08, 0.11, 20)` laid flat at `y = 0.026` on exterior asphalt (rejection-sampled outside `compound.buildings` footprints), expanding from scale `0.3` → `3.2` and fading out over `0.65–1.1s` in sync with rain fall.
  - **Drifting mist/dust motes (`72` points):** Soft `THREE.Points` clustered gently around `sodium` / `crimson` light coordinates, bobbing slowly with low opacity (`0.22`).
- In `src/scene/playerMesh.ts` and `src/scene/guardMesh.ts`:
  - Add subtle rim-edge readability on character shoulders/collars (crisp cool-steel emissive tint `0x162430` at low `emissiveIntensity: 0.45` on upper silhouette trim) so figures pop cleanly against deep shadows without glowing neon.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/atmosphere.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/scene/atmosphere.ts src/scene/playerMesh.ts src/scene/guardMesh.ts tests/atmosphere.test.ts
git commit -m "feat(beta5): add slanted rain, puddle ripples, dust motes, and character rim readability"
```

---

### Task 6: Noir Post-Processing Pipeline, Engine Wiring & Visual Verification

**Files:**
- Create: `src/scene/postProcessing.ts`
- Modify: `src/game/engine.ts`
- Modify: `package.json`
- Modify: `.agents/STATUS.md`
- Modify: `.agents/ROADMAP.md`
- Test: `tests/postProcessing.test.ts`

**Interfaces:**
- Consumes: `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `ShaderPass`, `OutputPass` from `three/examples/jsm/postprocessing/*`; `createAtmosphereSystem` (`src/scene/atmosphere.ts`); `isUnderOverheadSpan`, `isBlackoutEngaged` (`src/game/cutaway.ts`); `BuiltCompoundScene` (`src/scene/buildCompound.ts`).
- Produces:
  - `NOIR_BLOOM_CONFIG` (`threshold: 0.82`, `strength: 0.26`, `radius: 0.35`)
  - `NoirGradeShader` (uniforms `tDiffuse`, `uVignetteStrength`, `uContrast`, `uShadowTint`)
  - `NoirPostProcessor`: `{ render(): void; setSize(width: number, height: number): void; dispose(): void }`
  - `createNoirPostProcessing(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, width: number, height: number): NoirPostProcessor`

- [ ] **Step 1: Write failing tests in `tests/postProcessing.test.ts`**

Assert:
- `NOIR_BLOOM_CONFIG.threshold` is `>= 0.80` and `NOIR_BLOOM_CONFIG.strength` is `<= 0.35` (preventing haze/washout).
- `NoirGradeShader` defines `vertexShader`, `fragmentShader`, and uniforms `tDiffuse`, `uVignetteStrength`, `uContrast`, `uShadowTint`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/postProcessing.test.ts`
Expected: FAIL (`Cannot find module '../src/scene/postProcessing'`).

- [ ] **Step 3: Implement `src/scene/postProcessing.ts` and wire into `src/game/engine.ts`**

- In `src/scene/postProcessing.ts`:
  - Build `EffectComposer` with pass order: `RenderPass` → `UnrealBloomPass(new THREE.Vector2(w, h), 0.26, 0.35, 0.82)` → `ShaderPass(NoirGradeShader)` (subtle radial vignette `0.34` + gentle contrast `1.05` + subtle cool shadow bias) → `OutputPass` (single `AgXToneMapping` + sRGB output).
  - `setSize(w, h)` updates both `composer` and `bloomPass` resolutions.
- In `src/game/engine.ts`:
  - Instantiate `postProcessing = createNoirPostProcessing(...)` and `atmosphere = createAtmosphereSystem(compound)` (`scene.add(atmosphere.root)`).
  - Track `elapsedTime += dt` in `step(dt)`:
    - Call `built.updateLights(elapsedTime)`.
    - Call `atmosphere.update(player.x, player.z, dt)`.
    - Smoothly update `built.setOverheadSpanOpacity(span.slab.id, nextOpacity)` using `isUnderOverheadSpan(player.x, player.z, player.floor, span.slab)` (target `0.26` under span, `1.0` otherwise).
    - Smoothly update `built.setBlackoutOpacity(b.id, nextOpacity)` using `isBlackoutEngaged(player.x, player.z, player.floor, b)` for `darkInterior` buildings.
  - Replace `renderer.render(scene, cameraRig.camera)` in `loop` with `postProcessing.render()`.
  - Update `onResize` to call `postProcessing.setSize(w, h)`, and `dispose()` to call `postProcessing.dispose()`, `atmosphere.dispose()`, and `built.dispose()`.

- [ ] **Step 4: Run full test suite & TypeScript production build**

Run: `npx vitest run && npm run build`
Expected: All tests PASS and `tsc --noEmit && vite build` exits 0 with zero errors.

- [ ] **Step 5: Live visual verification in browser on Dockyard**

Start `npm run dev` and inspect the live Dockyard scene via the `browser` subagent (exterior wet asphalt + rain/puddles + sodium halos + ink-outlined containers/vehicles + Warehouse 04 bay shutter/hazard stripe + interior cutaway + Security Room crimson bloom + zero console/WebGL errors). Tune any visual imbalance immediately.

- [ ] **Step 6: Update `package.json`, `.agents/STATUS.md`, `.agents/ROADMAP.md` and commit**

- Bump `package.json` version to `1.0.0-beta.5`.
- Mark BETA 5 complete in `.agents/ROADMAP.md` and update `.agents/STATUS.md`.
- Commit all changes cleanly.
