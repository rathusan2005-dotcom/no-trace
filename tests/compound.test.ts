import { describe, expect, it } from 'vitest';
import dockyardRaw from '../src/compounds/dockyard.json';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardRaw as unknown as CompoundData;

describe('dockyard.json compound integrity', () => {
  it('defines valid positive bounds and spawn inside bounds', () => {
    expect(dockyard.id).toBe('dockyard');
    expect(dockyard.name).toBe('The Dockyard');
    expect(dockyard.bounds.maxX).toBeGreaterThan(dockyard.bounds.minX);
    expect(dockyard.bounds.maxZ).toBeGreaterThan(dockyard.bounds.minZ);
    expect(dockyard.spawn.x).toBeGreaterThan(dockyard.bounds.minX);
    expect(dockyard.spawn.x).toBeLessThan(dockyard.bounds.maxX);
    expect(dockyard.spawn.z).toBeGreaterThan(dockyard.bounds.minZ);
    expect(dockyard.spawn.z).toBeLessThan(dockyard.bounds.maxZ);
    expect(dockyard.spawn.floor).toBe(0);
  });

  it('spawn point does not overlap any ground-floor wall or solid prop', () => {
    const pad = 0.5;
    const sx = dockyard.spawn.x;
    const sz = dockyard.spawn.z;

    for (const wall of dockyard.walls) {
      if (wall.floor === 1) continue;
      const halfW = wall.width / 2 + pad;
      const halfD = wall.depth / 2 + pad;
      const overlaps =
        sx > wall.x - halfW &&
        sx < wall.x + halfW &&
        sz > wall.z - halfD &&
        sz < wall.z + halfD;
      expect(overlaps, `spawn overlaps wall ${wall.id}`).toBe(false);
    }

    for (const prop of dockyard.props) {
      if (prop.solid === false || prop.floor === 1) continue;
      const halfW = prop.width / 2 + pad;
      const halfD = prop.depth / 2 + pad;
      const overlaps =
        sx > prop.x - halfW &&
        sx < prop.x + halfW &&
        sz > prop.z - halfD &&
        sz < prop.z + halfD;
      expect(overlaps, `spawn overlaps prop ${prop.id}`).toBe(false);
    }
  });

  it('has at least two perimeter fence openings along the south perimeter', () => {
    const southFenceWalls = dockyard.walls
      .filter((w) => w.id.startsWith('fence-south'))
      .sort((a, b) => a.x - b.x);
    expect(southFenceWalls.length).toBeGreaterThanOrEqual(3);

    let openings = 0;
    for (let i = 0; i < southFenceWalls.length - 1; i++) {
      const rightEdge = southFenceWalls[i].x + southFenceWalls[i].width / 2;
      const nextLeftEdge = southFenceWalls[i + 1].x - southFenceWalls[i + 1].width / 2;
      if (nextLeftEdge - rightEdge >= 2.5) {
        openings += 1;
      }
    }
    expect(openings).toBeGreaterThanOrEqual(2);
  });

  it('includes a 2-floor warehouse with roof, upper floor slab, and interior ramp from 0 to 3.5', () => {
    const warehouse = dockyard.buildings.find((b) => b.id === 'warehouse');
    expect(warehouse).toBeDefined();
    expect(warehouse?.upperFloorY).toBe(3.5);
    expect(warehouse?.roofY).toBe(7);

    const roofSlabs = dockyard.slabs.filter(
      (s) => s.buildingId === 'warehouse' && s.cutawayLayer === 'roof',
    );
    const upperSlabs = dockyard.slabs.filter(
      (s) => s.buildingId === 'warehouse' && s.cutawayLayer === 'upperFloor',
    );
    expect(roofSlabs.length).toBeGreaterThanOrEqual(1);
    expect(upperSlabs.length).toBeGreaterThanOrEqual(1);

    const warehouseRamp = dockyard.ramps.find((r) => r.buildingId === 'warehouse');
    expect(warehouseRamp).toBeDefined();
    expect(warehouseRamp?.startY).toBe(0);
    expect(warehouseRamp?.endY).toBe(3.5);
  });

  it('includes sodium floodlights, crimson security-room lighting, and BETA 2-3 schema fields', () => {
    expect(dockyard.lights.some((l) => l.kind === 'sodium')).toBe(true);
    expect(dockyard.lights.some((l) => l.kind === 'crimson')).toBe(true);
    expect(Array.isArray(dockyard.guards)).toBe(true);
    expect(Array.isArray(dockyard.cameras)).toBe(true);
    expect(Array.isArray(dockyard.hidingSpots)).toBe(true);
    expect(Array.isArray(dockyard.terminalLinks)).toBe(true);
    expect(dockyard.extraction).not.toBeNull();
  });

  it('has no upper-floor railing overhanging the interior warehouse ramp exit', () => {
    const ramp = dockyard.ramps.find((r) => r.id === 'wh-interior-ramp');
    expect(ramp).toBeDefined();
    const exitZ = ramp!.minZ;

    const upperRailings = dockyard.walls.filter((w) => w.floor === 1 && w.isRailing);
    for (const rail of upperRailings) {
      const rMinX = rail.x - rail.width / 2;
      const rMaxX = rail.x + rail.width / 2;
      const rMinZ = rail.z - rail.depth / 2;
      const rMaxZ = rail.z + rail.depth / 2;
      const overlapsZ = exitZ >= rMinZ - 0.15 && exitZ <= rMaxZ + 0.15;
      const overlapsX = rMaxX > ramp!.minX + 0.05 && rMinX < ramp!.maxX - 0.05;
      expect(
        overlapsX && overlapsZ,
        `railing ${rail.id} blocks ramp exit (${ramp!.minX}..${ramp!.maxX} at z=${exitZ})`,
      ).toBe(false);
    }
  });
});
