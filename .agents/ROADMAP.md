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
- [x] **v2.0.0 BETA 1 — Chunky Retro 3D Overhaul, Performance & Smuggler's Haven Polish**
  - `RenderPixelatedPass` at `2.6×` (`RETRO`) + `CLEAN INK` (`1.0×`, `V` toggle), nearest-neighbor textures, mid-tone Bayer 4×4 dithering, non-black Prussian-slate shadow floor, amber-orange sodium lamps
  - 60 FPS pass (`MAX_SHADOW_SODIUM_LIGHTS = 2`, `512²` SpotLight shadows, `moonKey` `1536²`, DPR `1.25`, half-res bloom, texture repeat cache)
  - Smuggler's Haven density pass: `196` props (`29` kinds incl. `rug`, `paperScatter`, `oilStain`), `13` guards, `6` cameras, earlier `6.0m` doorway + 3D camera-ray occlusion cutaway, stairwell under-slab fix
- [x] **v2.0.0 BETA 2 — Deeper Stealth Sandbox (New Enemy, Gadgets & Cross-Floor AI)**
  - **Radio Officer enemy archetype:** periodic radio check-ins; if neutralized and misses a check-in, another guard dispatches to their last known spot
  - **EMP / Loop Dart gadget:** permanently loops a single camera (1 unreplenishable charge per Compound) with zero broken-camera `Evidence`
  - **Smoke Canister gadget:** emergency line-of-sight break for crossing open yards/bridges or hiding a body drag
  - **Cross-floor AI ramp traversal:** guards chasing/dispatching cleanly between floors and bridges
- [x] **v2.0.0 BETA 3 — "Alive World" Feel & Reactivity Pass**
  - Real car headlight `SpotLight`s (non-shadow-casting for 60 FPS) + volumetric beam cones spilling onto asphalt, walls & props
  - Ambient generators humming/vibrating (masking nearby standing footsteps & halving sprint hearing radius) & eye-safe flickering fluorescent/sodium lights + spinning rooftop HVAC fans & dancing candle flames
  - Combat juice: muzzle flash + transient light, recoil on player & guards, brass casing glint + bounce, wall/camera impact sparks, visual-only directional blood splatters/pools (rain washes away — not `Evidence`)
  - Subtle ambient camera sway that steadies in Focus + **Focus zoom-out** (`11.2 → 13.4`) — paired with a limited **Concentration / Focus** meter (replaces infinite Focus; drains faster in active combat) and trauma-based camera shake
  - Swinging locker/wardrobe/confessional doors & flipping dumpster lids when hiding bodies, crooked camera spark/smoke fizzle when shot, crouched body-drag posture & walk stride bob, breaker box / power switch sabotage (`[E] CUT POWER` cutting linked lights, trimming guard sight range in darkened pools, dispatching nearest guard)
- [x] **v2.0.0 BETA 4 — Real Foley Audio & Noir BGM Overhaul**
  - Reusable `ffmpeg` SFX processor (`scripts/process_sfx.py`) generating **47 trimmed, loudness-normalized MP3s (`679.4 KB` total)** in `public/audio/`
  - Hybrid sample-first `GameAudioController` (`src/game/audio.ts`) with non-repeating variations, pitch/gain jitter, indoor/Focus low-pass filtering, and headless Vitest fallback
  - Replaced synthetic gunshots, footsteps (incl. steel-plate boot steps replacing old clangy metal steps), body fall/drag (softened & low-passed), locker clunk, brass clinks, EMP zap, impacts, alarm siren, rain loop, generator hum, foghorn, heartbeat, radio click/static
  - Lazy-streamed noir BGM: stealth mission bed (`0.22`/`0.17`/`0.11`), subtle layered horror ambience (`0.065`/`0.11`), and noir jazz mission-complete track (`0.34`), plus preloaded `bag_crinkle`, `crt_static`, `paper_rustle`, `footstep_snow` for upcoming story beats
- [x] **v2.0.0 BETA 5 — Dialogue, Lore, *Escapists*-Style Cutscenes & M1–M2 Story** (`docs/story/no-trace-story-bible.md`)
  - Dialogue engine with plain floating world-space text beside speakers + pitch-shifted Web Audio garble synth *(shared with Thangam Protocol)*
  - Proximity-activated overheard guard dialogues (M1 `Dockyard` guards, M2 `Chapel` whispers)
  - Interactable lore props (`[E]` to read): newspapers, pinned posters/manifests, security briefs, `-80°C` crates, Chapel note
  - *Escapists*-style intro & outro mini-cutscene sequences (camera focus + timed text + audio beats)
  - **Mission 2 betrayal beat:** extraction van silhouette/rain, slow garble, plastic-bag crinkle + CRT static transition, `STATUS: GHOST` → red stamped **`ERASED.`**
  - Minimalist campaign dossier / mission select shell (progression + `localStorage` best rating/time per mission)
- [x] **v2.0.0 BETA 6 — Loot, Ammo, Loadout, Settings & v2.0.0 Stable Polish**
  - Dual-caliber weapon slots: silenced **`9MM`** (`6` Dockyard / `8` Smuggler's Haven, refilled only via Focus-visible `[E]` amber-brass ammo boxes) vs. loud **`.45` Pistol** (`3` starting rounds, `16m` alert radius, 2× thick yellow ribbon laser & heavy gold tracer, 1-shot lethal on all guards incl. `Alert` & future armor, walk-over guard drops with `0.35s` grace period)
  - `startsUnarmed` flag (+ `?unarmed=1` playtest override) & `[E]` Suppressor pickup hook ready for Mission 3
  - GTA-style bottom-right SVG weapon card (with suppressor silhouette & padded ammo count) + centre far-right stacked pickup feed
  - Tiered **Sin City** B&W + crimson kill impact frames & hit-stop (`50ms` silent takedown, `80ms` `9MM`, `100ms` `.45`, eye-safe `360ms` cooldown) + zoom punch & `playKillConfirm` sub-thump
  - Mid-run `Esc` Pause menu & persistent **Settings** modal (Dossier + Pause): `RETRO` / `CLEAN INK` toggle, separate Music & SFX sliders, and 3-state HUD visibility (`DYNAMIC` / `ALWAYS ON` / `ALWAYS OFF`) for Vitals, Weapon, and Objective

## Campaign Expansion (`v3.0.0` Arc — `docs/story/no-trace-story-bible.md`)
- [x] **v3.0.0 BETA 1 — Mission 3: *Saltgate Annex* ("Start From Nothing")**
  - New **Alpine snow black-site** (`src/compounds/saltgate-annex.json`, `96 × 84 m`, 7 non-overlapping buildings, `194` props, `12` hiding spots, `14` guards incl. 3 unarmed Cold Block orderlies & Radio Officer, `ledWhite` cool-white LEDs & **2 active sweeping white searchlights**)
  - Blowing snow particle swap, cold breath puffs, **3-tier guard-detectable snow footprints** (crouch = none · walk = `14s` fade detectable · sprint = permanent detectable), and global **`.45` body-drag crimson blood trails** (`180`-decal ring buffer, persisting on snow)
  - Continuous `horror_ambience.mp3` layered over stealth BGM, `footstep_snow_1..3.mp3` surface footsteps, `explosion_small.mp3` (trimmed from `182429__qubodup__explosion.flac`), and spatialized `firing_range_loop.mp3`
  - **Cold Block (`1 HP`, hunched posture, `0 EMP / 0 Smoke`, unarmed)** beside zipped-down body bag, Cells 1–3 dead former Ghosts (`SPECTER`, `WRAITH`, `PHANTOM`), Cell 4 dying Ghost with quiet **`[E] Mercy`** (no flash/alarm/Evidence), and Mess Hall **Wire Cutters** + **Lighter**
  - Split Primary Objectives (**Personnel Admin** `obj-erased` + **War Room** `obj-dockyard`), **3-way Inner Fence breach** (Wire Cutters · Firing Range masked propane tank · hard Main Gate), **Armory Checkpoint 1** (Signature `9MM` + First-Aid Kit in either order), **Weapons Lab** (`[5]` **Recon Drone** + `[6]` 3-round same-floor **Suppressed Sniper** + EMP/Smoke unlock crate), **Gatehouse Overpass**, and idling **Snowcat** extraction (`STATUS: UNLISTED`)
- [x] **v3.0.0 BETA 2 — OIS Black-Site Overhaul, Synced M1–M4 Music & Explosive Drums**
  - Saltgate Annex architectural rework (`314` props, Security Breezeway, Central Command Skybridge, 2-story War Room tower, live 14.2m Firing Range), unique synced M1–M4 BGM stems, shootable explosive fuel drums across all maps, crisp instanced snow footprints, and zero-alloc `navGrid` perf pass (`196/196` tests)
- [x] **v3.0.0 BETA 3 — Mission 4: *The Dockyard — Occupied* (Map Revisit & Rescue)**
  - Transformed `dockyard-occupied.json` (`bounds: -36..26 × -19..34`) with South/West outer perimeter extension (`guardBooth`, `barrierArm`, `oisSuv`, razor-wire fences), matte-black `OIS-04` containers, packed crimson watch post (`3` server racks), clinical `2F Detention Office`, `2` sweeping white LED searchlights, `4` explosive fuel drums, and `4` hardened tamper-alarm cameras
  - `11` guards (`3` outer + `8` inner incl. `3` DMS officers w/ `18s` spoofable radio & **OIS Site Commander** w/ unpaused real-time `[E] Interrogate` yielding `2F` keycard), **Dr. Hassan** follow/hold/concealed escort AI + `2` static 2F survivors, `clearAllGuardsToExtract` gate, synced `m4_calm` ↔ `m4_tense` BGM, and `3` lore clues (`205/205` tests)
- [x] **v3.0.0 — Mission 5: *OIS Headquarters — Level 42* ("Zero Trace" Finale)** *(storyboard vision: `docs/superpowers/specs/2026-12-28-mission-5-ois-hq-vision.md`)*
  - 2 AM glass-and-concrete corporate tower compound with instanced skyline backdrop, 4 tone-lifted corporate PBR surfaces (`polishedSlate`, `officeCarpet`, `walnutWood`, `brushedMetal`), midpoint teal/crimson/amber lighting, and solid transparent glass walls
  - Hardened layered security (biometric airlock dual unlock, `4` hardened cameras, `3` DMS officers, Chief of Security interrogation, `m5_stealth` / `m5_voss` / `m5_escape` BGM, hushed carpet footsteps)
  - Unarmed Voss office finale → `1.0s` silence → Burn Level 42 UPS Core overload + instanced fire/smoke escape run → `EVIDENCE: TOTAL LOSS. / CONTRACT: CLOSED.` blackout stamp (`218/218` tests)

## Long-Term Roadmap (Revised 2026-12-28)
1. [x] **Finish Mission 5 — *OIS Headquarters — Level 42*** *(shipped in `v3.0.0` Stable!)*
2. [ ] **Girlfriend Mode ("Thangam Protocol")** — secret easy-mode surprise (hidden trigger/URL param): significantly easier, auto-aim, recruits some guards to her team with funny text bubbles (e.g. *"omg are you queen naadia? initiating the thangam protocol"* — reuses campaign dialogue/garble system), keeps body dragging fully intact, plus cute/funny extras
3. [ ] **Break!** — clean pause after shipping Mission 5 & Thangam Protocol
4. [ ] **Port to Godot (Full Visual & Map Redesign)** — rebuild with brand new visuals and redesigned maps using the new workflow: storyboard in a separate chat → generate map layout with an image model → build directly from the visual blueprint instead of building blindly

## Post-Port / Optional Backlog
- [ ] **Hard / Professional Mode & 4-Tier Rating Rework** — Optional zero-blood fists/takedown-only challenge paired with reworked infiltration ratings: **No Trace** (never seen, zero blood — ideal once more non-lethal tools exist), **Ghost** (never seen, blood trails allowed), **No Witnesses / Erased** (caught on camera or seen by a guard, then cameras disabled/destroyed or witnesses eliminated), and **Compromised** (seen/recorded and escaped without clearing cameras/witnesses)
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
