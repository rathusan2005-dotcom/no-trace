# Roadmap — No Trace

## Pre-Jan 12 Vertical Slice (`v1.0.0` Target)
- [x] **BETA 1 — Scaffold & Dockyard Scene** — Vite + Three.js + TS setup, fixed angled ortho camera, noir lighting/shadows, `src/compounds/dockyard.json` rendered with auto-cutaway 2-floor warehouse, player `WASD` + crouch + collision + hold-`R` restart.
- [x] **BETA 2 — Guards, Sightlines & Escalation** — Guard patrol state machine (`Patrol → Suspicious → Investigating → Alert`), height-aware raycast vision cones with Hold-`Space` Tactical Focus + slow-mo, close footsteps/bump detection, `Q` thrown Lure sound rings, per-floor A* pathfinding, 3-hit player lethality & Downed reset.
- [ ] **BETA 3 — Full Stealth Loop ("No Trace")** — `E` silent takedowns, body drag/hide into Hiding Spots, `Left-Click` silenced pistol, sweeping security cameras, Security Terminal shutdown, camera-shoot guard dispatch, Primary Objective briefcase, extraction & `No Trace` / `Unseen` / `Compromised` rating screen.
- [ ] **BETA 4 — Juice & Feel Pass (Optional before Jan 12)** — Subtle ink outlines, rain/atmosphere particles, crisp Web Audio SFX (footsteps, suppressed *thwip*, coin clink, alert chime), HUD polish, minimal `?edit=1` map editor if quota allows.

## Post-Jan 12 Backlog
- [ ] Built-in `?edit=1` drag-and-place browser Map Editor (add/move/rotate props, guards, waypoints, export JSON)
- [ ] Additional handcrafted compounds
- [ ] Limited pistol ammo + loot/survival pickups + difficulty modes
- [ ] Modular procedural "Endless Contracts" mode
- [ ] Final game title & Vercel deployment
