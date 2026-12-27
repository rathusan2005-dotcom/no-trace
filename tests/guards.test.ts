import { describe, expect, it } from 'vitest';
import dockyardRaw from '../src/compounds/dockyard.json';
import {
  AWARENESS_STAGE1,
  createGuardManager,
  FIRST_SHOT_TELEGRAPH_SEC,
} from '../src/game/guards';
import type { SmokeOccluder } from '../src/game/visibility';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardRaw as unknown as CompoundData;

function makeTestCompound(): CompoundData {
  return {
    id: 'test-yard',
    name: 'Test Yard',
    bounds: { minX: -15, maxX: 15, minZ: -15, maxZ: 15 },
    spawn: { x: 0, z: 10, floor: 0, yaw: Math.PI },
    buildings: [],
    walls: [],
    slabs: [],
    ramps: [],
    props: [
      {
        id: 'low-crate',
        kind: 'crate',
        x: 0,
        z: 3,
        width: 2.2,
        height: 1.3,
        depth: 1.2,
        color: '#664422',
        floor: 0,
        solid: true,
      },
    ],
    lights: [],
    guards: [
      {
        id: 'g1',
        x: 0,
        z: 0,
        floor: 0,
        yaw: 0, // Facing +Z
        waypoints: [{ x: 0, z: 0 }],
      },
      {
        id: 'g2',
        x: 8,
        z: 0,
        floor: 0,
        yaw: 0,
        waypoints: [{ x: 8, z: 0 }],
      },
    ],
    cameras: [],
    hidingSpots: [],
    terminalLinks: [],
    objective: null,
    extraction: null,
  };
}

describe('Guard AI 2-stage detection, low cover, footsteps, lure & Alert cooldown', () => {
  it('follows 2-stage detection: Patrol -> Suspicious -> Investigating -> Alert', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);
    const g1 = mgr.guards[0];

    expect(g1.state).toBe('Patrol');

    // Player stands at (0, 6) in front of g1 (over low crate at z=3, visible because standing)
    const standingPlayer = {
      x: 0,
      y: 0,
      z: 6,
      floor: 0 as const,
      crouched: false,
      moving: false,
      alive: true,
    };

    // Tiny glimpse (0.15s) -> still Patrol, not instant Alert!
    mgr.update(0.15, standingPlayer);
    expect(g1.state).toBe('Patrol');
    expect(g1.awareness).toBeGreaterThan(0);
    expect(g1.awareness).toBeLessThan(AWARENESS_STAGE1);

    // Continued exposure (~0.4s total) -> hits Stage 1 (Suspicious)
    for (let i = 0; i < 6; i++) mgr.update(0.05, standingPlayer);
    expect(g1.state).toBe('Suspicious');

    // Player ducks behind cover (crouches behind low crate at z=6)
    const hiddenPlayer = { ...standingPlayer, crouched: true };
    for (let i = 0; i < 12; i++) mgr.update(0.05, hiddenPlayer);
    expect(g1.state).toBe('Investigating');
    expect(g1.canSeePlayer).toBe(false);

    // Now expose standing again until Stage 2 (Alert) as guard closes in
    for (let i = 0; i < 60; i++) mgr.update(0.05, standingPlayer);
    expect(g1.state).toBe('Alert');
  });

  it('telegraphs shots in Alert and fires lethal shot while LOS holds', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);
    const g1 = mgr.guards[0];
    const exposed = {
      x: 0,
      y: 0,
      z: 5,
      floor: 0 as const,
      crouched: false,
      moving: false,
      alive: true,
    };

    // Drive to Alert and stop as soon as first shot fires
    let shots = 0;
    for (let i = 0; i < 60 && shots === 0; i++) {
      const res = mgr.update(0.05, exposed);
      shots += res.shots.length;
    }
    expect(g1.state).toBe('Alert');
    expect(shots).toBeGreaterThanOrEqual(1);
    expect(FIRST_SHOT_TELEGRAPH_SEC).toBeGreaterThan(0.2);

    // Gunshot noise should have pulled g2 (8m away, within 14m gunshot radius) out of Patrol
    const g2 = mgr.guards[1];
    expect(g2.state).not.toBe('Patrol');
  });

  it('cools down from Alert back to Patrol after losing LOS', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);
    const g1 = mgr.guards[0];

    const exposed = {
      x: 0,
      y: 0,
      z: 5,
      floor: 0 as const,
      crouched: false,
      moving: false,
      alive: true,
    };
    for (let i = 0; i < 35; i++) mgr.update(0.05, exposed);
    expect(g1.state).toBe('Alert');

    // Player slips far away out of sight
    const escaped = { ...exposed, x: -12, z: -12, crouched: true };
    for (let i = 0; i < 300; i++) {
      mgr.update(0.05, escaped);
    }
    expect(g1.state).toBe('Patrol');
  });

  it('detects standing footsteps behind guard, while crouched approach stays silent', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);
    const g1 = mgr.guards[0];

    // Crouched walking 2m behind g1 (g1 faces +Z, player at z=-2)
    const crouchedBehind = {
      x: 0,
      y: 0,
      z: -2.0,
      floor: 0 as const,
      crouched: true,
      moving: true,
      alive: true,
    };
    for (let i = 0; i < 20; i++) mgr.update(0.05, crouchedBehind);
    expect(g1.state).toBe('Patrol');
    expect(g1.awareness).toBe(0);

    // Standing walking 2m behind g1 -> triggers Suspicious turn
    const standingBehind = { ...crouchedBehind, crouched: false };
    for (let i = 0; i < 12; i++) mgr.update(0.05, standingBehind);
    expect(g1.state === 'Suspicious' || g1.state === 'Investigating').toBe(true);
  });

  it('hears sprinting footsteps from farther away (5m) than normal walking', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);
    const g1 = mgr.guards[0];

    // Normal standing walk 5m behind g1 stays unheard (> 3.1m)
    const walkingFar = {
      x: 0,
      y: 0,
      z: -5.0,
      floor: 0 as const,
      crouched: false,
      moving: true,
      sprinting: false,
      alive: true,
    };
    for (let i = 0; i < 12; i++) mgr.update(0.05, walkingFar);
    expect(g1.state).toBe('Patrol');

    // Sprinting 5m behind g1 (< 6.2m) triggers Suspicious turn
    const sprintingFar = { ...walkingFar, sprinting: true };
    for (let i = 0; i < 12; i++) mgr.update(0.05, sprintingFar);
    expect(g1.state === 'Suspicious' || g1.state === 'Investigating').toBe(true);
  });

  it('Lure pulls only the closest eligible guard in range', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);

    // Lure at (2, 0): 2m from g1, 6m from g2 (both within 8.5m radius)
    const pulled = mgr.notifyLure(2, 0, 0, 8.5);
    expect(pulled).toBe('g1');
    expect(mgr.guards[0].state).toBe('Suspicious');
    expect(mgr.guards[1].state).toBe('Patrol');
  });

  it('Option A damage: 1-shots Patrol/Suspicious guards and 2-shots Investigating/Alert guards', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);

    // g1 is Patrol -> 1 shot neutralizes immediately
    const res1 = mgr.damageGuard('g1', 0, 4);
    expect(res1.neutralized).toBe(true);
    expect(mgr.guards[0].alive).toBe(false);

    // g2 is Alert -> 1st shot survives and faces shooter, 2nd shot neutralizes
    mgr.dispatchGuard('g2', 8, 4, true);
    const hit1 = mgr.damageGuard('g2', 8, 5);
    expect(hit1.hit).toBe(true);
    expect(hit1.neutralized).toBe(false);
    expect(mgr.guards[1].alive).toBe(true);

    const hit2 = mgr.damageGuard('g2', 8, 5);
    expect(hit2.neutralized).toBe(true);
    expect(mgr.guards[1].alive).toBe(false);
  });

  it('discovers visible Evidence once per guard and ignores dispatch once neutralized', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);

    // Body in front of g1 at (0, 2) (not blocked by low crate at z=3)
    const disc1 = mgr.checkEvidenceSightings([
      { id: 'body:g2', kind: 'body', x: 0, z: 2, floor: 0 },
    ]);
    expect(disc1.length).toBe(1);
    expect(mgr.guards[0].state).toBe('Investigating');

    // Same body does not re-trigger discovery for g1
    const disc2 = mgr.checkEvidenceSightings([
      { id: 'body:g2', kind: 'body', x: 0, z: 2, floor: 0 },
    ]);
    expect(disc2.length).toBe(0);

    // Neutralized guard cannot be dispatched
    mgr.neutralizeGuard('g1');
    expect(mgr.dispatchGuard('g1', 5, 5)).toBe(false);
  });

  it('triggerGlobalAlarm alerts all surviving guards across the Compound', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);

    const alerted = mgr.triggerGlobalAlarm(4, 4, 0);
    expect(alerted).toEqual(['g1', 'g2']);
    expect(mgr.guards[0].state).toBe('Alert');
    expect(mgr.guards[1].state).toBe('Alert');
  });

  it('masks standing footsteps when noiseMasked, trims sight range with sightRangeMult, and dispatches nearest guard', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);
    const g1 = mgr.guards[0];
    // Test behind g1 using g1's actual position and inverted facing direction
    const bx = g1.x - Math.sin(g1.yaw) * 2.2;
    const bz = g1.z - Math.cos(g1.yaw) * 2.2;

    const maskedStep = mgr.update(0.4, {
      x: bx,
      y: 0,
      z: bz,
      floor: 0,
      crouched: false,
      moving: true,
      noiseMasked: true,
      alive: true,
    });
    expect(maskedStep.highestState).toBe('Patrol');

    // Without noiseMasked, standing footsteps alert g1 to Suspicious
    const loudStep = mgr.update(0.4, {
      x: bx,
      y: 0,
      z: bz,
      floor: 0,
      crouched: false,
      moving: true,
      noiseMasked: false,
      alive: true,
    });
    expect(loudStep.highestState).toBe('Suspicious');

    // sightRangeMult trims max sight range (11.5 * 0.78 = 8.97m) -> player at 10m unseen
    mgr.reset();
    const g1r = mgr.guards[0];
    g1r.yaw = 0; // facing +Z
    const unseen = mgr.update(0.1, {
      x: g1r.x,
      y: 0,
      z: g1r.z + 10.0,
      floor: 0,
      crouched: false,
      moving: false,
      sightRangeMult: 0.78,
      alive: true,
    });
    expect(unseen.anySpotted).toBe(false);

    // dispatchNearestGuardTo selects closest eligible guard
    mgr.reset();
    const dispatched = mgr.dispatchNearestGuardTo(mgr.guards[0].x + 0.5, mgr.guards[0].z, 0, 12);
    expect(dispatched?.id).toBe(mgr.guards[0].id);
    expect(dispatched?.state).toBe('Investigating');
  });

  it('prevents a guard inside a darkInterior building from spotting a player outside candle radii, but spots them inside a candle pool', () => {
    const darkCompound: CompoundData = {
      id: 'dark-test',
      name: 'Dark Test',
      bounds: { minX: -12, maxX: 12, minZ: -8, maxZ: 8 },
      spawn: { x: 0, z: 0, floor: 0, yaw: 0 },
      buildings: [
        {
          id: 'chapel',
          name: 'Abandoned Chapel',
          footprint: { minX: -10, maxX: 10, minZ: -6, maxZ: 6 },
          upperFloorY: 3.5,
          roofY: 5.5,
          darkInterior: true,
        },
      ],
      walls: [],
      slabs: [],
      ramps: [],
      props: [],
      lights: [
        {
          id: 'candle-1',
          kind: 'candle',
          x: 6,
          y: 0.7,
          z: 0,
          color: '#ff9e42',
          intensity: 2.0,
          distance: 2.5,
          radius: 2.5,
          buildingId: 'chapel',
        },
      ],
      guards: [
        {
          id: 'g-chapel',
          x: -2,
          z: 0,
          floor: 0,
          yaw: Math.PI / 2,
          waypoints: [{ x: -2, z: 0 }],
        },
      ],
      cameras: [],
      hidingSpots: [],
      terminalLinks: [],
      objective: null,
      extraction: null,
    };

    const mgr = createGuardManager(darkCompound);
    // Player standing in pitch dark gap at (2.5, 0)
    mgr.update(0.1, {
      x: 2.5,
      y: 0,
      z: 0,
      floor: 0,
      crouched: false,
      moving: false,
      alive: true,
    });
    expect(mgr.guards[0].canSeePlayer).toBe(false);

    // Player steps into candle radius at (5.5, 0)
    mgr.update(0.1, {
      x: 5.5,
      y: 0,
      z: 0,
      floor: 0,
      crouched: false,
      moving: false,
      alive: true,
    });
    expect(mgr.guards[0].canSeePlayer).toBe(true);
  });

  it('randomizes patrolVariants routes on reset(rng) while keeping security guards fixed', () => {
    const c: CompoundData = {
      id: 'patrol-var-test',
      name: 'Patrol Variant Test',
      bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
      spawn: { x: 0, z: 0, floor: 0, yaw: 0 },
      buildings: [],
      walls: [],
      slabs: [],
      ramps: [],
      props: [],
      lights: [],
      guards: [
        {
          id: 'g-patrol',
          x: -5,
          z: 0,
          floor: 0,
          waypoints: [{ x: -5, z: 0 }, { x: -5, z: 5 }],
          patrolVariants: [
            [{ x: -5, z: 0 }, { x: -5, z: 5 }],
            [{ x: 8, z: -2 }, { x: 8, z: 6 }],
          ],
        },
        {
          id: 'g-sec',
          role: 'security',
          x: 0,
          z: -10,
          floor: 0,
          waypoints: [{ x: 0, z: -10 }],
          patrolVariants: [
            [{ x: 0, z: -10 }],
            [{ x: 12, z: -10 }],
          ],
        },
      ],
      cameras: [],
      hidingSpots: [],
      terminalLinks: [],
      objective: null,
      extraction: null,
    };

    const mgr = createGuardManager(c);
    mgr.reset(() => 0);
    expect(mgr.guards[0].x).toBeCloseTo(-5, 3);
    expect(mgr.guards[0].waypoints[1]).toEqual({ x: -5, z: 5 });
    expect(mgr.guards[1].x).toBeCloseTo(0, 3);

    mgr.reset(() => 0.99);
    expect(mgr.guards[0].x).toBeCloseTo(8, 3);
    expect(mgr.guards[0].z).toBeCloseTo(-2, 3);
    expect(mgr.guards[0].waypoints[1]).toEqual({ x: 8, z: 6 });
    expect(mgr.guards[1].x).toBeCloseTo(0, 3);
  });

  it('blocks guard sight, evidence discovery, and Alert gunfire through active smoke clouds', () => {
    const compound = makeTestCompound();
    const mgr = createGuardManager(compound);
    const g1 = mgr.guards[0];
    const smoke: SmokeOccluder[] = [
      { x: 0, z: 2.5, radius: 2.2, floor: 0, active: true },
    ];
    const standing = {
      x: 0,
      y: 0,
      z: 6,
      floor: 0 as const,
      crouched: false,
      moving: false,
      alive: true,
    };

    // With smoke in front, g1 cannot see player or body
    for (let i = 0; i < 20; i++) mgr.update(0.05, standing, smoke);
    expect(g1.canSeePlayer).toBe(false);
    expect(g1.state).toBe('Patrol');

    const bodyDisc = mgr.checkEvidenceSightings(
      [{ id: 'body:g2', kind: 'body', x: 0, z: 5.5, floor: 0 }],
      smoke,
    );
    expect(bodyDisc.length).toBe(0);

    // Clear smoke -> escalate to Alert, then re-drop smoke -> suppresses shots
    for (let i = 0; i < 30; i++) mgr.update(0.05, standing);
    expect(g1.state).toBe('Alert');

    let shotsThroughSmoke = 0;
    for (let i = 0; i < 20; i++) {
      shotsThroughSmoke += mgr.update(0.05, standing, smoke).shots.length;
    }
    expect(shotsThroughSmoke).toBe(0);
  });

  it('runs Radio Officer periodic check-ins and dispatches closest reachable guard on missed check-in', () => {
    const c: CompoundData = {
      id: 'radio-test',
      name: 'Radio Test',
      bounds: { minX: -15, maxX: 15, minZ: -15, maxZ: 15 },
      spawn: { x: -12, z: -12, floor: 0, yaw: 0 },
      buildings: [],
      walls: [],
      slabs: [],
      ramps: [],
      props: [],
      lights: [],
      guards: [
        {
          id: 'g-radio',
          name: 'Radio Officer',
          role: 'radio',
          radioCheckInSec: 10,
          x: 0,
          z: 0,
          floor: 0,
          yaw: 0,
          waypoints: [{ x: 0, z: 0 }],
        },
        {
          id: 'g-responder',
          name: 'Responder',
          role: 'patrol',
          x: 6,
          z: 0,
          floor: 0,
          yaw: 0,
          waypoints: [{ x: 6, z: 0 }],
        },
      ],
      cameras: [],
      hidingSpots: [],
      terminalLinks: [],
      objective: null,
      extraction: null,
    };

    const mgr = createGuardManager(c);
    const farPlayer = {
      x: -12,
      y: 0,
      z: -12,
      floor: 0 as const,
      crouched: true,
      moving: false,
      alive: true,
    };

    // Alive Radio Officer emits periodic checkIn
    let sawCheckIn = false;
    for (let i = 0; i < 220; i++) {
      const res = mgr.update(0.05, farPlayer);
      if (res.radioEvents.some((e) => e.kind === 'checkIn' && e.guardId === 'g-radio')) {
        sawCheckIn = true;
        break;
      }
    }
    expect(sawCheckIn).toBe(true);

    // Neutralize Radio Officer -> next missed check-in dispatches g-responder as Investigating (not Alert)
    mgr.neutralizeGuard('g-radio');
    let missedEvt = null;
    for (let i = 0; i < 240; i++) {
      const res = mgr.update(0.05, farPlayer);
      const found = res.radioEvents.find((e) => e.kind === 'missedCheckIn');
      if (found) {
        missedEvt = found;
        break;
      }
    }
    expect(missedEvt).not.toBeNull();
    expect(missedEvt!.responderId).toBe('g-responder');
    expect(mgr.guards[1].state).toBe('Investigating');
  });

  it('traverses Dockyard interior ramp cleanly from Floor 0 -> Floor 1 and returns to homeFloor', () => {
    const mgr = createGuardManager(dockyard);
    const bay = mgr.guards.find((g) => g.id === 'guard-bay-patrol')!;
    expect(bay.floor).toBe(0);
    expect(bay.homeFloor).toBe(0);

    // Dispatch bay guard up to Warehouse 2F mezzanine
    const dispatched = mgr.dispatchGuard(bay.id, 6.5, -14.7, false, 1);
    expect(dispatched).toBe(true);

    const idlePlayer = {
      x: dockyard.spawn.x,
      y: 0,
      z: dockyard.spawn.z,
      floor: 0 as const,
      crouched: true,
      moving: false,
      alive: true,
    };

    let reachedFloor1 = false;
    let returnedFloor0 = false;
    for (let i = 0; i < 650; i++) {
      mgr.update(0.05, idlePlayer);
      if (bay.floor === 1 && bay.y > 3.0) {
        reachedFloor1 = true;
      }
      if (reachedFloor1 && bay.state === 'Patrol' && bay.floor === 0 && bay.y < 0.2) {
        returnedFloor0 = true;
        break;
      }
    }
    expect(reachedFloor1).toBe(true);
    expect(returnedFloor0).toBe(true);
  });

  it('unarmed orderlies melee only within 1.25m and have dropsWeapon=false', () => {
    const compound: CompoundData = {
      ...makeTestCompound(),
      props: [],
      guards: [
        {
          id: 'orderly-1',
          x: 0,
          z: 0,
          floor: 0,
          yaw: 0,
          unarmed: true,
          dropsWeapon: false,
          waypoints: [{ x: 0, z: 0 }],
        },
      ],
    };
    const mgr = createGuardManager(compound);
    const orderly = mgr.guards[0];
    expect(orderly.unarmed).toBe(true);
    expect(orderly.dropsWeapon).toBe(false);

    mgr.dispatchGuard(orderly.id, 0, 5, true);
    // At 5m away, orderly must NOT fire a gun
    const farRes = mgr.update(0.6, {
      x: 0,
      y: 0,
      z: 5,
      floor: 0,
      crouched: false,
      moving: false,
      alive: true,
    });
    expect(farRes.shots).toHaveLength(0);

    // Move player within melee reach (<= 1.25m) -> strikes melee with noiseRadius=0
    orderly.x = 0;
    orderly.z = 0;
    const meleeRes = mgr.update(0.6, {
      x: 0,
      y: 0,
      z: 1.0,
      floor: 0,
      crouched: false,
      moving: false,
      alive: true,
    });
    expect(meleeRes.shots.length).toBe(1);
    expect(meleeRes.shots[0].melee).toBe(true);
    expect(meleeRes.shots[0].noiseRadius).toBe(0);
  });

  it('suppresses gunshot/blast noise outside Firing Range acousticMaskZone and investigates active snow footprints', () => {
    const compound: CompoundData = {
      ...makeTestCompound(),
      props: [],
      acousticMaskZones: [
        { id: 'zone-range', kind: 'firingRange', x: 0, z: 0, radius: 6, floor: 0 },
      ],
      guards: [
        { id: 'in-range', x: 3, z: 0, floor: 0, yaw: 0, waypoints: [{ x: 3, z: 0 }] },
        { id: 'outside', x: 10, z: 0, floor: 0, yaw: 0, waypoints: [{ x: 10, z: 0 }] },
      ],
    };
    const mgr = createGuardManager(compound);
    // Noise at (0, 0) with radius 18: masked by Firing Range -> only 'in-range' hears it!
    const heard = mgr.notifyNoise(0, 0, 0, 18);
    expect(heard).toContain('in-range');
    expect(heard).not.toContain('outside');

    // Guard outside sees an active player footprint right in front of them -> Suspicious
    const gOut = mgr.guards[1];
    gOut.yaw = 0;
    const alerted = mgr.checkFootprints([
      {
        id: 1,
        x: 10,
        z: 3,
        yaw: 0,
        floor: 0,
        permanent: false,
        age: 0,
        fadeSec: 14,
        isPlayer: true,
        side: 1,
        opacity: 1,
      },
    ]);
    expect(alerted).toContain('outside');
    expect(gOut.state).toBe('Suspicious');
  });
});
