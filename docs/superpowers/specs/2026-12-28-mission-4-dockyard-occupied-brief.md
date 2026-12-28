# Mission 4: *The Dockyard — Occupied* — Design & Storyboard Brief

> **Status:** Draft brief for storyboarding review (`v3.0.0 BETA 3` target)  
> **Source Context:** `docs/story/no-trace-story-bible.md`, `src/compounds/dockyard.json`, `.agents/CHANGELOG.md` (`v3.0.0 BETA 2` is already shipped on `HEAD`).  
> **Purpose:** Capture our current visual, narrative, spatial, and gameplay ideas for Mission 4 so they can be refined in storyboarding before we lock the final spec and build plan.

---

## 1. High Concept & Narrative Role

- **The Hook:** Return to the exact same **`Warehouse 04` / Berth 04** compound players memorized in Mission 1 — now transformed into a fortified **OIS black-site**.
- **The Arc Beat (*The Turn*):** In Mission 1, Ghost infiltrated this yard to *take* the research manifest for Voss. In Mission 4, Ghost comes back with no handler in his ear to **free the surviving researchers** OIS rounded up after *Smuggler's Haven*.
- **Direct M1 Callback:** The lead hostage inside the locked 2F Office is **Dr. Hassan** (already named on the sticky note inside M1's `-80°C` oncology crate: *"Dr. Hassan — keep the generator humming so the treatment survives the boat ride"*), alongside the other surviving researchers/whistleblower guards.
- **Tonal Contrast:** After Mission 3 (*Saltgate Annex* — `1 HP`, stripped unarmed, alpine blizzard, survival horror), Mission 4 is the **payoff mission**: Ghost arrives **fully geared** and *competent*. The tension comes from tighter security, higher guard count, and having **living people to protect**.

---

## 2. How It Should Look & Sound

### Visual Flip (Same Skeleton, Hijacked by OIS)
- **Weather & Lighting:** Heavy rain hammering wet asphalt (callback to M1), but harsher **amber-orange floodlights** paired with **1–2 sweeping white LED searchlights** (reusing Saltgate's searchlight system) cutting across the yard.
- **OIS Takeover Props:**
  - Replace/re-skin yard shipping containers as **matte-black OIS containers** stamped with stark white stencil IDs, shifted slightly to break M1's muscle-memory sightlines.
  - Extra **razor / barbed wire** capping perimeter sections and closing off easy M1 flanks.
  - Yellow detainee/quarantine bollards and tape around the loading bay shutter.
  - M1's `-80°C` oncology crate taped over with `OIS EVIDENCE — HOLD`.
  - M1's crimson Security Room upgraded to an **OIS field watch post** (extra monitors/servers).
  - **2F Office** faintly lit with warm/clinical light behind its locked door to read visually as *"someone is inside."*
  - Fresh **explosive red fuel drums** (reusing BETA 2's chunky-pixel explosion system) placed for tactical risk/reward.

### Audio
- **No Voss radio chatter** — just rain, harbor ambience, and the synced **`m4_calm` ↔ `m4_tense`** BGM stems (already wired into `src/game/audio.ts`).
- Tension spikes cleanly when a tamper-alarm camera trips, a dead-man's-switch timer starts, or gunfire erupts near Dr. Hassan.

---

## 3. Baseline Map & Proposed Outer Extension

**Original `dockyard.json` Footprint:**
- Bounds: `x: -25..25` (`50m` wide), `z: -19..23` (`42m` deep).
- Landmarks: Outer chain-link fence (`x: ±24`, `z: -18 / 18`), two south fence openings, west container yard, **Warehouse 04** (`x: 1..19, z: -16..4`) with interior ramp, crimson Security Room (`1F`), locked **`door-2f-office`** (`2F`), `sec-term-main`, `breaker-wh-south`, `breaker-yard-west`, 2 generators, 6 hiding spots, 4 explosive fuel drums.
- Original M1 difficulty: **5 guards**, **3 cameras**.

**Proposed Difficulty & Scale Upgrade (For Discussion):**
- **More Guards:** Bump from `5` guards up to roughly **`10–13` guards** (exact count TBD) so every lane feels watched.
- **Optional Outer Perimeter Extension:** Expand the map bounds outward beyond the OG fence (especially **south and/or west**, turning the approach road, parking apron, or adjacent dock gate into a playable outer zone) with **outer guards patrolling outside the fence**.
  - *Why it's cool:* Instead of spawning right at the familiar south gate gap, players have to **break into the docks first** — scouting from outside with the Recon Drone, dodging outer patrols/searchlights, and picking how to get inside the original M1 fence (outer gate, side breach, or clearing the exterior patrol).
  - *Tradeoff to weigh:* Larger footprint = more atmosphere & stealth problem-solving, vs. keeping the map tight so **"clear the remaining enemies before extraction"** doesn't turn into a tedious enemy hunt across a huge yard.

---

## 4. Loadout & Enemy Escalation

### Player Loadout (Fully Geared)
- Starts **armed & healthy** (3 HP, upright posture) with Ghost's full sandbox unlocked:
  - Silenced **`9MM`** + loud **`.45` Pistol**
  - **Recon Drone** (`[5]`) — ideal for scouting how OIS re-wired the Dockyard before crossing the outer perimeter
  - **EMP Loop Dart** (`[2/X]`) & **Smoke Canisters** (`[3/Z]`)
  - **Lures** (`[Q]`), **Tactical Focus** (`[Space]`), **Flashlight** (`[F]`)
  - *(Open question: include the 3-round **Suppressed Sniper** `[6]` from Saltgate, or save/omit it for tight urban Sightlines?)*

### Security Upgrades Over M1
1. **Hardened Tamper-Alarm Cameras:** Unlike M1, shooting a camera immediately triggers a local tamper alarm / guard dispatch. Rewards **EMP darts**, **Security Terminal shutdown**, or **breaker sabotage** instead of simply shooting out lenses.
2. **Dead-Man's-Switch / Tight Radio Agents:** OIS operatives run shorter check-in intervals (or emit a short countdown ping when neutralized) — forcing deliberate timing, hiding bodies fast, or avoiding unnecessary takedowns until the moment is right.
3. **Sweeping White LED Searchlights:** 1–2 active yard searchlights (linked to terminal/breaker) carving moving danger zones across open asphalt.
4. **Ramped Patrol Density:** Overlapping exterior + yard + Warehouse 1F/2F patrols (exact roles TBD: Radio Officers, possible Heavy/Armored guards, fixed Security Room operator).

---

## 5. Rescue & Extraction Loop (Hybrid Option A + B)

Locked direction from our discussion:

1. **Infiltrate** the occupied Dockyard (and outer perimeter if included).
2. **Reach & Unlock `door-2f-office`** (via Keyholder, terminal override, or both — TBD).
3. **Meet the Survivors:**
   - **Dr. Hassan** steps out and **follows Ghost** through the rest of the mission (crouches when Ghost crouches, supports a simple **`[E] HOLD / FOLLOW`** toggle so players can tuck her safely in cover while clearing threats).
   - **The remaining NPCs** (other researchers / whistleblower guards) **stay hidden inside the 2F Office** until the compound is safe.
4. **Clear the Remaining Threats:**
   - **You cannot extract until the remaining enemies are cleared** (exact rule to decide in storyboarding — e.g., all live guards neutralized, or all non-neutralized guards cleared/incapacitated).
   - Once the final threat is cleared, the locked-in survivors are safe to leave and **extraction unlocks** at the South Gate getaway vehicle.
5. **Extract:** Bring **Dr. Hassan** (and/or meet the released survivors) at the South Gate van to trigger the outro beat.

---

## 6. Beat-by-Beat Storyboard Draft

| Beat | Location | Gameplay | Draft Story / Dialogue Beat |
|------|----------|----------|-----------------------------|
| **1. Arrival** | Outer Approach / South Gate | Player spawns fully geared; brief intro text (skippable on `R` retry). Recon Drone `[5]` can immediately scout the hijacked yard. | **Ghost:** *"Same warehouse. Different suits."* |
| **2. Outer Breach** *(if extended)* | Outside OG Fence | Slip past or neutralize exterior OIS patrols and searchlight; enter the original Berth 04 fence. | Optional overheard guard banter contrasting M1's smugglers with OIS's cold contractors. |
| **3. Occupied Yard** | Container Yard / Warehouse 1F | Deal with hardened tamper cameras, sweeping searchlights, tighter radio/DMS guards, breakers, generators, and explosive drums. | Optional `[E]` lore clues (e.g., OIS seizure memo, erased clinic ledger, transfer order tying back to Saltgate). |
| **4. 2F Office Reunion** | Locked `door-2f-office` | Unlock the door and meet **Dr. Hassan** + surviving researchers. Hassan begins following Ghost; the rest stay put until cleared. | **Dr. Hassan:** *"Wait — you're the guy who took the manifest!"*<br>**Ghost:** *"I know. I'm getting you out."* |
| **5. Final Sweep & Escort** | Warehouse → Yard → South Gate | Clear remaining OIS guards while keeping **Dr. Hassan** safe (`[E] HOLD / FOLLOW`). Extraction unlocks only once remaining enemies are cleared. | Hassan reacts quietly if left waiting or if combat erupts nearby. |
| **6. Extraction Outro** | South Gate Getaway Van | Load Hassan and the freed researchers into the waiting truck/van. | **Dr. Hassan:** *"Where are you going?"*<br>**Ghost:** *"To close a file."* |

---

## 7. Existing Engine Systems Ready to Reuse

- `src/game/audio.ts` — `m4_calm` ↔ `m4_tense` synced BGM stems already wired.
- `src/game/searchlights.ts` & `src/scene/searchlightMesh.ts` — sweeping white LED searchlights from Saltgate.
- `src/game/drone.ts` & `src/scene/droneMesh.ts` — `[5]` Recon Drone.
- `src/game/combat.ts` & `src/scene/combatVfx.ts` — explosive red fuel drums & retro explosion VFX.
- `src/game/cameras.ts` — camera states & terminal/breaker linking (needs a `hardened` / tamper-alarm flag).
- `src/game/guards.ts` — `radio` check-in archetype (can extend or add a tighter `dms` dead-man's-switch flag).
- `src/game/dialogue.ts`, `src/game/overheard.ts`, `src/game/lore.ts`, `src/game/cutscenes.ts`, `src/game/campaign.ts` — full story/dossier pipeline.
- **New work needed:**
  1. Single-NPC **follow/hold AI** (`Dr. Hassan`: follows player trail, matches crouch, `[E] HOLD / FOLLOW`, damage/spotted state handling).
  2. Static seated/tied **survivor NPCs** in the 2F Office who switch to "safe / extracted" once threats are cleared.
  3. **Clear-to-extract objective gate** (tracking remaining active guards + HUD counter/prompt when trying to extract early).
  4. `hardened` camera tamper-alarm behavior + (if desired) true **dead-man's-switch** countdown.
  5. New compound JSON: `src/compounds/dockyard-occupied.json` + M4 entry in `src/game/campaign.ts`.

---

## 8. Open Questions for Your Storyboarding Agent

1. **"Clear All Enemies" vs. *No Trace* Stealth:**
   - Does clearing mean **literally every single guard** on the map must be neutralized (lethal or non-lethal `[E]` takedown) before extraction unlocks?
   - How should **ratings** work on M4 if clearing enemies is mandatory? (e.g., `NO TRACE` still achievable via **non-lethal takedowns + hiding bodies + never being seen/recorded**, vs. allowing a small number of bodies if the yard is emptied.)
2. **Outer Perimeter Extension:**
   - Should we extend **south only** (an approach road + security checkpoint wrapping the M1 spawn), **all sides** (full outer perimeter ring), or keep it **south + west** so the east harbor edge stays tight?
   - How many total guards feels exciting without making the final sweep tedious? (Rough sweet spot: **`10–12`**, or **`8` core + `3` outer patrol**?)
3. **Dr. Hassan Escort Rules:**
   - Can guards **shoot and kill** Dr. Hassan (instant mission fail), or does she freeze/get captured if spotted, forcing you to save her?
   - Does she stay **invisible when tucked inside a specific safe spot** (or only while crouched behind cover / inside the 2F Office)?
4. **Dead-Man's-Switch Specifics:**
   - Should DMS apply to **all** OIS guards, or only **2–3 marked OIS officers** (so regular guards can still be cleared cleanly without constant chain-alarms)?
   - Should DMS trigger a **global alert**, or a **local dispatch + radio check-in**?
5. **Keyholder & 2F Office Access:**
   - Same randomized **Keyholder** loop as M1, or a fixed **OIS Site Commander** carrying the 2F detention key?
   - Should the **Security Terminal** still be able to unlock `door-2f-office`, or key-only?
6. **Weapons & Gear:**
   - Include Saltgate's **`[6]` Suppressed Sniper** (`3` rounds), or leave it out so M4 stays tight close-quarters CQB?
7. **Lore & Dialogue Polish:**
   - What **3–4 inspectable `[E]` lore clues** should sit in M4 to bridge Saltgate → **Mission 5: OIS Headquarters**? (e.g., a transfer manifest naming Voss's tower, Dr. Hassan's confiscated trial backup, an order calling Ghost *"PRESUMED DECEASED — SALTGATE"*, or a detainee intake sheet.)
