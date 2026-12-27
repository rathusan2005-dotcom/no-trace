# v3.0.0 BETA 1 — *Saltgate Annex* ("Start From Nothing") Implementation Plan

> **For agentic workers:** Execute task-by-task following TDD and commit after each task.

**Goal:** Ship Mission 3 (*Saltgate Annex* — "Start From Nothing") with Alpine white-LED snow visuals, 3-zone progression (`1 HP` Cold Block → Central Yard + 3-way Inner Fence breach → Armory Checkpoint 1 + Weapons Lab + Gatehouse + Snowcat extraction), active sweeping searchlights, 3-tier guard-detectable snow footprints, Recon Drone, 3-round same-floor Suppressed Sniper, and global `.45` body-drag blood trails.

**Spec:** `docs/superpowers/specs/2026-12-27-v3-beta-1-saltgate-annex-design.md`

## Edge Cases & Global Invariants
1. **Checkpoint 1 vs. First-Aid Kit order:** Allow collecting Signature `9MM` and First-Aid Kit in either order. Checkpoint 1 triggers on `signature9mm` pickup, restores whatever `hp` the player had at pickup (`1` if First-Aid Kit wasn't taken yet, `3` if it was), and leaves an uncollected First-Aid Kit active.
2. **Clean restart & compound-switch isolation:** Full mission restart (`Hold R` / Pause Restart) and switching back to M1/M2 clear `hasReconDrone`, `hasSniper`, `sniperAmmo`, `hasWireCutters`, `hasLighter`, active drone state, and checkpoint state—while Checkpoint 1 respawn preserves `hasReconDrone` and `hasSniper` if already picked up prior to the checkpoint.
3. **No Trace purity:** Mandatory breaches, `[E] Mercy`, `.45` blood drag trails, and snow footprints by themselves never count as `Evidence` or fail `NO_TRACE`.
4. **`[E] Mercy` separation:** Quiet hush only—no `Sin City` impact frame, no kill thump, no alarm, no `guardsNeutralized` / `unhiddenBodies`.
5. **Controls preserved:** Keep existing keys intact; add `5` = Recon Drone, `6` = Suppressed Sniper.
6. **60 FPS & floor model:** `FloorLevel = 0 | 1`, capped decal ring buffers (`180` drag blood decals, `220` footprints), non-shadow-casting extra white LED lights.

## Tasks
- [ ] Task 1: Schema Extensions & Global `.45` Blood Drag Trails
- [ ] Task 2: Loadout Extensions, Sniper Combat & Zero-Gadget Start
- [ ] Task 3: Multi-Objective Support, Mercy Prompt & Fence Breaches
- [ ] Task 4: Unarmed Orderlies, Firing Range Masking, Searchlights & 3-Tier Snow Footprints
- [ ] Task 5: Recon Drone & Checkpoint 1 Manager
- [ ] Task 6: Alpine Snow Visuals, White LED Lighting, Props, Searchlight & Drone Meshes
- [ ] Task 7: Audio Processing & Snow / Firing Range / Story SFX
- [ ] Task 8: Story Beats, Campaign Dossier & HUD Updates
- [ ] Task 9: Author `src/compounds/saltgate-annex.json` & Register Compound
- [ ] Task 10: Engine Integration (`src/game/engine.ts`)
- [ ] Task 11: Full Verification, Live Browser Playtest & Docs
