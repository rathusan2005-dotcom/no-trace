# Three.js Fixed-Orthographic Engine & Data-Driven Compounds

We chose **Three.js + Vite + TypeScript** using real 3D geometry under a fixed, angled orthographic camera, with every Compound defined in a separate human-readable JSON layout file rather than hardcoded geometry.

## Considered Options

- **Godot 4 / Unity**: Strong built-in editors and baked lighting, but heavier setup, clunky binary/scene diffs for AI-assisted iteration, and higher quota burn before our Jan 12 deadline.
- **Pure 2D Canvas / PixiJS**: Fastest for flat top-down maps, but lacks real multi-floor cutaways and volumetric-feeling shadows without heavy manual faking.
- **Three.js + data-driven JSON**: Fast AI workflow, zero desktop installs, instant browser/Vercel testing, and enables a lightweight in-browser `?edit=1` map editor so layout tweaks never require touching code or spending quota.
