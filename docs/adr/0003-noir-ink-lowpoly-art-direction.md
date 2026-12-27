# Chunky Retro 3D & Noir Ink Art Direction

We evolved from smooth PBR low-poly 3D to **Chunky Retro 3D with Amber–Teal Noir Split Toning** (*Signalis* × *GTA: Chinatown Wars* pixel-3D silhouettes paired with *Disco Elysium*-inspired non-black shadow readability).

## Decision
- **Default `RETRO` Mode (`pixelSize = 2.6`):** `RenderPixelatedPass` renders the 3D scene to a low-res nearest-neighbor buffer with built-in screen-space normal/depth silhouette outlines (`0.34 / 0.44`), nearest-neighbor procedural textures, half-res bloom, and subtle 4×4 Bayer ordered dithering gated to mid-tone light transitions.
- **Alternate `CLEAN INK` Mode (`pixelSize = 1.0`):** Live toggle (`V` / HUD pill) keeping the same screen-space ink outlines, lifted shadow floor, and split toning at native resolution.
- **Amber-Orange × Prussian-Teal Split Toning:** Warm sodium amber-orange streetlamps (`#ff7a20`–`#ff8c2c`) and crimson security interiors pop against a guaranteed Prussian-slate shadow floor (`uShadowFloor`) so unlit corners stay moody yet readable without ever crushing to pure black.
- **Native-Resolution HUD:** Tactical prompts, objective bar, and controls remain razor-sharp over the chunky pixel-3D viewport.

## Superseded Options
- **Smooth PBR Low-Poly 3D:** Created an uncanny-valley clash between realistic soft shading and box primitives, and caused inverse-square light falloff to oscillate between washed-out and pitch-black.
- **Full Perspective 3D Camera:** Multiplies asset/animation demands and sacrifices tactical overhead stealth readability.
