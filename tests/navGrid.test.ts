import { describe, expect, it } from 'vitest';
import dockyardRaw from '../src/compounds/dockyard.json';
import smugglersRaw from '../src/compounds/smugglers-haven.json';
import { buildCompoundNavGrids } from '../src/game/navGrid';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardRaw as unknown as CompoundData;
const smugglers = smugglersRaw as unknown as CompoundData;

function pathLength(start: { x: number; z: number }, pts: { x: number; z: number }[]): number {
  let total = 0;
  let prev = start;
  for (const p of pts) {
    total += Math.hypot(p.x - prev.x, p.z - prev.z);
    prev = p;
  }
  return total;
}

describe('navGrid per-floor 2D A* pathfinding', () => {
  const grids = buildCompoundNavGrids(dockyard);

  it('routes around shipping containers in The Dockyard ground yard without clipping walls', () => {
    // South of container-mid-south -> north of container-mid-south
    const start = { x: -7.5, z: 14.5 };
    const goal = { x: -7.5, z: 7.5 };
    const path = grids[0].findPath(start, goal);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThanOrEqual(2);
    // Every intermediate waypoint must be walkable
    for (const pt of path!) {
      expect(grids[0].isWalkableWorld(pt.x, pt.z)).toBe(true);
    }
    // Must route around the container (length > straight-line 7m)
    expect(pathLength(start, path!)).toBeGreaterThan(7.5);
  });

  it('routes from exterior yard through Warehouse 04 bay doorway into ground interior', () => {
    const start = { x: 8.5, z: 9.5 };
    const goal = { x: 10.5, z: -6.5 };
    const path = grids[0].findPath(start, goal);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThanOrEqual(1);
    expect(path![path!.length - 1].x).toBeCloseTo(goal.x, 1);
    expect(path![path!.length - 1].z).toBeCloseTo(goal.z, 1);
  });

  it('keeps Floor 1 navigation strictly on walkable 2F slabs and routes around office partitions', () => {
    // Outside warehouse on floor 1 must not be walkable
    expect(grids[1].isWalkableWorld(-10, 0)).toBe(false);
    // Inside atrium drop (x=7, z=-6) on floor 1 must not be walkable
    expect(grids[1].isWalkableWorld(7, -6)).toBe(false);

    // Mezzanine -> inside 2F office around partition
    const start = { x: 6.5, z: -14.7 };
    const goal = { x: 16.5, z: -6.8 };
    const path = grids[1].findPath(start, goal);
    expect(path).not.toBeNull();
    for (const pt of path!) {
      expect(grids[1].isWalkableWorld(pt.x, pt.z)).toBe(true);
    }
  });

  it('matches Dijkstra (h=0) optimality across sample routes (A* admissibility check)', () => {
    const pairs: [{ x: number; z: number }, { x: number; z: number }][] = [
      [{ x: -13.5, z: 15.0 }, { x: -1.0, z: 8.2 }],
      [{ x: -16.2, z: -8.0 }, { x: -0.8, z: -6.5 }],
      [{ x: 8.5, z: 10.5 }, { x: 5.6, z: -2.5 }],
      [{ x: -14.0, z: 15.0 }, { x: 14.2, z: 0.2 }],
    ];

    for (const [a, b] of pairs) {
      const astar = grids[0].findPath(a, b, { heuristicWeight: 1 });
      const dijkstra = grids[0].findPath(a, b, { heuristicWeight: 0 });
      expect(astar).not.toBeNull();
      expect(dijkstra).not.toBeNull();
      // Smoothed A* length should closely match smoothed Dijkstra length (within small tie-breaking tolerance)
      const lenA = pathLength(a, astar!);
      const lenD = pathLength(a, dijkstra!);
      expect(Math.abs(lenA - lenD)).toBeLessThan(0.6);
    }
  });

  it('finds cross-floor ramp portal paths on The Dockyard (0 -> 1 and 1 -> 0)', () => {
    expect(grids.ramps.length).toBe(1);
    const up = grids.findCrossFloorPath(
      { x: 8.5, z: 9.5, floor: 0 },
      { x: 12.6, z: -14.7, floor: 1 },
    );
    expect(up).not.toBeNull();
    expect(up!.some((wp) => wp.rampId === 'wh-interior-ramp')).toBe(true);
    expect(up![up!.length - 1].floor).toBe(1);

    const down = grids.findCrossFloorPath(
      { x: 12.6, z: -14.7, floor: 1 },
      { x: 8.5, z: 9.5, floor: 0 },
    );
    expect(down).not.toBeNull();
    expect(down!.some((wp) => wp.rampId === 'wh-interior-ramp')).toBe(true);
    expect(down![down!.length - 1].floor).toBe(0);
  });

  it('finds cross-floor ramp portal paths on Smugglers Haven across all 3 ramps', () => {
    const sGrids = buildCompoundNavGrids(smugglers);
    expect(sGrids.ramps.length).toBe(3);

    // Tenement 0 -> Tenement 2F via tenement-ramp
    const tenUp = sGrids.findCrossFloorPath(
      { x: -34, z: 7.5, floor: 0 },
      { x: -35.5, z: 7, floor: 1 },
    );
    expect(tenUp).not.toBeNull();
    expect(tenUp!.some((wp) => wp.rampId === 'tenement-ramp')).toBe(true);

    // Security Hub 0 -> hub-ramp -> North Catwalk -> Main Warehouse 2F
    const hubToWh = sGrids.findCrossFloorPath(
      { x: -5.5, z: -22.2, floor: 0 },
      { x: 18, z: -20.5, floor: 1 },
    );
    expect(hubToWh).not.toBeNull();
    expect(hubToWh!.some((wp) => wp.rampId === 'hub-ramp')).toBe(true);

    // Main Warehouse 0 -> Main Warehouse 2F via warehouse-ramp
    const whUp = sGrids.findCrossFloorPath(
      { x: 17.5, z: 2, floor: 0 },
      { x: 18, z: -20.5, floor: 1 },
    );
    expect(whUp).not.toBeNull();
    expect(whUp!.some((wp) => wp.rampId === 'warehouse-ramp')).toBe(true);
  });
});
