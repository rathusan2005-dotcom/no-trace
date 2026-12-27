import { describe, expect, it } from 'vitest';
import saltgateRaw from '../src/compounds/saltgate-annex.json';
import { extractCompoundColliders, resolveCircleAABBs } from '../src/game/collision';
import { createGuardManager } from '../src/game/guards';
import { buildCompoundNavGrids, buildFloorNavGrid } from '../src/game/navGrid';
import { createObjectiveController } from '../src/game/objectives';
import { createSearchlightManager } from '../src/game/searchlights';
import { computeVisionConeSamples } from '../src/game/visibility';
import type { CompoundData } from '../src/types/compound';

const compound = saltgateRaw as unknown as CompoundData;

describe('saltgate-annex.json integrity, reachability & gameplay invariants', () => {
  it('defines alpine snow theme, 1 HP unarmed start, 7 non-overlapping buildings, >=180 props, finite coords, and all M3 mechanics', () => {
    expect(compound.id).toBe('saltgate-annex');
    expect(compound.theme).toBe('alpineSnow');
    expect(compound.startingHp).toBe(1);
    expect(compound.startsHunched).toBe(true);
    expect(compound.loadout).toEqual({
      startsUnarmed: true,
      empDarts: 0,
      smokeCanisters: 0,
    });
    expect(compound.extractionSummaryOverride?.statusLabel).toBe('UNLISTED');
    expect(compound.bounds.maxX - compound.bounds.minX).toBe(96);
    expect(compound.bounds.maxZ - compound.bounds.minZ).toBe(84);
    expect(compound.buildings.length).toBe(7);

    // Every wall, prop, and guard coordinate must be strictly finite numbers
    for (const w of compound.walls) {
      expect(Number.isFinite(w.x) && Number.isFinite(w.z), `non-finite wall ${w.id}`).toBe(true);
    }
    for (const p of compound.props) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.z), `non-finite prop ${p.id}`).toBe(true);
    }
    for (const g of compound.guards) {
      expect(Number.isFinite(g.x) && Number.isFinite(g.z), `non-finite guard ${g.id}`).toBe(true);
    }

    // Non-overlapping footprints
    for (let i = 0; i < compound.buildings.length; i++) {
      for (let j = i + 1; j < compound.buildings.length; j++) {
        const a = compound.buildings[i].footprint;
        const b = compound.buildings[j].footprint;
        const overlapX = a.minX < b.maxX && a.maxX > b.minX;
        const overlapZ = a.minZ < b.maxZ && a.maxZ > b.minZ;
        expect(
          overlapX && overlapZ,
          `${compound.buildings[i].id} overlaps ${compound.buildings[j].id}`,
        ).toBe(false);
      }
    }

    expect(compound.props.length).toBeGreaterThanOrEqual(180);
    expect(compound.hidingSpots.length).toBeGreaterThanOrEqual(10);
    expect(compound.loreItems?.length).toBe(5);
    expect(compound.overheardDialogues?.length).toBeGreaterThanOrEqual(2);
    expect(compound.searchlights?.length).toBe(2);
    expect(compound.acousticMaskZones?.length).toBe(1);
    expect(compound.objectives?.map((o) => o.id).sort()).toEqual([
      'obj-dockyard',
      'obj-erased',
      'obj-signature-9mm',
    ]);
    expect(compound.mercyNpc).toBeDefined();
    expect(compound.checkpoint?.triggerToolId).toBe('tool-signature-9mm');
    expect(compound.tools?.length).toBe(7);
    expect(compound.breaches?.length).toBe(3);

    // Every breaker lightId must exist in compound.lights
    const lightIds = new Set(compound.lights.map((l) => l.id));
    for (const brk of compound.breakers ?? []) {
      for (const lid of brk.lightIds) {
        expect(lightIds.has(lid), `breaker ${brk.id} references missing light ${lid}`).toBe(true);
      }
    }

    // Two live Firing Range guards practicing on realistic >=10m West->East lanes
    const shooters = compound.guards.filter((g) => g.firingRangeTarget !== undefined);
    expect(shooters.length).toBe(2);
    for (const s of shooters) {
      const dist = Math.hypot(s.firingRangeTarget!.x - s.x, s.firingRangeTarget!.z - s.z);
      expect(dist, `${s.id} lane too short`).toBeGreaterThanOrEqual(10);
    }

    // Snowcat extraction requires all 3 objectives (including Signature 9MM) and works unobstructed
    const objCtrl = createObjectiveController(compound);
    objCtrl.markObjectiveSecured('obj-dockyard');
    objCtrl.markObjectiveSecured('obj-erased');
    expect(objCtrl.checkExtraction(0.4, -38.2, 0)).toBe(false);
    objCtrl.markObjectiveSecured('obj-signature-9mm');
    expect(objCtrl.checkExtraction(0.4, -38.2, 0)).toBe(true);

    // Direct floor-0 walk from outer gate straight to Snowcat boarding apron must be clear
    const baseCols = extractCompoundColliders(compound).map((c) =>
      c.id === 'door-outer-gate' ? { ...c, active: false } : c,
    );
    for (let z = -34.0; z >= -38.2; z -= 0.4) {
      const r = resolveCircleAABBs(0.4, z, 0.42, baseCols, 0);
      expect(Math.hypot(r.x - 0.4, r.z - z), `blocked approaching snowcat at z=${z}`).toBeLessThan(0.05);
    }

    // 3 unarmed Zone 1 orderlies (dropsWeapon: false) + at least 1 Radio Officer
    const unarmed = compound.guards.filter((g) => g.unarmed && g.dropsWeapon === false);
    expect(unarmed.length).toBe(3);
    expect(compound.guards.some((g) => g.role === 'radio')).toBe(true);
  });

  it('connects spawn to all key Zone 1/2/3 points and allows crossing Inner Fence via all 3 breach routes', () => {
    const baseCols = extractCompoundColliders(compound);
    const grids = buildCompoundNavGrids(compound, baseCols);
    const start = { x: compound.spawn.x, z: compound.spawn.z };

    for (const [name, pt] of [
      ['mess-hall', { x: 16, z: 26 }],
      ['central-yard', { x: 0, z: 12 }],
      ['war-room', { x: -29, z: 7 }],
      ['personnel-admin', { x: 29, z: 7 }],
      ['main-gate-to-upper', { x: 0, z: -14 }],
      ['armory', { x: -28, z: -17 }],
      ['weapons-lab', { x: 30, z: -17 }],
    ] as const) {
      expect(grids[0].findPath(start, pt), `path missing from spawn to ${name}`).not.toBeNull();
    }

    // Cross-floor reachability up onto Gatehouse Overpass Floor 1
    const f1Path = grids.findCrossFloorPath(
      { x: -13, z: -18, floor: 0 },
      { x: 0, z: -30.5, floor: 1 },
    );
    expect(f1Path, 'ramp path missing to Gatehouse Overpass Floor 1').not.toBeNull();

    // Opening outer gate reaches extraction snowcat
    const unlockedCols = baseCols.map((c) =>
      c.id === 'door-outer-gate' ? { ...c, active: false } : c,
    );
    const unlockedGrid = buildFloorNavGrid(compound, 0, unlockedCols);
    expect(unlockedGrid.findPath({ x: 0, z: -20 }, compound.extraction!)).not.toBeNull();

    // Block Main Gate artificially -> verify Wire Cut breach & Propane breach each unlock Zone 3!
    const gateBlock = {
      id: 'test-gate-block',
      minX: -5,
      maxX: 5,
      minZ: -4.5,
      maxZ: -3.5,
      floor: 0 as const,
      height: 3.0,
      active: true,
    };
    const sealedCols = [...baseCols, gateBlock];
    const sealedGrid = buildFloorNavGrid(compound, 0, sealedCols);
    expect(sealedGrid.findPath({ x: 0, z: 12 }, { x: 0, z: -14 })).toBeNull();

    const wireOpenCols = sealedCols.map((c) =>
      c.id === 'wall-inner-wire-gap' ? { ...c, active: false } : c,
    );
    expect(
      buildFloorNavGrid(compound, 0, wireOpenCols).findPath({ x: 0, z: 12 }, { x: 0, z: -14 }),
      'wireCut breach should unlock Zone 3',
    ).not.toBeNull();

    const propaneOpenCols = sealedCols.map((c) =>
      c.id === 'wall-inner-propane-gap' ? { ...c, active: false } : c,
    );
    expect(
      buildFloorNavGrid(compound, 0, propaneOpenCols).findPath({ x: 0, z: 12 }, { x: 0, z: -14 }),
      'propane breach should unlock Zone 3',
    ).not.toBeNull();
  });

  it('keeps Ghost safely undetected at spawn while standing still for 4 seconds', () => {
    const cols = extractCompoundColliders(compound);
    const gm = createGuardManager(compound, cols);
    const sl = createSearchlightManager(compound, cols);
    const sp = compound.spawn;

    let practiceShotsSeen = 0;
    for (let i = 0; i < 80; i++) {
      const gRes = gm.update(0.05, {
        x: sp.x,
        y: 0,
        z: sp.z,
        floor: sp.floor,
        crouched: false,
        moving: false,
        alive: true,
      });
      const hostileShots = gRes.shots.filter((s) => !s.practice);
      practiceShotsSeen += gRes.shots.filter((s) => s.practice).length;
      const sRes = sl.update(0.05, {
        x: sp.x,
        z: sp.z,
        floor: sp.floor,
        alive: true,
        crouched: false,
      });
      if (gRes.anySpotted || hostileShots.length > 0 || sRes.highestDetection > 0) {
        const who = gm.guards
          .filter((g) => g.canSeePlayer || g.state !== 'Patrol')
          .map((g) => `${g.id}(${g.x.toFixed(1)},${g.z.toFixed(1)},${g.state})`);
        throw new Error(
          `Detected at t=${((i + 1) * 0.05).toFixed(2)}s! guards=${who.join(',')} sl=${sRes.highestDetection}`,
        );
      }
    }
    expect(practiceShotsSeen).toBeGreaterThanOrEqual(1);
  });

  it('keeps both Gatehouse Overpass stair landings open on Floor 1 and lets player reach term-gatehouse', () => {
    const cols = extractCompoundColliders(compound);
    const radius = 0.42;

    // Walk straight from top of west & east stairs onto the overpass deck without hitting any railing
    for (const stairX of [-12.6, 12.6]) {
      for (let z = -27.5; z >= -30.5; z -= 0.25) {
        const res = resolveCircleAABBs(stairX, z, radius, cols, 1);
        expect(
          Math.abs(res.x - stairX),
          `west/east stair X blocked at (${stairX}, ${z})`,
        ).toBeLessThan(0.05);
        expect(
          Math.abs(res.z - z),
          `stair entry Z blocked at (${stairX}, ${z})`,
        ).toBeLessThan(0.05);
      }
    }

    // Walk across the entire overpass from west landing through term-gatehouse to east landing
    for (let x = -12.6; x <= 12.6; x += 0.5) {
      const res = resolveCircleAABBs(x, -30.5, radius, cols, 1);
      expect(
        Math.hypot(res.x - x, res.z - -30.5),
        `overpass blocked at (${x}, -30.5)`,
      ).toBeLessThan(0.05);
    }

    // Floor-1 gatehouse terminal exists and is visible
    const term = compound.terminalLinks.find((t) => t.id === 'term-gatehouse');
    expect(term).toBeDefined();
    expect(term?.floor).toBe(1);
    const resTerm = resolveCircleAABBs(term!.x, term!.z, radius, cols, 1);
    expect(Math.hypot(resTerm.x - term!.x, resTerm.z - term!.z)).toBeLessThan(0.05);
  });

  it('keeps all 3 Saltgate cameras unobstructed with wide readable vision cones', () => {
    const cols = extractCompoundColliders(compound);
    for (const cam of compound.cameras) {
      const inside = cols.filter(
        (c) =>
          c.active !== false &&
          c.floor === cam.floor &&
          (c.height ?? 0) > 1.2 &&
          cam.x >= c.minX &&
          cam.x <= c.maxX &&
          cam.z >= c.minZ &&
          cam.z <= c.maxZ,
      );
      expect(
        inside.map((i) => i.id),
        `camera ${cam.id} embedded inside collider`,
      ).toEqual([]);

      const samples = computeVisionConeSamples(
        cam.x,
        cam.z,
        cam.yaw,
        (cam.fovDeg ?? 60) * (Math.PI / 180),
        cam.range ?? 12,
        18,
        cols,
        cam.floor ?? 0,
        'full',
      );
      const maxFrac = Math.max(...samples.map((s) => s.frac));
      const avgFrac = samples.reduce((a, s) => a + s.frac, 0) / samples.length;
      expect(maxFrac, `camera ${cam.id} maxFrac too short`).toBeGreaterThanOrEqual(0.65);
      expect(avgFrac, `camera ${cam.id} avgFrac too short`).toBeGreaterThanOrEqual(0.45);
    }
  });

  it('furnishes all 6 enclosed buildings (>=18 props) and Gatehouse Floor 1 (>=5 props) cleanly', () => {
    for (const b of compound.buildings) {
      const fp = b.footprint;
      const inside = compound.props.filter(
        (p) => p.x >= fp.minX && p.x <= fp.maxX && p.z >= fp.minZ && p.z <= fp.maxZ,
      );
      if (b.id === 'gatehouse') {
        expect(
          inside.filter((p) => p.floor === 1).length,
          'gatehouse should have >=5 floor-1 props',
        ).toBeGreaterThanOrEqual(5);
      } else {
        expect(inside.length, `${b.id} should have >=18 props`).toBeGreaterThanOrEqual(18);
      }
    }

    // Run 10s headless patrol with player far outside bounds to verify zero guards get trapped
    const cols = extractCompoundColliders(compound);
    const gm = createGuardManager(compound, cols);
    const starts = gm.guards.map((g) => ({ id: g.id, x: g.x, z: g.z }));
    const maxMoved = new Map<string, number>();
    for (let i = 0; i < 200; i++) {
      gm.update(0.05, {
        x: -1,
        y: 0,
        z: 32.8,
        floor: 0,
        crouched: false,
        moving: false,
        alive: false,
      });
      for (let j = 0; j < gm.guards.length; j++) {
        const g = gm.guards[j];
        const s = starts[j];
        const d = Math.hypot(g.x - s.x, g.z - s.z);
        if (d > (maxMoved.get(g.id) ?? 0)) maxMoved.set(g.id, d);
        expect(
          g.x >= compound.bounds.minX &&
            g.x <= compound.bounds.maxX &&
            g.z >= compound.bounds.minZ &&
            g.z <= compound.bounds.maxZ,
          `guard ${g.id} left bounds`,
        ).toBe(true);
      }
    }
    for (const g of gm.guards) {
      if (g.waypoints.length >= 2) {
        expect(maxMoved.get(g.id) ?? 0, `guard ${g.id} did not move on patrol`).toBeGreaterThan(0.5);
      }
    }
  });
});
