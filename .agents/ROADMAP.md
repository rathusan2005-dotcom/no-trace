# Roadmap — No Trace

## Pre-Jan 12 Vertical Slice (`v1.0.0` Target)
- [x] **BETA 1 — Scaffold & Dockyard Scene** — Vite + Three.js + TS setup, fixed angled ortho camera, noir lighting/shadows, `src/compounds/dockyard.json` rendered with auto-cutaway 2-floor warehouse, player `WASD` + crouch + collision + hold-`R` restart.
- [x] **BETA 2 — Guards, Sightlines & Escalation** — Guard patrol state machine (`Patrol → Suspicious → Investigating → Alert`), height-aware raycast vision cones with Hold-`Space` Tactical Focus + slow-mo, close footsteps/bump detection, `Q` thrown Lure sound rings, per-floor A* pathfinding, 3-hit player lethality & Downed reset.
- [x] **BETA 3 — Full Stealth Loop ("No Trace" Core Gameplay)** — 2F Z-fighting & parapet crouch-cover fixes, `Left-Click` silenced pistol (Option A balance + live cover-aware aim laser), `E` silent takedowns & context prompts, 80%-speed body dragging (including crouch-drag) & 6 indoor/outdoor Hiding Spots, 3 Floor-0 sweeping/tracking cameras (blue→amber→red cones, local body siren + Security Room dispatch, autonomous global player siren + red sweeping beacons + subtle audio), Security Terminal silent shutdown, Security Room camera-operator icon, random Keyholder + key icon + 3-beat intro camera flyover unlocking the 2F Office, briefcase Primary Objective & van extraction.
- [x] **BETA 4 — Audio, Ratings & Core Feel** *(Highest Bang-for-Buck)*
  - Procedural Web Audio ambience (subtle rain/wind bed, distant harbor foghorn, Security Room / terminal hum)
  - Surface-matched footsteps (wet asphalt, concrete, metal stairs/grating) & stealth foley (silenced *thwip* + shell clink, body drag scrape, locker/dumpster clunk, lure clink)
  - Reactive audio cues (low tension pulse on `Suspicious`, sharp sting on `Alert`, subtle heartbeat at 1 HP)
  - `No Trace` / `Unseen` / `Compromised` end-of-run rating screen & HUD polish
  - Smooth guard fall/death animation (replacing instant snap to prone)
- [x] **BETA 5 — Visual Overhaul (Textures, Lighting & Atmosphere)** *(tested on Dockyard; kick off after BETA 6 kit-of-parts blueprint is ready)*
  - **Order of operations:** Lock BETA 6 building/prop archetype list first → build reusable BETA 5 material/texture library on Dockyard → construct BETA 6 map directly on top of final noir lighting & contrast
  - **Noir ink outlines:** Subtle crisp dark edge strokes on walls, shipping containers, crates, vehicles, and characters (`EdgesGeometry` on hard architecture / selective outline pass) matching `docs/inspo/05-noir-ink-warehouse-bay.jpg`
  - **Warm-vs-cool lighting & post-processing:** Deep cool slate-teal ambient shadows punctured by tight sodium-amber exterior floodlights and crimson bay/security spill light; `EffectComposer` with subtle selective bloom (lamps, screens, sirens, icons), vignette, and noir contrast/color grade
  - **Expanded procedural texture library** (building on `createProceduralTextures()` in `src/scene/buildCompound.ts`): weathered container walls (stencils, grime, rust streaks), hazard stripes around bay doors, interior floor variants per room type (concrete, tile, wood, metal grate), cardboard crate strapping, high-contrast wet asphalt puddle roughness map
  - **Optional CC0 external packs** (only for tedious silhouettes, re-skinned to noir materials + ink outlines): Kenney.nl / Quaternius low-poly industrial props (forklifts, sedans, dumpsters, barrels); ambientCG / Poly Haven seamless PBR micro-grain maps — no photoreal high-poly assets
  - **Environmental motion & atmosphere** *(character/skeletal animations stay out of BETA 5)*: slanted rain streaks, puddle ripple rings, flickering sodium/fluorescent lamps, soft volumetric lamp halos, drifting mist/dust near lit bay doors, pulsing terminal/beacon glows
- [x] **BETA 6 — Multi-Building Compound & Replayability**
  - New larger compound (`Smuggler's Haven`, `92 × 68 m`) with 7 enterable buildings (`Shuttered Bodega`, `Cramped Tenement`, `Abandoned Chapel`, `Security Hub`, `Workshop Shed`, `Container Checkpoint`, `Main Warehouse`) & visual-only upper crowns
  - Per-building auto-cutaway (only the entered building peels open; neighboring buildings stay noir rooftops) + local walk-under fade on `always` elevated bridges
  - Multiple interconnected routes to the same objective (Chapel-gated Security Hub + North Catwalk, Tenement 2F → Makeshift Plank Bridge → Container Checkpoint, Workshop Rear Dock Key flank)
  - Randomized guard patrol routes (`patrolVariants`) & Keyholder candidate pool between runs (keeping camera placement & Security Hub operator consistent)
- [ ] **BETA 7 — Deeper Stealth Sandbox (New Enemy, Gadgets & Cross-Floor AI)**
  - **Radio Officer enemy archetype:** periodic radio check-ins; if neutralized and misses a check-in, another guard dispatches to their last known spot
  - **EMP / Loop Dart gadget:** temporarily freezes/loops a single camera (~12s) with zero broken-camera `Evidence`
  - **Smoke Canister gadget:** emergency line-of-sight break for crossing open yards/bridges or hiding a body drag
  - **Cross-floor AI ramp traversal:** guards chasing/dispatching cleanly between floors and bridges

## Post-Jan 12 Backlog
- [ ] **Girlfriend Mode ("Thangam Protocol")** — secret easy-mode surprise (hidden trigger/URL param): significantly easier, auto-aim, recruits some guards to her team with funny text bubbles (e.g. *"omg are you queen naadia? initiating the thangam protocol"*), keeps body dragging fully intact, plus cute/funny extras
- [ ] Story & multi-map lore (minimalist noir dossier briefings, persistent alert ripples across maps)
- [ ] More enemy types (Armored Heavy, Flashlight Patrol, K9)
- [ ] More gadgets (Door Chime, Lockpick/Cloner)
- [ ] Expanded animations (pistol recoil, locker/dumpster door swing, camera spark/fizzle, crouch-drag posture, corner lean/peek)
- [ ] Environmental sabotage / power grid (breaker boxes, emergency lighting, accidental takedowns)
- [ ] Post-run "Ghost Audit" top-down replay map
- [ ] Contract weather/time modifiers (*Midnight Rain*, *Foggy Dusk*, *Lockdown Shift*)
- [ ] Lethal (pistol) vs. Non-Lethal (`E` knockout) distinction feeding dual infiltration ratings
- [ ] Recon Drone gadget to fly around Compounds undetected and scope out routes
- [ ] Survival / looting mechanics: limited pistol ammo, ammo boxes, looting keycards/gear off downed guards
- [ ] Built-in `?edit=1` drag-and-place browser Map Editor (add/move/rotate props, guards, waypoints, export JSON)
- [ ] Additional handcrafted compounds
- [ ] Modular procedural "Endless Contracts" mode
- [ ] Final game title & Vercel deployment
