import { describe, expect, it } from 'vitest';
import { getCompoundById } from '../src/compounds';
import { createCameraManager } from '../src/game/cameras';
import { extractCompoundColliders, resolveCircleAABBs } from '../src/game/collision';
import {
  createGuardManager,
  GUARD_RADIUS,
  INTERROGATE_DURATION_SEC,
} from '../src/game/guards';
import { createLoadoutController } from '../src/game/loadout';
import { buildCompoundNavGrids } from '../src/game/navGrid';
import { createObjectiveController } from '../src/game/objectives';
import type { FloorLevel } from '../src/types/compound';

describe('Mission 4: dockyard-occupied', () => {
  const compound = getCompoundById('dockyard-occupied');

  it('matches finalized counts, loadout, hardened cameras, searchlights, and lore', () => {
    expect(compound.id).toBe('dockyard-occupied');
    expect(compound.clearAllGuardsToExtract).toBe(true);
    expect(compound.guards.length).toBe(11);
    expect(compound.guards.filter((g) => g.dmsOfficer).length).toBe(3);
    expect(compound.guards.filter((g) => g.commander).length).toBe(1);
    expect(compound.guards.filter((g) => g.role === 'security').length).toBe(1);
    expect(compound.guards.filter((g) => g.role === 'radio').length).toBe(1);
    expect(compound.cameras.length).toBe(4);
    expect(compound.cameras.every((c) => c.hardened)).toBe(true);
    expect(compound.searchlights?.length).toBe(2);
    expect(compound.hidingSpots.length).toBe(8);
    expect(compound.loreItems?.length).toBe(3);
    expect(compound.escortNpc?.id).toBe('npc-dr-hassan');
    expect(compound.staticSurvivors?.length).toBe(2);

    const loadout = createLoadoutController(compound);
    const snap = loadout.getSnapshot();
    expect(snap.startsUnarmed).toBe(false);
    expect(snap.hasSilenced9mm).toBe(true);
    expect(snap.hasLoud45).toBe(true);
    expect(snap.hasReconDrone).toBe(true);
    expect(snap.hasSniper).toBe(false);
  });

  it('keeps spawns, survivors, and waypoints finite and collision-free', () => {
    const colliders = extractCompoundColliders(compound);
    const b = compound.bounds;
    const assertClear = (x: number, z: number, radius: number, floor: FloorLevel, label: string) => {
      expect(Number.isFinite(x) && Number.isFinite(z), `${label} non-finite`).toBe(true);
      const res = resolveCircleAABBs(x, z, radius, colliders, floor, b);
      expect(
        Math.hypot(res.x - x, res.z - z),
        `${label} blocked at (${x}, ${z}) -> pushed to (${res.x.toFixed(2)}, ${res.z.toFixed(2)})`,
      ).toBeLessThan(1e-4);
    };

    assertClear(compound.spawn.x, compound.spawn.z, 0.36, 0, 'player spawn');
    assertClear(compound.escortNpc!.x, compound.escortNpc!.z, 0.36, 1, 'dr hassan spawn');
    for (const s of compound.staticSurvivors ?? []) {
      assertClear(s.x, s.z, 0.3, s.floor, `survivor ${s.id}`);
    }

    for (const g of compound.guards) {
      assertClear(g.x, g.z, GUARD_RADIUS, g.floor as FloorLevel, `guard ${g.id} spawn`);
      for (const wp of g.waypoints) {
        assertClear(wp.x, wp.z, GUARD_RADIUS, g.floor as FloorLevel, `guard ${g.id} wp`);
      }
    }
  });

  it('runs a 12-second headless patrol simulation cleanly with zero NaNs', () => {
    const colliders = extractCompoundColliders(compound);
    const navGrids = buildCompoundNavGrids(compound, colliders, GUARD_RADIUS);
    const gm = createGuardManager(compound, colliders, navGrids);
    const player = { x: -31.5, y: 0, z: 29.8, floor: 0 as FloorLevel, crouched: true, moving: false, alive: true };
    for (let i = 0; i < 120; i++) {
      gm.update(0.1, player);
    }
    for (const g of gm.guards) {
      expect(Number.isFinite(g.x) && Number.isFinite(g.z)).toBe(true);
    }
  });

  it('triggers tamperAlarm when shooting a hardened camera', () => {
    const cm = createCameraManager(compound);
    const evt = cm.shootCamera('cam-outer-gate');
    expect(evt).not.toBeNull();
    expect(evt?.reason).toBe('broken');
    expect(evt?.tamperAlarm).toBe(true);
  });

  it('supports DMS countdown spoof and expiry dispatching local backup', () => {
    const colliders = extractCompoundColliders(compound);
    const navGrids = buildCompoundNavGrids(compound, colliders, GUARD_RADIUS);
    const gm = createGuardManager(compound, colliders, navGrids);
    const dmsGuards = gm.guards.filter((g) => g.dmsOfficer);
    expect(dmsGuards.length).toBe(3);

    // Spoof path
    const first = dmsGuards[0];
    gm.neutralizeGuard(first.id);
    const step1 = gm.update(0.1, { x: first.x, y: first.y, z: first.z, floor: first.floor, crouched: true, moving: false, alive: true });
    expect(step1.radioEvents.some((e) => e.kind === 'dmsStarted' && e.guardId === first.id)).toBe(true);
    expect(gm.findSpoofableDmsGuard(first.x, first.z, first.floor)?.id).toBe(first.id);
    expect(gm.spoofDmsRadio(first.id)).toBe(true);
    expect(gm.getActiveDmsAlerts().length).toBe(0);

    // Expiry path dispatches up to 2 guards locally
    const second = dmsGuards[1];
    gm.neutralizeGuard(second.id);
    const stepExpire = gm.update(20.0, { x: -31.5, y: 0, z: 29.8, floor: 0, crouched: true, moving: false, alive: true });
    const expiredEvt = stepExpire.radioEvents.find((e) => e.kind === 'dmsExpired' && e.guardId === second.id);
    expect(expiredEvt).toBeDefined();
    if (expiredEvt && expiredEvt.kind === 'dmsExpired') {
      expect(expiredEvt.responderIds.length).toBeGreaterThanOrEqual(1);
      expect(expiredEvt.responderIds.length).toBeLessThanOrEqual(2);
    }
  });

  it('runs Site Commander interrogation in real time and interrupts if another guard spots Ghost in Alert', () => {
    const colliders = extractCompoundColliders(compound);
    const navGrids = buildCompoundNavGrids(compound, colliders, GUARD_RADIUS);
    const gm = createGuardManager(compound, colliders, navGrids);
    const cmd = gm.guards.find((g) => g.commander)!;

    expect(gm.findInterrogatableCommander(cmd.x + 0.8, cmd.z, cmd.floor)?.id).toBe(cmd.id);
    expect(gm.startInterrogation(cmd.id)).toBe(true);

    // Complete cleanly while world ticks
    let completed: string | null = null;
    for (let i = 0; i < Math.ceil(INTERROGATE_DURATION_SEC / 0.2) + 2; i++) {
      const res = gm.update(0.2, {
        x: cmd.x + 0.8,
        y: cmd.y,
        z: cmd.z,
        floor: cmd.floor,
        crouched: true,
        moving: false,
        alive: true,
      });
      if (res.interrogationCompletedGuardId) {
        completed = res.interrogationCompletedGuardId;
        break;
      }
    }
    expect(completed).toBe(cmd.id);
    expect(cmd.interrogated).toBe(true);

    // Interrupt path when another live guard on open mezzanine enters Alert with LOS
    gm.reset();
    const cmd2 = gm.guards.find((g) => g.commander)!;
    const other = gm.guards.find((g) => g.id !== cmd2.id && !g.commander)!;
    other.floor = cmd2.floor;
    other.y = cmd2.y;
    other.x = cmd2.x - 3.0;
    other.z = cmd2.z;
    other.yaw = Math.PI / 2;
    other.state = 'Alert';
    other.awareness = 100;

    expect(gm.startInterrogation(cmd2.id)).toBe(true);
    const interruptRes = gm.update(0.1, {
      x: cmd2.x - 0.8,
      y: cmd2.y,
      z: cmd2.z,
      floor: cmd2.floor,
      crouched: false,
      moving: false,
      alive: true,
    });
    expect(interruptRes.interrogationInterruptedGuardId).toBe(cmd2.id);
    expect(cmd2.beingInterrogated).toBe(false);
  });

  it('blocks extraction until all 11 guards are cleared and escort is present', () => {
    const obj = createObjectiveController(compound);
    obj.markObjectiveSecured('obj-free-hassan');
    const ex = compound.extraction!;

    expect(obj.checkExtraction(ex.x, ex.z, 0, { aliveGuards: 2, escortReady: true })).toBe(false);
    expect(obj.checkExtraction(ex.x, ex.z, 0, { aliveGuards: 0, escortReady: false })).toBe(false);
    expect(obj.checkExtraction(ex.x, ex.z, 0, { aliveGuards: 0, escortReady: true })).toBe(true);
  });

  it('gives world interactions priority over escort Hold-E toggle and marks toggleEscort as holdKey', () => {
    const obj = createObjectiveController(compound);
    const escortTarget = { id: 'npc-dr-hassan', state: 'following' as const };

    // Lore item takes priority over Dr. Hassan
    const lorePrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      nearbyLore: compound.loreItems![0],
      escortTarget,
      isTerminalDisabled: () => false,
    });
    expect(lorePrompt?.kind).toBe('readLore');
    expect(lorePrompt?.holdKey).toBeFalsy();

    // Ammo box takes priority over Dr. Hassan
    const ammoPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      nearbyAmmoBox: compound.ammoBoxes![0],
      escortTarget,
      isTerminalDisabled: () => false,
    });
    expect(ammoPrompt?.kind).toBe('pickupAmmo');

    // Draggable body takes priority over Dr. Hassan
    const dragPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: {
        guardId: 'g1',
        name: 'Guard 1',
        x: 0,
        y: 0,
        z: 0,
        floor: 0,
        yaw: 0,
        hidden: false,
        hiddenInSpotId: null,
        beingDragged: false,
        fallProgress: 1,
        fallImpactTriggered: true,
        killedBy: 'takedown',
        lastTrailX: 0,
        lastTrailZ: 0,
      },
      escortTarget,
      isTerminalDisabled: () => false,
    });
    expect(dragPrompt?.kind).toBe('dragBody');

    // When nothing else is in range, shows HOLD E toggle for Dr. Hassan
    const escortPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      escortTarget,
      isTerminalDisabled: () => false,
    });
    expect(escortPrompt?.kind).toBe('toggleEscort');
    expect(escortPrompt?.holdKey).toBe(true);
  });
});
