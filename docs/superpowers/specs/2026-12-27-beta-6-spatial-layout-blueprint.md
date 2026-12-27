# Beta 6 Compound — Spatial Layout Blueprint (A1: Two-District Split)

- **Status:** Approved (locked reference for Beta 6 construction)
- **Date:** 2026-12-27
- **Companion Asset Spec:** [2026-12-27-beta-6-compound-kit-of-parts.md](2026-12-27-beta-6-compound-kit-of-parts.md)
- **Target Footprint:** `~92 × 68 m` (`~2.5–3×` Dockyard's `50 × 42 m`) — built to slow runs down into deliberate 3–6 minute planning rather than sub-1-minute sprints.
- **Playable Floors:** `Floor 0` (ground `y = 0 m`) and `Floor 1` (`y = 3.5 m`) only, topped with **visual-only inaccessible upper crowns** for dense slum verticality.

---

## 1. Macro Shape: Two-District Split

The compound tells the *"abandoned harbor slum overtaken by smugglers"* story purely through geography:

```
┌────────────────── OLD TOWN (West) ──────────────────┐  ┌── SMUGGLER YARD (East) ──┐  ┌────┐
│                                                     │  │                          │  │    │
│  [Chapel 1F] ──▶ [Security Hub] ══(F1 bridge)══╗    │  │  ┌────────────────────┐  │  │ H  │
│  (Blackout +     (Kills Yard Cams              ║    │  │  │  Main Warehouse    │  │  │ A  │
│   Steeple)        + Unlocks Dock)              ╠════╪══╪═▶│  2F · Climax       │  │  │ R  │
│                                                ║    │  │  │  (+ High-Bay Roof) │  │  │ B  │
│  ┃ [Tenement 2F + 3F crown] ══(F1 bridge)══╗   ║    │  │  │                    │  │  │ O  │
│  ┃ (Stairs -> Bridge · K?)                 ╠═══╬════╪══╪═▶│  ★ Objective       │  │  │ R  │
│  ┃                                         ║   ║    │  │  │                    │  │  │    │
│  ┃ (jutted alleys)       [Container Bridge]╝   ║    │  │  └────────▲───────────┘  │  │ P  │
│                                                ║    │  │           │              │  │ I  │
│  [Gatehouse 1F]   (Courtyard)   [Workshop 1F]──╫────┘  │     (Dock Unlock)        │  │ E  │
│   ● Entry          scout/rest   Side Key · K?  ╚═══════╪══════════════════════════╪  │ R  │
│                                                        │               ◆ Extract  │  │    │
└────────────────────────────────────────────────────────┴──────────────────────────┴──┴────┘
```

- **West — Old Town (Prep & Choice):** Decayed brick/plaster tenements, narrow jutted-wall alleys, safe entry Gatehouse, Courtyard scout pocket, **Abandoned Chapel**, **Retrofit Security Hub**, and **Workshop Shed**.
- **East — Smuggler Yard (Climax & Escape):** Fortified industrial zone anchored by the **Main Smuggler Warehouse (2F)**, flanked by the **Harbor Pier & cranes** and extraction point.
- **Divider Crossing:** Three genuinely distinct risk-vs-reward ways to cross from Old Town into the Smuggler Yard.

---

## 2. The Three Crossing Routes (Risk vs. Reward)

| Route | Path | Risk | Payoff |
|---|---|---|---|
| **North — Blackout Gambit** | `Old Town Alley → Abandoned Chapel → Security Hub → Floor-1 Bridge → Warehouse 2F North` | Highest tension: candle-lit mutual visibility + muffled Tactical Focus inside the Chapel. **Only** way to enter the Security Hub. | **Biggest global reward:** silently disables Smuggler Yard & Warehouse cameras + unlocks an alternate Warehouse dock door. |
| **Mid — Stealth Highway** | `Gatehouse/Courtyard → Tenement 2F → Makeshift Plank Bridge → Container Bridge/Checkpoint → Warehouse 2F` | Moderate: tight room loops & narrow elevated crossing (less cover on bridges; fades locally when walking underneath). | Bypasses ground-level divider patrols & cameras below while staying cleanly out of the Chapel. |
| **South — Fast / Hot Flank** | `Courtyard → Workshop Shed → Side Alley / Rear Dock Door` (or straight under Container Bridge archway) | Live cameras & tighter guard presence if the Security Hub wasn't hit first. | Fastest line into ground-floor Warehouse — rewards grabbing the Workshop shortcut key or sneaking straight through. |

---

## 3. Building Jobs (Why Players Visit Every Building)

Every enterable building has a clear tactical purpose using existing *No Trace* systems (plus randomized Keyholder placement):

1. **Gatehouse / Bodega (1F · Entry)** — Safe opening beat. Gives a protected angle to scout the Courtyard and divider line before committing. *(Optional bonus: intel clue / spare visual orientation landmark.)*
2. **Tenement Block (2F + 3F visual crown)** — **Stealth highway anchor.** Houses the interior stairs up to the elevated makeshift Floor-1 bridge, balcony overlook across the Courtyard, indoor wardrobe Hiding Spots, and a candidate **Keyholder (`K`)** patrol spot.
3. **Abandoned Chapel (1F + gable/steeple)** — **Blackout risk/reward gate.** Only access route to the Security Hub. Pitch-dark `darkInterior` blackout mask with tiny `candle` clusters (broken pews for low cover, boarded windows blocking exterior streetlamp shafts, muffled Tactical Focus in Beta 6).
4. **Retrofit Security Hub (1.5F + comms mast)** — **Global payoff nerve center.** Crimson room housing `Security Terminal`(s) that silently kill all Yard/Warehouse cameras and unlock a rear Warehouse dock door. Also links via an upper Floor-1 bridge directly into the Warehouse.
5. **Workshop Shed (1F · low sloped tin)** — **Flank & shortcut building.** Low roofline preserves sightlines between taller structures; houses a back-alley bypass route, a **shortcut key** (or side door access) toward the Warehouse rear dock, and a candidate **Keyholder (`K`)** patrol spot.
6. **Container Bridge / Checkpoint (2-tier overpass)** — **Guarded chokepoint.** Connects the Tenement's Floor-1 bridge straight into the Warehouse while spanning an alley archway below (local walk-under fade on `Floor 0`). Houses sweeping security camera pressure if the Hub stays online, plus a candidate **Keyholder (`K`)** patrol spot.
7. **Main Smuggler Warehouse (2F + high-bay roof)** — **The climax.** Three entry points matching the 3 routes (Warehouse 2F North from Security Hub bridge, Warehouse 2F Mid from Container Bridge, Rear Dock unlocked via Hub/Workshop). Holds the **Primary Objective** and opens cleanly to **Harbor Pier Extraction**.

### Replayability Hook
- **Randomized Keyholder (`K`):** Across runs, assign the Keyholder to one of **3 Old Town/Divider zones** (`Tenement`, `Workshop`, or `Container Checkpoint`) so players have a fresh reason to scout different buildings each infiltration.
- **Persistent Camera & Hub Logic:** Camera locations and Security Hub role stay consistent so players can plan around them across runs.

---

## 4. Skyline Height Profile & Camera Guardrail

Playable simulation stays strictly on **`Floor 0` (`0 m`)** and **`Floor 1` (`3.5 m`, roofline `7 m`)**. Varied vertical density comes from **visual-only inaccessible upper crowns** sitting on top of the playable shell:

| Building | Playable Floors | Visual-Only Crown / Silhouette | Placement Rule |
|---|---|---|---|
| **Gatehouse / Bodega** | `1F` | Low brick parapet + faded sign lip | Keep low so opening view stays crystal clear. |
| **Workshop Shed** | `1F` (low) | Sloped corrugated tin roof | Low sightline relief between taller neighbors. |
| **Container Bridge** | `2-tier` overpass | Stacked steel deck + pipe/chain-link rails | Local walk-under fade when player is underneath on `Floor 0`. |
| **Security Hub** | `1F` *(tall/1.5F shell)* | Bolted rooftop shed box + tall crimson comms mast/dish | Iconically visible landmark from afar. |
| **Abandoned Chapel** | `1F` | Pitched gable roof (rusted corrugated patch) + **corner bell steeple** | Steeple sits on the **north/back edge** so it frames the skyline without hiding alleys. |
| **Tenement Block** | `2F` | **`3F` false apartment crown** with sparse glowing windows | Offset toward **north/back edge**; fades out cleanly with `cutawayLayer: 'roof'`. |
| **Main Warehouse** | `2F` | **Clerestory high-bay monitor roof** with amber strip vents | North/back edge above the mezzanine; fades with `cutawayLayer: 'roof'`. |

### Fixed Angled Orthographic Camera Rule
- Tall visual-only crowns (`3F` Tenement crown, Chapel steeple, Warehouse high-bay monitor) sit on the **north/back edges** of footprints and fade cleanly with `cutawayLayer: 'roof'` (no collision, no AI, no pathfinding).
- Narrow jutted-wall alleys keep **`>= 2.5–3 m` navigable width** (minimum clear path between pilasters) so player/guard silhouettes stay readable at all times.

---

## 5. Pacing Curve (Level Design Check)

1. **Teach / Safe Scout (`Gatehouse` → `Courtyard`):** Low intensity — read the Courtyard, divider crossing, and camera/patrol choices safely.
2. **Branch & Escalate (`Old Town` routes):** Player commits to **Blackout** (`Chapel → Hub`), **High Stealth** (`Tenement → Bridge`), or **Hot Flank** (`Workshop → Shortcut`).
3. **Peak Tension / Reward (`Security Hub` or `Container Bridge`):** Either clear the Chapel blackout to earn a quiet Yard, or thread live cameras across the chokepoint.
4. **Brief Breather (`Alley Pocket / Bridge Landing`):** Quick pause to inspect Warehouse guard cycles and spot the Primary Objective angle.
5. **Climax (`Main Warehouse 2F`):** Multi-entry infiltration for the Primary Objective.
6. **Release (`Harbor Pier Extraction`):** Short dash/sneak out past pier bollards and crane silhouettes.

---

## 6. Left for Beta 6 Blockout Implementation

- Exact `compound.json` coordinates, wall thicknesses, pilaster spacing, and doorway coords inside the `~92 × 68 m` envelope.
- Exact camera placements, sweep angles, and guard patrol waypoints per floor.
- Exact `candle` light radius, mutual visibility math, and Focus dampening factor inside the Abandoned Chapel.
- Placement of Tier 2 flavor dressing (awnings, hanging cables/laundry, water tanks, abandoned bikes, neon signs, harbor cranes).
