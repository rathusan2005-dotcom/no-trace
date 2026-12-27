# Raw Audio Drop Folder (`assets/audio-raw/`)

Drop any raw `.wav`, `.mp3`, `.ogg`, or `.m4a` sound effects you like into this folder — **no manual trimming, renaming, or converting needed.** Just keep roughly descriptive names (e.g., `silenced_pistol.wav`, `alarm_siren.mp3`, `rain_loop_1.wav`).

When you're done, ask the agent to process them: it will auto-trim silence, normalize volume, convert to compact web-ready `.ogg`/`.mp3` in `public/audio/`, delete/keep sources cleanly, and wire them into `src/game/audio.ts`.

---

## Priority 1 — Must-Have Core Foley
- `silenced_pistol` — crisp, short suppressed *thwip* (1–2 variations great!)
- `guard_shot` — punchy unsilenced handgun shot
- `footstep_asphalt` — wet/gritty outdoor boot step (2–3 variations if you want)
- `footstep_concrete` — dry indoor shoe/boot step
- `footstep_metal` — hollow steel grate / stair step
- `body_fall` — heavy thud on concrete/ground
- `body_drag` — cloth/gear scraping briefly across floor
- `locker_close` — heavy metal locker/dumpster clunk
- `alarm_siren` — harsh industrial compound alarm / klaxon (loopable or 2–5s)

## Priority 2 — Gadgets, Combat & World Feel
- `bullet_impact_wall` — concrete/stone ricochet or chip
- `bullet_impact_metal` — camera / metal spark hit
- `brass_clink` — tiny shell casing ping on concrete
- `lure_throw` / `lure_clink` — coin/bolt bounce clink
- `takedown` — muffled cloth/grapple thud
- `breaker_cut` — heavy electrical switch clunk + power-down dip
- `smoke_pop` / `smoke_hiss` — canister pop & hiss
- `emp_zap` — tight electric dart zap / camera fizzle
- `radio_click` — walkie-talkie squelch / check-in chirp
- `terminal_off` — crisp shutdown chime / beep

## Priority 3 — Ambience & Story / M2 Betrayal Beat
- `rain_loop` — steady night rain loop (10–30s)
- `generator_hum` — low industrial generator drone
- `foghorn` — distant harbor foghorn
- `bag_crinkle` — sharp plastic bag crinkle (Mission 2 extraction van!)
- `crt_static` — harsh TV/radio static burst (Mission 2 `ERASED.` cut!)
- `heartbeat` — muffled low heartbeat (low HP)
- `paper_rustle` — short paper flip (reading lore clues/newspapers)

---

**Recommended Free Sources:**
- **Freesound.org** (filter strictly by `CC0`)
- **Pixabay Sound Effects** (free, no attribution)
- **Kenney.nl** (`CC0` audio packs)
- **ElevenLabs Sound Effects** (free tier for punchy one-offs like `silenced_pistol`, `bag_crinkle`, `crt_static`)
