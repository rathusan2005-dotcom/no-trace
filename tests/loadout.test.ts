import { describe, expect, it } from 'vitest';
import dockyardJson from '../src/compounds/dockyard.json';
import {
  DEFAULT_SILENCED_AMMO,
  GUARD_DROP_GRACE_SEC,
  GUARD_EXTRA_AMMO,
  GUARD_FIRST_PISTOL_AMMO,
  LOUD_PISTOL_NOISE_RADIUS,
  SILENCED_PISTOL_NOISE_RADIUS,
  createLoadoutController,
} from '../src/game/loadout';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardJson as unknown as CompoundData;

describe('loadout & loot controller', () => {
  it('initializes armed on M1/M2 with configured silenced 9MM ammo and respects forceUnarmed', () => {
    const armed = createLoadoutController(dockyard);
    expect(armed.getDefaultTool()).toBe('silenced9mm');
    expect(armed.getSnapshot()).toMatchObject({
      startsUnarmed: false,
      hasSilenced9mm: true,
      silenced9mmAmmo: dockyard.loadout?.silencedAmmo ?? DEFAULT_SILENCED_AMMO,
      hasLoud45: true,
      loud45Ammo: 3,
      loud45Suppressed: false,
    });
    expect(armed.getActiveSuppressorPickups()).toHaveLength(0);

    const unarmed = createLoadoutController(dockyard, { forceUnarmed: true });
    expect(unarmed.getDefaultTool()).toBe('unarmed');
    expect(unarmed.getSnapshot()).toMatchObject({
      startsUnarmed: true,
      hasSilenced9mm: false,
      silenced9mmAmmo: 0,
      hasLoud45: false,
      loud45Ammo: 0,
    });
    expect(unarmed.getActiveSuppressorPickups().length).toBeGreaterThan(0);
  });

  it('decrements silenced 9MM ammo and returns empty dry-fire result at 0', () => {
    const ctrl = createLoadoutController({
      ...dockyard,
      loadout: { empDarts: 1, smokeCanisters: 2, silencedAmmo: 2 },
    });

    const s1 = ctrl.consumeFirearmShot('silenced9mm');
    expect(s1).toEqual({
      ok: true,
      suppressed: true,
      noiseRadius: SILENCED_PISTOL_NOISE_RADIUS,
      weapon: 'silenced9mm',
      remainingAmmo: 1,
    });

    const s2 = ctrl.consumeFirearmShot('silenced9mm');
    expect(s2.ok).toBe(true);

    const empty = ctrl.consumeFirearmShot('silenced9mm');
    expect(empty).toEqual({
      ok: false,
      reason: 'empty',
      weapon: 'silenced9mm',
    });
  });

  it('only collects guard .45 drops after grace period AND when player walks over body', () => {
    const ctrl = createLoadoutController({
      ...dockyard,
      loadout: { empDarts: 1, smokeCanisters: 2, silencedAmmo: 6 },
    });
    ctrl.spawnGuardDrop({ id: 'g1', x: 10, z: 5, floor: 0 });
    ctrl.spawnGuardDrop({ id: 'g2', x: 12, z: 5, floor: 0 });

    // Immediate frame after takedown: must NOT auto-collect
    const instant = ctrl.updateAndCollectWalkedOverDrops(10, 5, 0, 0.05);
    expect(instant.events).toHaveLength(0);
    expect(ctrl.getSnapshot().hasLoud45).toBe(false);

    // After grace period, but player is still too far away from both drops
    const far = ctrl.updateAndCollectWalkedOverDrops(10, 7.2, 0, GUARD_DROP_GRACE_SEC);
    expect(far.events).toHaveLength(0);
    expect(ctrl.getSnapshot().hasLoud45).toBe(false);

    // Walk over first guard body -> grants .45 Pistol (4 rounds)
    const first = ctrl.updateAndCollectWalkedOverDrops(10.2, 5.1, 0, 0.016);
    expect(first.autoEquipLoud45).toBe(true);
    expect(first.events).toHaveLength(1);
    expect(first.events[0].text).toContain('.45 PISTOL');
    expect(ctrl.getSnapshot().hasLoud45).toBe(true);
    expect(ctrl.getSnapshot().loud45Ammo).toBe(GUARD_FIRST_PISTOL_AMMO);
    expect(ctrl.getSnapshot().silenced9mmAmmo).toBe(6);

    // Walk over second guard body -> adds +3 .45 ammo only (never 9MM)
    const second = ctrl.updateAndCollectWalkedOverDrops(12.1, 5.0, 0, 0.016);
    expect(second.events).toHaveLength(1);
    expect(second.events[0].text).toContain(`+${GUARD_EXTRA_AMMO} .45`);
    expect(ctrl.getSnapshot().loud45Ammo).toBe(GUARD_FIRST_PISTOL_AMMO + GUARD_EXTRA_AMMO);
    expect(ctrl.getSnapshot().silenced9mmAmmo).toBe(6);

    // Toggling primary firearm flips between silenced9mm and loud45
    expect(ctrl.toggleOrSelectPrimaryFirearm('silenced9mm')).toBe('loud45');
    expect(ctrl.toggleOrSelectPrimaryFirearm('loud45')).toBe('silenced9mm');

    // Loud .45 shot carries 16m alert noise radius
    const loudShot = ctrl.consumeFirearmShot('loud45');
    expect(loudShot).toMatchObject({
      ok: true,
      suppressed: false,
      noiseRadius: LOUD_PISTOL_NOISE_RADIUS,
      weapon: 'loud45',
    });
  });

  it('collects placed 9MM ammo boxes once and supports stashed/attached suppressor', () => {
    const ctrl = createLoadoutController(dockyard, { forceUnarmed: true });
    const sup = ctrl.getActiveSuppressorPickups()[0];
    expect(sup).toBeDefined();

    // Pick up suppressor BEFORE getting .45 -> stashes it
    const foundSup = ctrl.findInteractableSuppressor(sup.x, sup.z, sup.floor);
    expect(foundSup?.id).toBe(sup.id);
    const supEv = ctrl.collectSuppressor(sup.id);
    expect(supEv?.tone).toBe('suppressor');
    expect(ctrl.collectSuppressor(sup.id)).toBeNull();
    expect(ctrl.getSnapshot().hasPendingSuppressor).toBe(true);

    // Walk over a downed guard -> .45 arrives already suppressed!
    ctrl.spawnGuardDrop({ id: 'g1', x: 0, z: 0, floor: 0 });
    ctrl.updateAndCollectWalkedOverDrops(0, 0, 0, GUARD_DROP_GRACE_SEC + 0.05);
    expect(ctrl.getSnapshot().loud45Suppressed).toBe(true);
    expect(ctrl.getSnapshot().hasPendingSuppressor).toBe(false);

    const shot = ctrl.consumeFirearmShot('loud45');
    expect(shot).toMatchObject({
      ok: true,
      suppressed: true,
      noiseRadius: SILENCED_PISTOL_NOISE_RADIUS,
    });

    // Ammo box adds 9MM rounds once
    const box = dockyard.ammoBoxes![0];
    expect(ctrl.findInteractableAmmoBox(box.x, box.z, box.floor)?.id).toBe(box.id);
    const boxEv = ctrl.collectAmmoBox(box.id);
    expect(boxEv?.tone).toBe('silenced9mm');
    expect(ctrl.collectAmmoBox(box.id)).toBeNull();
    expect(ctrl.getSnapshot().silenced9mmAmmo).toBe(box.amount);

    // Reset restores initial unarmed state and uncollects pickups
    ctrl.reset();
    expect(ctrl.getSnapshot()).toMatchObject({
      startsUnarmed: true,
      hasSilenced9mm: false,
      silenced9mmAmmo: 0,
      hasLoud45: false,
      loud45Ammo: 0,
      loud45Suppressed: false,
    });
    expect(ctrl.isAmmoBoxCollected(box.id)).toBe(false);
    expect(ctrl.isSuppressorCollected(sup.id)).toBe(false);
    expect(ctrl.getDrops()).toHaveLength(0);
  });

  it('starts unarmed with 0 tools, collects M3 tools/sniper/drone, isolates ammo boxes from sniper, restores snapshot, and fully clears on reset', () => {
    const m3Compound: CompoundData = {
      ...dockyard,
      loadout: { startsUnarmed: true, empDarts: 0, smokeCanisters: 0 },
      tools: [
        { id: 't-wire', kind: 'wireCutters', label: 'Wire Cutters', x: 0, z: 0, floor: 0 },
        { id: 't-light', kind: 'lighter', label: 'Lighter', x: 1, z: 0, floor: 0 },
        { id: 't-aid', kind: 'firstAid', label: 'First-Aid Kit', x: 2, z: 0, floor: 0 },
        { id: 't-9mm', kind: 'signature9mm', label: 'Signature 9MM', x: 3, z: 0, floor: 0 },
        { id: 't-drone', kind: 'reconDrone', label: 'Recon Drone', x: 4, z: 0, floor: 0 },
        { id: 't-sniper', kind: 'sniper', label: 'Suppressed Sniper', x: 5, z: 0, floor: 0 },
        { id: 't-crate', kind: 'gadgetCrate', label: 'OIS Field Crate', x: 6, z: 0, floor: 0 },
      ],
      ammoBoxes: [
        { id: 'ammo-9', x: 7, z: 0, floor: 0, caliber: '9mm', amount: 4 },
      ],
    };

    const ctrl = createLoadoutController(m3Compound);
    expect(ctrl.getSnapshot()).toMatchObject({
      startsUnarmed: true,
      hasSilenced9mm: false,
      hasWireCutters: false,
      hasLighter: false,
      hasReconDrone: false,
      hasSniper: false,
      sniperAmmo: 0,
    });

    expect(ctrl.findInteractableTool(0, 0, 0)?.id).toBe('t-wire');
    expect(ctrl.collectTool('t-wire')?.tone).toBe('tool');
    expect(ctrl.collectTool('t-light')?.tone).toBe('tool');
    expect(ctrl.collectTool('t-9mm')?.tone).toBe('silenced9mm');
    expect(ctrl.collectTool('t-drone')?.tone).toBe('drone');
    expect(ctrl.collectTool('t-sniper')?.tone).toBe('sniper');
    expect(ctrl.collectTool('t-crate')?.tone).toBe('tool');

    expect(ctrl.getSnapshot()).toMatchObject({
      hasWireCutters: true,
      hasLighter: true,
      hasSilenced9mm: true,
      silenced9mmAmmo: 8,
      hasReconDrone: true,
      hasSniper: true,
      sniperAmmo: 3,
    });

    // Sniper consumes up to 3 suppressed shots (4.2m) and ammo box never refills sniper
    expect(ctrl.consumeFirearmShot('sniper')).toEqual({
      ok: true,
      suppressed: true,
      noiseRadius: SILENCED_PISTOL_NOISE_RADIUS,
      weapon: 'sniper',
      remainingAmmo: 2,
    });
    expect(ctrl.consumeFirearmShot('sniper').ok).toBe(true);
    expect(ctrl.consumeFirearmShot('sniper').ok).toBe(true);
    expect(ctrl.consumeFirearmShot('sniper')).toEqual({
      ok: false,
      reason: 'empty',
      weapon: 'sniper',
    });

    ctrl.collectAmmoBox('ammo-9');
    expect(ctrl.getSnapshot().sniperAmmo).toBe(0);
    expect(ctrl.getSnapshot().silenced9mmAmmo).toBe(12);

    // Snapshot captures Drone/Sniper and keeps firstAid uncollected
    const snap = ctrl.getSnapshot();
    expect(snap.collectedToolIds).not.toContain('t-aid');

    // Full reset clears EVERY M3 flag cleanly (simulating full restart / switching to M1/M2)
    ctrl.reset();
    expect(ctrl.getSnapshot()).toMatchObject({
      hasWireCutters: false,
      hasLighter: false,
      hasSilenced9mm: false,
      hasReconDrone: false,
      hasSniper: false,
      sniperAmmo: 0,
      collectedToolIds: [],
    });

    // Restoring Checkpoint 1 snapshot preserves Drone/Sniper and uncollected firstAid
    ctrl.restoreSnapshot(snap);
    expect(ctrl.getSnapshot()).toMatchObject({
      hasWireCutters: true,
      hasLighter: true,
      hasSilenced9mm: true,
      hasReconDrone: true,
      hasSniper: true,
      sniperAmmo: 0,
    });
    expect(ctrl.isToolCollected('t-aid')).toBe(false);
    expect(ctrl.findInteractableTool(2, 0, 0)?.id).toBe('t-aid');
  });
});
