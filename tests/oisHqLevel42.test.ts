import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getCompoundById } from '../src/compounds';
import { createBreachManager } from '../src/game/breaches';
import { extractCompoundColliders, resolveCircleAABBs } from '../src/game/collision';
import { createGuardManager, GUARD_RADIUS } from '../src/game/guards';
import { createLoadoutController } from '../src/game/loadout';
import { createMission5Controller, ENDING_BLACKOUT_SEC, VOSS_SILENCE_SEC } from '../src/game/mission5';
import { buildCompoundNavGrids } from '../src/game/navGrid';
import { hasLineOfSight } from '../src/game/visibility';
import { buildCompoundScene } from '../src/scene/buildCompound';
import { createFireEscapeVfx } from '../src/scene/fireEscapeVfx';
import type { FloorLevel } from '../src/types/compound';

describe('Mission 5: ois-hq-level42', () => {
  const compound = getCompoundById('ois-hq-level42');

  it('matches finalized counts, theme, loadout, hardened cameras, Voss, and lore', () => {
    expect(compound.id).toBe('ois-hq-level42');
    expect(compound.theme).toBe('corporateHighrise');
    expect(compound.guards.length).toBe(10);
    expect(compound.guards.filter((g) => g.vossTarget).length).toBe(1);
    expect(compound.guards.filter((g) => g.commander).length).toBe(1);
    expect(compound.guards.filter((g) => g.dmsOfficer).length).toBe(3);
    expect(compound.cameras.length).toBe(4);
    expect(compound.cameras.every((c) => c.hardened)).toBe(true);
    expect(compound.loreItems?.length).toBe(3);
    expect(compound.overheardDialogues?.length).toBe(2);
    expect(compound.mission5Burn).toBeDefined();

    const loadout = createLoadoutController(compound);
    const snap = loadout.getSnapshot();
    expect(snap.hasSilenced9mm).toBe(true);
    expect(snap.hasLoud45).toBe(true);
    expect(snap.hasReconDrone).toBe(true);
  });

  it('treats glass walls as solid colliders that do not block sightlines', () => {
    const colliders = extractCompoundColliders(compound);
    const confGlass = colliders.find((c) => c.id === 'conf-div-mid');
    expect(confGlass).toBeDefined();
    expect(confGlass!.blocksSight).toBe(false);

    // Line of sight passes straight through conference room glass divider at x=-2
    expect(hasLineOfSight(-4.5, -11.5, 0.5, -11.5, colliders, 0, true)).toBe(true);

    // Movement is still blocked by the glass wall
    const pushed = resolveCircleAABBs(-2.0, -11.5, 0.4, [confGlass!], 0);
    expect(Math.abs(pushed.x - -2.0)).toBeGreaterThan(0.35);
  });

  it('keeps spawns, Voss, and guard waypoints finite and collision-free', () => {
    const colliders = extractCompoundColliders(compound);
    const b = compound.bounds;
    const assertClear = (x: number, z: number, radius: number, label: string) => {
      expect(Number.isFinite(x) && Number.isFinite(z), `${label} non-finite`).toBe(true);
      const res = resolveCircleAABBs(x, z, radius, colliders, 0, b);
      expect(
        Math.hypot(res.x - x, res.z - z),
        `${label} blocked at (${x}, ${z}) -> pushed to (${res.x.toFixed(2)}, ${res.z.toFixed(2)})`,
      ).toBeLessThan(1e-4);
    };

    assertClear(compound.spawn.x, compound.spawn.z, 0.36, 'player spawn');
    for (const g of compound.guards) {
      assertClear(g.x, g.z, GUARD_RADIUS, `guard ${g.id} spawn`);
      for (const wp of g.waypoints) {
        assertClear(wp.x, wp.z, GUARD_RADIUS, `guard ${g.id} wp`);
      }
    }
  });

  it('runs a 12-second headless patrol simulation cleanly with zero NaNs', () => {
    const colliders = extractCompoundColliders(compound);
    const navGrids = buildCompoundNavGrids(compound, colliders, GUARD_RADIUS);
    const gm = createGuardManager(compound, colliders, navGrids);
    const player = { x: -28.8, y: 0, z: 9.5, floor: 0 as FloorLevel, crouched: true, moving: false, alive: true };
    for (let i = 0; i < 120; i++) {
      gm.update(0.1, player);
    }
    for (const g of gm.guards) {
      expect(Number.isFinite(g.x) && Number.isFinite(g.z)).toBe(true);
    }
  });

  it('opens the Service Hatch breach without requiring any tool', () => {
    const colliders = extractCompoundColliders(compound);
    const bm = createBreachManager(compound, colliders);
    const prompt = bm.findInteractableBreach(-26.8, 9.5, 0, { hasWireCutters: false, hasLighter: false });
    expect(prompt?.kind).toBe('hatch');
    expect(prompt?.actionable).toBe(true);
    expect(bm.triggerHatchOpen('breach-service-hatch')).toBe(true);
    expect(colliders.find((c) => c.id === 'wall-service-hatch')?.active).toBe(false);
  });

  it('drives the full Mission 5 confrontation, silence, burn, and ending blackout state machine', () => {
    const m5 = createMission5Controller(compound);
    expect(m5.active).toBe(true);
    expect(m5.phase).toBe('stealth');
    expect(m5.getAudioPhase()).toBe('stealth');

    expect(m5.onPlayerPosition(22.0, -5.5).enteredVossOffice).toBe(true);
    expect(m5.phase).toBe('voss_confrontation');
    expect(m5.getAudioPhase()).toBe('voss');

    expect(m5.onVossEliminated()).toBe(true);
    expect(m5.phase).toBe('voss_silence');
    expect(m5.update(VOSS_SILENCE_SEC + 0.05).pivotDialogueReady).toBe(true);
    expect(m5.phase).toBe('burn_objective');
    expect(m5.getAudioPhase()).toBe('voss');

    expect(m5.triggerBurn()).toBe(true);
    expect(m5.phase).toBe('burn_escape');
    expect(m5.getAudioPhase()).toBe('escape');

    expect(m5.startEnding()).toBe(true);
    expect(m5.phase).toBe('ending_blackout');
    expect(m5.update(ENDING_BLACKOUT_SEC + 0.05).endingFinished).toBe(true);
    expect(m5.phase).toBe('done');
  });

  it('builds corporate highrise scene and zero-recompile fire VFX cleanly in headless Node', () => {
    const built = buildCompoundScene(compound);
    const skyline = built.root.getObjectByName('skyline-towers');
    expect(skyline).toBeDefined();
    expect(skyline!.children.length).toBe(2);
    for (const child of skyline!.children) {
      expect(child).toBeInstanceOf(THREE.InstancedMesh);
    }

    const glassBars = built.root.getObjectByName('glass-frame-bars');
    expect(glassBars).toBeInstanceOf(THREE.InstancedMesh);

    const lobbyZone = built.root.getObjectByName('ground-zone-gz-lobby') as THREE.Mesh | undefined;
    expect(lobbyZone).toBeDefined();
    expect((lobbyZone!.material as THREE.Material).transparent).toBe(false);

    built.root.traverse((o) => {
      if (o instanceof THREE.SpotLight) {
        expect(o.castShadow).toBe(false);
      }
    });

    expect(built.root.getObjectByName('decals-root')?.children.length).toBe(0);
    built.dispose();

    const fire = createFireEscapeVfx(compound);
    expect(fire.root.visible).toBe(true);
    const lights: THREE.PointLight[] = [];
    fire.root.traverse((o) => {
      if (o instanceof THREE.PointLight) lights.push(o);
    });
    expect(lights.length).toBe(1);
    for (const l of lights) {
      expect(l.visible).toBe(true);
      expect(l.intensity).toBe(0);
    }
    fire.setActive(true);
    fire.update(1.0, 0.5);
    expect(lights[0].intensity).toBeGreaterThan(0);
    fire.dispose();
  });
});
