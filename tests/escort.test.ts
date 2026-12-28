import { describe, expect, it } from 'vitest';
import { getCompoundById } from '../src/compounds';
import { extractCompoundColliders } from '../src/game/collision';
import { createEscortController, ESCORT_COMPROMISE_SEC } from '../src/game/escort';
import { createGuardManager } from '../src/game/guards';
import type { FloorLevel } from '../src/types/compound';

describe('Dr. Hassan escort AI', () => {
  const compound = getCompoundById('dockyard-occupied');

  it('transitions waiting_locked -> following when unlocked door is approached, and supports HOLD/FOLLOW', () => {
    const colliders = extractCompoundColliders(compound);
    const escort = createEscortController(compound, colliders);
    const gm = createGuardManager(compound, colliders);
    expect(escort.enabled).toBe(true);
    expect(escort.runtime?.state).toBe('waiting_locked');

    // Locked door does not trigger reunion
    const lockedRes = escort.update(
      0.1,
      { x: 15.8, y: 3.5, z: -11.5, floor: 1 as FloorLevel, crouched: false, alive: true },
      gm.guards,
      false,
    );
    expect(lockedRes.reunionJustTriggered).toBe(false);
    expect(escort.runtime?.state).toBe('waiting_locked');

    // Unlocked door triggers reunion
    const openRes = escort.update(
      0.1,
      { x: 15.8, y: 3.5, z: -11.5, floor: 1 as FloorLevel, crouched: true, alive: true },
      gm.guards,
      true,
    );
    expect(openRes.reunionJustTriggered).toBe(true);
    expect(escort.runtime?.state).toBe('following');
    expect(escort.runtime?.crouched).toBe(true);

    // HOLD inside 2F Office marks her concealed
    expect(escort.toggleHold(16.0, -11.5, 1)).toBe('holding');
    escort.update(
      0.1,
      { x: 16.0, y: 3.5, z: -11.5, floor: 1 as FloorLevel, crouched: false, alive: true },
      gm.guards,
      true,
    );
    expect(escort.runtime?.concealed).toBe(true);

    // Toggle back to FOLLOW
    expect(escort.toggleHold(16.0, -11.5, 1)).toBe('following');
    expect(escort.runtime?.state).toBe('following');
  });

  it('tracks compromise timer when spotted by an Alert guard and recovers when LOS breaks', () => {
    const colliders = extractCompoundColliders(compound);
    const escort = createEscortController(compound, colliders);
    const gm = createGuardManager(compound, colliders);

    // Free Hassan and bring her to open yard outside office
    escort.update(
      0.1,
      { x: 16.0, y: 3.5, z: -11.5, floor: 1 as FloorLevel, crouched: false, alive: true },
      gm.guards,
      true,
    );
    escort.runtime!.floor = 0;
    escort.runtime!.y = 0;
    escort.runtime!.x = -12;
    escort.runtime!.z = 16;

    const guard = gm.guards[0];
    guard.floor = 0;
    guard.y = 0;
    guard.x = -12;
    guard.z = 13;
    guard.yaw = 0;
    guard.state = 'Alert';

    // Halfway spotted -> not captured yet
    const mid = escort.update(
      2.0,
      { x: -11, y: 0, z: 16, floor: 0, crouched: false, alive: true },
      gm.guards,
      true,
    );
    expect(mid.spottedActive).toBe(true);
    expect(mid.captured).toBe(false);
    expect(escort.runtime?.state).toBe('spotted');

    // Break LOS -> recovers
    guard.yaw = Math.PI;
    const rec = escort.update(
      2.0,
      { x: -11, y: 0, z: 16, floor: 0, crouched: false, alive: true },
      gm.guards,
      true,
    );
    expect(rec.spottedActive).toBe(false);
    expect(escort.runtime?.compromiseTimer).toBeLessThan(2.0);

    // Full compromise -> captured
    guard.yaw = 0;
    const cap = escort.update(
      ESCORT_COMPROMISE_SEC + 0.5,
      { x: -11, y: 0, z: 16, floor: 0, crouched: false, alive: true },
      gm.guards,
      true,
    );
    expect(cap.captured).toBe(true);
    expect(escort.runtime?.state).toBe('captured');
  });
});
