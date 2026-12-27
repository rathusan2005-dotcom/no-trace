import { describe, expect, it } from 'vitest';
import { createCombatVfxVisual } from '../src/scene/combatVfx';

describe('createCombatVfxVisual', () => {
  it('spawns muzzle flashes, brass casings, sparks, and visual-only blood decals safely and clears on reset', () => {
    const vfx = createCombatVfxVisual();
    const initialChildren = vfx.root.children.length;

    vfx.spawnMuzzleFlash(0, 1.0, 0, 0, false);
    vfx.spawnBrassCasing(0, 1.0, 0, 0, 0);
    vfx.spawnImpactSparks(2, 1.0, 2, 0.5, 'wall');
    vfx.spawnImpactSparks(3, 2.2, 1, 0.5, 'camera');
    vfx.spawnBloodSplatter(4, 1.0, 4, 1, 0, 0, 0, true);
    expect(vfx.root.children.length).toBe(initialChildren + 1);

    // Step simulation cleanly through decay
    for (let i = 0; i < 40; i++) {
      vfx.update(0.1, () => 1);
    }

    // Ring buffer caps blood decals at 24
    for (let i = 0; i < 30; i++) {
      vfx.spawnBloodSplatter(i, 1.0, 0, 1, 0, 0, 0, false);
    }
    expect(vfx.root.children.length).toBe(initialChildren + 24);

    // Cutaway hides decals cleanly
    vfx.update(0.016, () => 0);

    vfx.reset();
    expect(vfx.root.children.length).toBe(initialChildren);
    vfx.dispose();
  });
});
