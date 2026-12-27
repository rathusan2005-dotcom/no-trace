import { describe, expect, it } from 'vitest';
import {
  computeAimLaser,
  createCombatController,
  createEmpDartController,
  EMP_DART_COOLDOWN_SEC,
  findTakedownCandidate,
  PISTOL_COOLDOWN_SEC,
  PISTOL_SHOT_NOISE_RADIUS,
} from '../src/game/combat';
import { createGuardManager } from '../src/game/guards';
import type { AABBCollider, CompoundData } from '../src/types/compound';

function makeCombatCompound(): CompoundData {
  return {
    id: 'combat-test',
    name: 'Combat Test',
    bounds: { minX: -15, maxX: 15, minZ: -15, maxZ: 15 },
    spawn: { x: 0, z: 0, floor: 0, yaw: 0 },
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
        width: 2.0,
        height: 1.2,
        depth: 1.2,
        color: '#664422',
        floor: 0,
        solid: true,
      },
      {
        id: 'tall-container',
        kind: 'container',
        x: 5,
        z: 3,
        width: 2.0,
        height: 2.6,
        depth: 2.0,
        color: '#334455',
        floor: 0,
        solid: true,
      },
    ],
    lights: [],
    guards: [
      {
        id: 'g-behind-low',
        x: 0,
        z: 6,
        floor: 0,
        yaw: Math.PI,
        waypoints: [{ x: 0, z: 6 }],
      },
      {
        id: 'g-behind-tall',
        x: 5,
        z: 6,
        floor: 0,
        yaw: Math.PI,
        waypoints: [{ x: 5, z: 6 }],
      },
    ],
    cameras: [],
    hidingSpots: [],
    terminalLinks: [],
    objective: null,
    extraction: null,
  };
}

describe('Silenced pistol combat, aim laser & E silent takedowns', () => {
  it('blocks aim laser and pistol shots behind low cover when crouched, but shoots over when standing', () => {
    const compound = makeCombatCompound();
    const gm = createGuardManager(compound);
    const colliders: AABBCollider[] = [
      { id: 'low-crate', minX: -1, maxX: 1, minZ: 2.4, maxZ: 3.6, floor: 0, height: 1.2, blocksSight: true },
      { id: 'tall-container', minX: 4, maxX: 6, minZ: 2, maxZ: 4, floor: 0, height: 2.6, blocksSight: true },
    ];

    // Standing at (0, 0) aiming +Z (yaw=0): clears low crate and hits guard at (0, 6)
    const standingLaser = computeAimLaser(0, 0, 0, 0, 0, false, colliders, gm.guards, []);
    expect(standingLaser.hitKind).toBe('guard');
    expect(standingLaser.targetId).toBe('g-behind-low');

    // Crouched at (0, 0) aiming +Z (yaw=0): stopped by low crate!
    const crouchedLaser = computeAimLaser(0, 0, 0, 0, 0, true, colliders, gm.guards, []);
    expect(crouchedLaser.hitKind).toBe('cover');
    expect(crouchedLaser.targetId).toBe('low-crate');

    // Standing at (5, 0) aiming +Z: full-height container blocks shot
    const fullCoverLaser = computeAimLaser(5, 0, 0, 0, 0, false, colliders, gm.guards, []);
    expect(fullCoverLaser.hitKind).toBe('cover');
    expect(fullCoverLaser.targetId).toBe('tall-container');
  });

  it('locks onto active wall-mounted cameras and enforces fire cooldown & muffled noise', () => {
    const combat = createCombatController();
    const cameras = [
      { id: 'cam-1', x: 0, y: 3.05, z: 7, floor: 0 as const, state: 'Active' as const },
    ];

    const first = combat.fire(0, 0, 0, 0, 0, false, [], [], cameras);
    expect(first.fired).toBe(true);
    expect(first.hitKind).toBe('camera');
    expect(first.targetId).toBe('cam-1');
    expect(first.shotNoiseRadius).toBe(PISTOL_SHOT_NOISE_RADIUS);
    expect(first.toY).toBeCloseTo(3.05, 2);

    // Immediate second shot is gated by cooldown
    const second = combat.fire(0, 0, 0, 0, 0, false, [], [], cameras);
    expect(second.fired).toBe(false);

    combat.update(PISTOL_COOLDOWN_SEC + 0.05);
    expect(combat.canFire()).toBe(true);
  });

  it('finds eligible non-Alert takedown target within range and rejects Alert or wall-blocked guards', () => {
    const compound = makeCombatCompound();
    const gm = createGuardManager(compound);
    const g = gm.guards[0]; // at (0, 6)

    // Too far
    expect(findTakedownCandidate(0, 0, 0, gm.guards, [])).toBeNull();

    // Within 1.55m and Patrol -> valid
    expect(findTakedownCandidate(0, 4.9, 0, gm.guards, [])?.id).toBe('g-behind-low');

    // Blocked by solid wall between player and guard -> rejected
    const wall: AABBCollider[] = [
      { id: 'sep', minX: -2, maxX: 2, minZ: 5.3, maxZ: 5.5, floor: 0, height: 3.0, blocksSight: true },
    ];
    expect(findTakedownCandidate(0, 4.9, 0, gm.guards, wall)).toBeNull();

    // Alert guard -> rejected
    gm.dispatchGuard(g.id, 0, 5, true);
    expect(g.state).toBe('Alert');
    expect(findTakedownCandidate(0, 4.9, 0, gm.guards, [])).toBeNull();
  });

  it('tracks EMP Dart single unreplenishable charge, skips permanently looped cameras, and resets', () => {
    const emp = createEmpDartController();
    expect(emp.charges).toBe(1);
    expect(emp.maxCharges).toBe(1);

    const activeCameras = [
      { id: 'cam-1', x: 0, y: 3.05, z: 7, floor: 0 as const, state: 'Active' as const },
    ];
    const loopedCameras = [
      { id: 'cam-1', x: 0, y: 3.05, z: 7, floor: 0 as const, state: 'Looped' as const },
    ];

    // Already looped camera is skipped by aim laser
    const loopedAim = computeAimLaser(0, 0, 0, 0, 0, false, [], [], loopedCameras);
    expect(loopedAim.hitKind).toBe('none');

    // Active camera is targeted and consumes the single charge
    const shot1 = emp.fire(0, 0, 0, 0, 0, false, [], [], activeCameras);
    expect(shot1.fired).toBe(true);
    expect(shot1.hitKind).toBe('camera');
    expect(shot1.targetId).toBe('cam-1');
    expect(emp.charges).toBe(0);
    expect(emp.canFire()).toBe(false);

    emp.update(EMP_DART_COOLDOWN_SEC + 0.05);
    expect(emp.canFire()).toBe(false);
    expect(emp.fire(0, 0, 0, 0, 0, false, [], [], activeCameras).fired).toBe(false);

    emp.reset();
    expect(emp.charges).toBe(1);
    expect(emp.canFire()).toBe(true);
  });
});
