# Roadmap — No Trace

## Pre-Jan 12 Vertical Slice (`v1.0.0` Target)
- [x] **BETA 1 — Scaffold & Dockyard Scene** — Vite + Three.js + TS setup, fixed angled ortho camera, noir lighting/shadows, `src/compounds/dockyard.json` rendered with auto-cutaway 2-floor warehouse, player `WASD` + crouch + collision + hold-`R` restart.
- [x] **BETA 2 — Guards, Sightlines & Escalation** — Guard patrol state machine (`Patrol → Suspicious → Investigating → Alert`), height-aware raycast vision cones with Hold-`Space` Tactical Focus + slow-mo, close footsteps/bump detection, `Q` thrown Lure sound rings, per-floor A* pathfinding, 3-hit player lethality & Downed reset.
- [x] **BETA 3 — Full Stealth Loop ("No Trace" Core Gameplay)** — 2F Z-fighting & parapet crouch-cover fixes, `Left-Click` silenced pistol (Option A balance + live cover-aware aim laser), `E` silent takedowns & context prompts, 80%-speed body dragging (including crouch-drag) & 6 indoor/outdoor Hiding Spots, 3 Floor-0 sweeping/tracking cameras (blue→amber→red cones, local body siren + Security Room dispatch, autonomous global player siren + red sweeping beacons + subtle audio), Security Terminal silent shutdown, Security Room camera-operator icon, random Keyholder + key icon + 3-beat intro camera flyover unlocking the 2F Office, briefcase Primary Objective & van extraction.
- [ ] **BETA 4 — Ratings, Juice & Feel Pass (Optional before Jan 12)** — `No Trace` / `Unseen` / `Compromised` end-of-run rating screen, smooth guard fall/death animation (instead of instant snap to prone), crisp Web Audio SFX (footsteps, suppressed *thwip*, coin clink, alert chime), subtle ink outlines, rain/atmosphere particles, HUD polish.

## Post-Jan 12 Backlog
- [ ] Lethal (pistol) vs. Non-Lethal (`E` knockout) distinction feeding dual infiltration ratings
- [ ] Recon Drone gadget to fly around Compounds undetected and scope out routes
- [ ] Survival / looting mechanics: limited pistol ammo, ammo boxes, looting keycards/gear off downed guards
- [ ] Cross-floor AI ramp traversal (guards chasing/dispatching between Floor 0 and Floor 1)
- [ ] Built-in `?edit=1` drag-and-place browser Map Editor (add/move/rotate props, guards, waypoints, export JSON)
- [ ] Additional handcrafted compounds
- [ ] Modular procedural "Endless Contracts" mode
- [ ] Final game title & Vercel deployment
