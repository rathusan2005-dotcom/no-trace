# Mission 4: *The Dockyard — Occupied* — Finalized Storyboard & Design Spec

> **Status:** Finalized Storyboard — Ready for Implementation (`v3.0.0 BETA 3` target)  
> **Previous Milestone:** `v3.0.0 BETA 2` (*Saltgate Annex*)  
> **Format:** Lean *Escapists*-style floating world text + pitch-shifted garble audio, dossier cards, and **real-time in-world cutscenes** (enemies keep patrolling and can spot the player during unpaused dialogue beats).

---

## 1. High Concept & Narrative Role

* **The Hook:** Return to the exact same **`Warehouse 04` / Berth 04** compound memorized in Mission 1 — now transformed into a cold, militarized **OIS black-site** at night in heavy rain.
* **The Arc Beat (*The Turn*):** In Mission 1, Ghost infiltrated this yard to *take* the research manifest for Voss. In Mission 4, Ghost returns with **no handler in his ear** to **free Dr. Hassan and the surviving researchers** OIS rounded up after *Smuggler's Haven*.
* **Direct M1 Callback:** The lead hostage inside the locked `2F Office` is **Dr. Hassan** (named on M1's `-80°C` oncology crate sticky note).
* **Tonal Shift:** After Mission 3 (*Saltgate Annex* — `1 HP`, stripped unarmed, alpine blizzard, survival horror), Mission 4 is the **payoff mission**: Ghost arrives **fully geared, healthy (`3 HP`), and competent**. Tension comes from tighter security, higher guard count, `3` Dead-Man's-Switch officers, and keeping **living people safe**.

---

## 2. Visual & Audio Direction

### Visual Flip (OIS Takeover)
* **Style:** Chunky retro 3D noir ink style — cool Prussian-slate/teal shadows, wet reflective rain-slicked asphalt, black-capped cutaway walls, sharp outlines.
* **OIS Containers:** Colored M1 shipping containers replaced with **matte-black OIS containers** stamped with crisp white stencil IDs (`OIS-04`), shifted slightly to break M1 muscle-memory sightlines.
* **Fortifications:** Razor/barbed wire crowning chain-link fences and closing off easy M1 flanks; yellow detainee/quarantine bollards and caution striping around the `Warehouse 04` bay shutter; OIS tape over the `-80°C` cold-storage crates.
* **Lighting:** Harsher **amber-orange sodium floodlights** paired with **1–2 bright white sweeping LED searchlights** slicing across the rain-slicked yard.
* **Interior Updates:**
  * **Crimson Security Room (`1F`):** Upgraded into a packed **OIS field watch post** with extra glowing monitors and server racks.
  * **Locked `2F Office`:** Faint warm/clinical interior glow behind its locked door signaling hostages are held inside.
* **Tactical Props:** Fresh red hazard-striped explosive fuel drums (reusing BETA 2's chunky-pixel explosion system).

### Audio
* **No Voss radio chatter** — just heavy rain, harbor ambience, and synced **`m4_calm` ↔ `m4_tense`** BGM stems (already wired in `src/game/audio.ts`).
* Tension spikes cleanly when a hardened camera tamper alarm trips, a DMS check-in countdown starts, or the Site Commander interrogation plays.

---

## 3. Map Extension & Guard Layout

### South/West Outer Perimeter Extension
* Keeps the original `Warehouse 04` / Berth 04 skeleton instantly recognizable while adding a compact **South + West outer approach apron**:
  * Extra chain-link security fence capped with razor wire
  * Gatehouse barrier arm & guard booth
  * Concrete jersey barriers & parked matte-black OIS SUV/van
  * Second outer floodlight pole & sweeping searchlight lane
* Forces Ghost to **infiltrate into the docks first** before reaching the original M1 south fence, without bloating the map into a tedious hunt.

### Guard Count & Roles (`11` Total)
* **`3` Outer Perimeter Guards:**
  1. Approach road patrol
  2. West parking apron patrol
  3. South gate checkpoint anchor
* **`8` Inner Compound Guards:**
  * `4` in the re-arranged matte-black `OIS-04` container yard / loading bay
  * `1` fixed inside the upgraded crimson Security Room watch post
  * `2` patrolling `Warehouse 04` (`1F`)
  * `1` fixed **OIS Site Commander** (`2F` / rotating `1F↔2F`) carrying the detention keycard and knowing Voss's location
* **Dead-Man's-Switch (DMS):** Applied specifically to **`3` marked OIS Officers** (distinct icon/shoulder light). Neutralizing a DMS officer triggers a **15–20s local radio check-in timer** — spoofing their radio (`[E]`) cancels it cleanly for `NO TRACE`; missing it dispatches the nearest 1–2 guards locally (not a global alarm).

---

## 4. Loadout & Security Escalation

### Player Loadout (Fully Geared)
* Starts healthy (`3 HP`, upright posture) with:
  * Silenced **`9MM`** + loud **`.45` Pistol**
  * **Recon Drone** (`[5]`) — ideal for scouting the hijacked yard & Site Commander patrol
  * **EMP Loop Dart** (`[2/X]`) & **Smoke Canisters** (`[3/Z]`)
  * **Lures** (`[Q]`), **Tactical Focus** (`[Space]`), **Flashlight** (`[F]`)
* *Omitted:* Saltgate's `[6]` Suppressed Sniper is left out to keep M4 focused on tight urban CQB.

### Security Upgrades Over M1
1. **Hardened Tamper-Alarm Cameras:** Shooting a camera immediately triggers a local tamper alarm / guard dispatch. Rewards **EMP darts**, **Security Terminal shutdown**, or **breaker sabotage**.
2. **Dead-Man's-Switch Officers (`3` marked):** Timed radio check-in spoof mechanic.
3. **Sweeping White LED Searchlights (`1–2`):** Moving hazard cones across open asphalt, linked to the Security Terminal / breaker.

---

## 5. Key Story & Gameplay Mechanics

### Rescue & Extraction Loop (Hybrid Option A + B)
1. **Infiltrate** the South/West outer perimeter and breach into the original Berth 04 fence.
2. **Unlock `door-2f-office`** via the **OIS Site Commander's keycard** (or optional Security Terminal override).
3. **Meet the Survivors:**
   * **Dr. Hassan** steps out and **follows Ghost** (matches crouch, supports **`[E] HOLD / FOLLOW`** toggle). Tucked behind cover or inside the `2F Office` with `HOLD`, she is marked **`CONCEALED`**. If spotted by an alert guard, she drops to cover and triggers a short compromise countdown rather than getting randomly one-shot off-screen.
   * **Other researchers / whistleblower guards** remain safely hidden inside the `2F Office` until the compound is cleared.
4. **Clear the Remaining Threats:** All `11` guards must be neutralized (lethal **or** non-lethal silent `[E]` takedown) before extraction unlocks.
   * **`NO TRACE` Compatibility:** Non-lethal takedowns + hidden bodies + zero detections + zero tamper/DMS alarms = **`NO TRACE`** rank intact.
5. **Extract:** Bring Dr. Hassan to the South Gate getaway van once cleared to trigger the outro beat.

### Real-Time Site Commander Interrogation *(How Ghost Gets Voss's Location)*
* **Design Rule:** Rather than finding Voss's location on a desk note or computer, Ghost gets it directly from the **OIS Site Commander** via a **real-time in-world interrogation cutscene**.
* **Gameplay Tension:** Players must choose between **clearing all other guards first** or **isolating the Site Commander** using lures/timing so no one walks in during the scene.
* **Real-Time Risk:** **The world does not pause during the interrogation.** If the player is sloppy and another guard's vision cone sweeps over Ghost or the Commander mid-dialogue, the guard immediately reacts and triggers an **Alert / Detection**.
* **Post-Interrogation Choice:** Once the Commander breaks, the player can finish him with a silent `[E]` non-lethal takedown (preserving `NO TRACE`) or eliminate him.

---

## 6. Finalized Beat-by-Beat Storyboard

| Beat | Location | Gameplay | Dialogue / UI Beat |
|------|----------|----------|--------------------|
| **1. Arrival** | South/West Outer Approach | Spawn fully geared (`3 HP`). Scout the hijacked yard with `[5]` Recon Drone. | **Ghost:** *"Same warehouse. Different suits."* |
| **2. Outer Breach** | Outside OG Fence | Slip past or neutralize `3` outer OIS patrols, gatehouse booth, and outer searchlight. | Optional overheard guard banter contrasting M1's smugglers with OIS's cold contractors. |
| **3. Occupied Yard & Watch Post** | Matte-Black Container Yard / `1F` Security Room | Navigate hardened tamper cameras, sweeping white searchlight, `3` DMS officers, breakers, generators, and explosive fuel drums. Optional `[E]` lore clues (intake sheet, `-80°C` seizure tag, `ASSET-04: PRESUMED DECEASED — SALTGATE` memo). | Environmental storytelling confirming Voss still believes Ghost died at Saltgate. |
| **4. Site Commander Interrogation *(Real-Time)*** | `2F` / `1F↔2F` Patrol Lane | Isolate the Site Commander (or clear nearby guards first). Trigger `[E] Interrogate`. **Plays in real time — unpaused; nearby guards can spot you mid-scene.** Yields the `2F Office` keycard (if not already overridden). | **Ghost:** *"Where is Voss?"*<br>**Commander (shaky, fast garble):** *"T-Tower. Executive floor. He thinks you died at Saltgate."*<br>*(Player finishes with silent `[E]` takedown or shot.)* |
| **5. 2F Office Reunion** | Locked `door-2f-office` | Unlock the door and meet **Dr. Hassan** + surviving researchers. Hassan begins following Ghost (`[E] HOLD / FOLLOW`); the rest stay tucked inside until clear. | **Dr. Hassan:** *"Wait — you're the guy who took the manifest!"*<br>**Ghost:** *"I know. I'm getting you out."* |
| **6. Final Sweep & Escort** | Warehouse → Yard → South Gate | Neutralize remaining OIS guards (`11` total) while keeping Dr. Hassan concealed/safe. Extraction unlocks only when cleared. | Hassan reacts quietly if left waiting or if combat erupts nearby. |
| **7. Extraction Outro** | South Gate Getaway Van | Bring Dr. Hassan to the getaway van; remaining researchers load up. | **Dr. Hassan:** *"Where are you going?"*<br>**Ghost:** *"To close a file."* |

---

## 7. Lore Bridge to Mission 5: *OIS Headquarters*
* **Next Mission Scope:** Rather than building an entire skyscraper compound, **Mission 5** is a compact, hyper-dense **Executive Floor (`OIS HQ — Level 42`)** — glass lobby/elevator atrium, crimson server ring, and Voss's locked corner office at 2 AM.
* **Inspectable `[E]` Lore Clues in M4:**
  1. **South Approach Checkpoint — *Intake Sheet*:** Researchers listed by name, stamped `HOLD PENDING TRANSFER — BERTH 04`.
  2. **M1 `-80°C` Oncology Crate — *Seizure Tag*:** Taped `OIS EVIDENCE — HOLD`; notes trial backup transferred offsite to `OIS HQ`.
  3. **Crimson Security Room — *Saltgate Status Memo*:** `ASSET-04: PRESUMED DECEASED — SALTGATE`.

---

## 8. Implementation Checklist (New Work Over Existing Systems)
* **Reuse:** `m4_calm` ↔ `m4_tense` BGM stems (`src/game/audio.ts`), sweeping white LED searchlights (`src/game/searchlights.ts`), `[5]` Recon Drone (`src/game/drone.ts`), explosive fuel drums (`src/game/combat.ts`), dialogue/overheard/lore/cutscene pipeline.
* **Build New:**
  1. **Real-time unpaused interrogation state** for the **OIS Site Commander** (plays floating text in live world space while guard AI vision cones stay active).
  2. **Single-NPC follow/hold AI** (`Dr. Hassan`: follows player trail, matches crouch, `[E] HOLD / FOLLOW`, `CONCEALED` state in cover/2F Office, non-random-death capture timer).
  3. **Static survivor NPCs** in `2F Office` switching to safe/extracted when all `11` guards are neutralized.
  4. **Clear-to-extract objective gate** (remaining guards counter + HUD prompt).
  5. **`hardened` camera tamper-alarm flag** + **`dms` dead-man's-switch flag** on `3` marked officers.
  6. New compound JSON: `src/compounds/dockyard-occupied.json` + M4 entry in `src/game/campaign.ts`.
