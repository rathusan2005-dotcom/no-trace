import { describe, expect, it } from 'vitest';
import smugglersRaw from '../src/compounds/smugglers-haven.json';
import { isUnderOverheadSpan } from '../src/game/cutaway';
import { createGuardManager } from '../src/game/guards';
import { buildFloorNavGrid, buildCompoundNavGrids } from '../src/game/navGrid';
import { createObjectiveController } from '../src/game/objectives';
import { extractCompoundColliders } from '../src/game/collision';
import type { CompoundData } from '../src/types/compound';

const compound = smugglersRaw as unknown as CompoundData;

describe('smugglers-haven.json integrity, reachability & gameplay invariants', () => {
  it('defines all 7 enterable buildings with valid non-overlapping footprints, roofs, candles, and hiding spots', () => {
    expect(compound.id).toBe('smugglers-haven');
    expect(compound.name).toBe("Smuggler's Haven");
    expect(compound.bounds.maxX - compound.bounds.minX).toBe(92);
    expect(compound.bounds.maxZ - compound.bounds.minZ).toBe(68);
    expect(compound.buildings.length).toBe(7);

    const ids = compound.buildings.map((b) => b.id);
    for (const req of [
      'gatehouse',
      'tenement',
      'chapel',
      'security-hub',
      'workshop',
      'container-bridge',
      'main-warehouse',
    ]) {
      expect(ids).toContain(req);
    }

    // No overlapping building footprints
    for (let i = 0; i < compound.buildings.length; i++) {
      for (let j = i + 1; j < compound.buildings.length; j++) {
        const a = compound.buildings[i].footprint;
        const b = compound.buildings[j].footprint;
        const overlapX = a.minX < b.maxX && a.maxX > b.minX;
        const overlapZ = a.minZ < b.maxZ && a.maxZ > b.minZ;
        expect(
          overlapX && overlapZ,
          `buildings ${compound.buildings[i].id} and ${compound.buildings[j].id} overlap`,
        ).toBe(false);
      }
    }

    const chapel = compound.buildings.find((b) => b.id === 'chapel')!;
    expect(chapel.darkInterior).toBe(true);
    expect(
      compound.lights.filter((l) => l.kind === 'candle' && l.buildingId === 'chapel').length,
    ).toBeGreaterThanOrEqual(4);
    expect(
      compound.slabs.some((s) => s.buildingId === 'chapel' && s.roofProfile === 'gable'),
    ).toBe(true);
    expect(
      compound.slabs.some((s) => s.buildingId === 'workshop' && s.roofProfile === 'shed'),
    ).toBe(true);

    // Visual-only upper crowns produce zero colliders
    const crownIds = new Set(
      compound.walls.filter((w) => w.solid === false).map((w) => w.id),
    );
    expect(crownIds.size).toBeGreaterThanOrEqual(4);
    const cols = extractCompoundColliders(compound);
    for (const col of cols) {
      expect(crownIds.has(col.id)).toBe(false);
    }

    // >= 10 Hiding Spots covering all 4 types
    expect(compound.hidingSpots.length).toBeGreaterThanOrEqual(10);
    const spotPropKinds = new Set(
      compound.hidingSpots.map(
        (h) => compound.props.find((p) => p.id === h.propId)?.kind,
      ),
    );
    expect(spotPropKinds.has('confessional')).toBe(true);
    expect(spotPropKinds.has('woodenWardrobe')).toBe(true);
    expect(spotPropKinds.has('dumpster')).toBe(true);
    expect(spotPropKinds.has('locker')).toBe(true);
  });

  it('connects all key Floor 0 locations and isolates Security Hub behind the Abandoned Chapel', () => {
    const grids = buildCompoundNavGrids(compound);
    const start = { x: compound.spawn.x, z: compound.spawn.z };

    const targets = [
      { name: 'gatehouse', pt: { x: -34, z: 22 } },
      { name: 'courtyard', pt: { x: -16, z: 21 } },
      { name: 'workshop', pt: { x: 2, z: 21 } },
      { name: 'tenement', pt: { x: -33, z: 4 } },
      { name: 'chapel', pt: { x: -31, z: -20 } },
      { name: 'security-hub', pt: { x: -6, z: -21 } },
      { name: 'container-archway', pt: { x: 1, z: 0.5 } },
      { name: 'warehouse-ground', pt: { x: 22, z: 2 } },
      { name: 'pier-extract', pt: { x: 35.5, z: 27.5 } },
    ];

    for (const t of targets) {
      const path = grids[0].findPath(start, t.pt);
      expect(path, `Floor 0 path missing from spawn to ${t.name}`).not.toBeNull();
    }

    // Proof that blocking the Chapel footprint isolates Security Hub on Floor 0
    const blockedCols = [
      ...extractCompoundColliders(compound),
      {
        id: 'chapel-cut-blocker',
        minX: -41,
        maxX: -21,
        minZ: -30,
        maxZ: -12,
        floor: 0 as const,
        height: 3.5,
      },
    ];
    const cutGrid = buildFloorNavGrid(compound, 0, blockedCols);
    expect(cutGrid.findPath(start, { x: -6, z: -21 })).toBeNull();
  });

  it('connects both Floor 1 elevated bridge routes seamlessly into Main Warehouse 2F', () => {
    const grids = buildCompoundNavGrids(compound);
    // Mid route: Tenement 2F -> Makeshift Plank Bridge -> Container Bridge -> Mid Catwalk -> Warehouse 2F
    const midBridgePath = grids[1].findPath(
      { x: -26.5, z: -1.5 },
      { x: 16, z: 0.5 },
    );
    expect(midBridgePath, 'Tenement -> Makeshift Bridge -> Warehouse 2F broken').not.toBeNull();

    // North route: Security Hub 2F -> North Steel Catwalk -> Warehouse 2F North
    const northBridgePath = grids[1].findPath(
      { x: 2.5, z: -20.5 },
      { x: 16, z: -20.5 },
    );
    expect(northBridgePath, 'Security Hub -> North Catwalk -> Warehouse 2F broken').not.toBeNull();

    // Walk-under fade triggers underneath all 3 always-visible overhead spans
    const plankBridge = compound.slabs.find((s) => s.id === 'bridge-makeshift-plank')!;
    const containerDeck = compound.slabs.find((s) => s.id === 'cb-upper-deck')!;
    const northCatwalk = compound.slabs.find((s) => s.id === 'bridge-north-catwalk')!;
    expect(plankBridge.cutawayLayer).toBe('always');
    expect(containerDeck.cutawayLayer).toBe('always');
    expect(northCatwalk.cutawayLayer).toBe('always');
    expect(isUnderOverheadSpan(-14, 0.5, 0, plankBridge)).toBe(true);
    expect(isUnderOverheadSpan(1, 0.5, 0, containerDeck)).toBe(true);
    expect(isUnderOverheadSpan(8, -20.5, 0, northCatwalk)).toBe(true);
  });

  it('supports valid walkable patrolVariants across all 13 guards and patrols cleanly for 12s', () => {
    expect(compound.guards.length).toBe(13);
    expect(compound.guards.filter((g) => g.role === 'radio').length).toBe(2);
    expect(compound.loadout?.empDarts).toBe(1);
    expect(compound.loadout?.smokeCanisters).toBe(2);
    const grids = buildCompoundNavGrids(compound);

    for (const g of compound.guards) {
      const grid = grids[g.floor];
      expect(grid.isWalkableWorld(g.x, g.z), `guard ${g.id} spawn blocked`).toBe(true);
      const allRoutes = [g.waypoints, ...(g.patrolVariants ?? [])];
      for (const route of allRoutes) {
        for (const wp of route) {
          expect(
            grid.isWalkableWorld(wp.x, wp.z),
            `guard ${g.id} waypoint (${wp.x}, ${wp.z}) on floor ${g.floor} blocked`,
          ).toBe(true);
          expect(
            grid.findPath(route[0], wp),
            `guard ${g.id} cannot path from (${route[0].x},${route[0].z}) to (${wp.x},${wp.z})`,
          ).not.toBeNull();
        }
      }
    }

    const mgr = createGuardManager(compound);
    mgr.reset(() => 0.1);
    const sec1 = mgr.getSecurityGuard()!;
    const secPos = { x: sec1.x, z: sec1.z };
    const startPositions = mgr.guards.map((g) => ({ id: g.id, x: g.x, z: g.z }));
    const maxDist = new Map<string, number>();

    const idlePlayer = {
      x: compound.spawn.x,
      y: 0,
      z: compound.spawn.z,
      floor: 0 as const,
      crouched: false,
      moving: false,
      alive: true,
    };

    for (let tick = 0; tick < 240; tick++) {
      const res = mgr.update(0.05, idlePlayer);
      expect(res.highestState).toBe('Patrol');
      for (let i = 0; i < mgr.guards.length; i++) {
        const g = mgr.guards[i];
        expect(g.x).toBeGreaterThan(compound.bounds.minX);
        expect(g.x).toBeLessThan(compound.bounds.maxX);
        expect(g.z).toBeGreaterThan(compound.bounds.minZ);
        expect(g.z).toBeLessThan(compound.bounds.maxZ);
        const d = Math.hypot(g.x - startPositions[i].x, g.z - startPositions[i].z);
        maxDist.set(g.id, Math.max(maxDist.get(g.id) ?? 0, d));
      }
    }

    for (const g of mgr.guards) {
      if (g.waypoints.length > 1) {
        expect(maxDist.get(g.id) ?? 0, `guard ${g.id} stalled`).toBeGreaterThan(1.5);
      }
    }

    // Security guard stays stationary across random resets
    mgr.reset(() => 0.99);
    const sec2 = mgr.getSecurityGuard()!;
    expect(sec2.x).toBeCloseTo(secPos.x, 3);
    expect(sec2.z).toBeCloseTo(secPos.z, 3);
  });

  it('wires Security Terminal, Workshop shortcut key, and 3-guard Keyholder pool independently', () => {
    const gm = createGuardManager(compound);
    const obj = createObjectiveController(compound);
    const candidates = compound.guards
      .filter((g) => g.keyholderCandidate)
      .map((g) => g.id);
    expect(candidates.length).toBe(3);

    const picked = obj.reset(gm.guards, () => 0.5)!;
    expect(candidates).toContain(picked);

    // Terminal links all 6 cameras and unlocks Rear Dock
    const hubTerm = compound.terminalLinks.find((t) => t.id === 'term-hub')!;
    expect(hubTerm.cameraIds.length).toBe(6);
    expect(hubTerm.doorIds).toContain('door-rear-dock');

    // Neutralizing Keyholder unlocks ONLY 2F Vault Office
    const khUnlock = obj.onGuardNeutralized(picked);
    expect(khUnlock.doorIds).toEqual(['door-vault-office']);
    expect(obj.isDoorUnlocked('door-vault-office')).toBe(true);
    expect(obj.isDoorUnlocked('door-rear-dock')).toBe(false);

    // Workshop shortcut key unlocks Rear Dock
    const keyRes = obj.pickupKey('key-dock-shortcut');
    expect(keyRes.pickedUp).toBe(true);
    expect(obj.isDoorUnlocked('door-rear-dock')).toBe(true);
  });
});
