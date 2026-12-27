import { describe, expect, it } from 'vitest';
import saltgateRaw from '../src/compounds/saltgate-annex.json';
import { extractCompoundColliders } from '../src/game/collision';
import { createGuardManager } from '../src/game/guards';
import { buildCompoundNavGrids, buildFloorNavGrid } from '../src/game/navGrid';
import { createSearchlightManager } from '../src/game/searchlights';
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
    expect(compound.objectives?.map((o) => o.id).sort()).toEqual(['obj-dockyard', 'obj-erased']);
    expect(compound.mercyNpc).toBeDefined();
    expect(compound.checkpoint?.triggerToolId).toBe('tool-signature-9mm');
    expect(compound.tools?.length).toBe(7);
    expect(compound.breaches?.length).toBe(3);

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
      const sRes = sl.update(0.05, {
        x: sp.x,
        z: sp.z,
        floor: sp.floor,
        alive: true,
        crouched: false,
      });
      if (gRes.anySpotted || gRes.shots.length > 0 || sRes.highestDetection > 0) {
        const who = gm.guards
          .filter((g) => g.canSeePlayer || g.state !== 'Patrol')
          .map((g) => `${g.id}(${g.x.toFixed(1)},${g.z.toFixed(1)},${g.state})`);
        throw new Error(
          `Detected at t=${((i + 1) * 0.05).toFixed(2)}s! guards=${who.join(',')} sl=${sRes.highestDetection}`,
        );
      }
    }
  });
});
