# No Trace v2.0.0 — Loadout, Ammo, Looting, Settings & Pause Menu

Date: 2026-12-27  
Status: Approved for implementation (release changelog deferred until playtest sign-off)

## Decisions Locked
- **Landing screen:** Keep the Campaign Dossier (`src/ui/dossierShell.ts`) as the landing screen — no separate title screen.
- **Settings modal:** Accessible from both the Campaign Dossier and a mid-run `Esc` Pause menu (`RESUME` / `SETTINGS` / `RESTART MISSION` / `CAMPAIGN DOSSIER`), persisted in `localStorage` (`no-trace:settings:v1`):
  - Visual style toggle: `RETRO` vs `CLEAN INK` (synced live with `V` and HUD style button).
  - Separate **Music** and **SFX** volume sliders (0–100%), still respecting `M` mute.
  - 3-state HUD visibility toggles (`DYNAMIC` / `ALWAYS ON` / `ALWAYS OFF`) for **Vitals** (HP, Focus, Stamina), **Weapon** (GTA weapon card, ammo, slots), and **Objective** (objective, timer, location).
- **Two distinct firearms** (no manual reload; `R` stays Hold-to-Reset):
  - **Silenced `9MM`** (M1 & M2 starter): `4.2m` noise radius; `6` rounds in Dockyard, `8` rounds in Smuggler's Haven. Refilled **only** by clearly visible `[E]` 9MM Ammo Boxes (amber-brass crate, pulsing floor ring, floating beacon, visible through walls/roofs when holding `Space` Focus).
  - **Guard `.45` Pistol** (loud backup / scavenger firearm): `16.0m` gunshot alert radius using loud `guard_shot` audio. Looted **only by walking over a downed guard's drop** (never auto-looted immediately on takedown; `0.35s` grace period and `0.95m` pickup radius). First drop grants the `.45` (`4` rounds); subsequent drops add `+3` `.45` rounds.
- **Mission 3 readiness:** `loadout.startsUnarmed` flag (+ `?unarmed=1` URL override) and `[E]` Suppressor pickups (`onlyWhenUnarmed: true` on M1/M2 so players can test the unarmed → loud `.45` → suppressed `.45` arc).
- **Pickup feed:** Right-aligned stacked fade notifications anchored at the **centre far right** of the screen (non-intrusive; replaces world-space floating pickup text).
- **GTA-style bottom-right weapon card:** Crisp SVG weapon silhouette (drawing the cylindrical suppressor on silenced `9MM` and suppressed `.45`, short bare barrel on loud `.45`, plus icons for EMP, Smoke, Lure, Unarmed) with bold ammo readout stacked directly above the compact loadout slot pills (`[1]`, `[4]` once `.45` owned, `[2/X]`, `[3/Z]`, `[Q]`).

## Scope Note
- Do **not** update `.agents/CHANGELOG.md` or run Folio journal sync until the user finishes testing, refining, and signs off.
