import { describe, expect, it } from 'vitest';
import dockyardRaw from '../src/compounds/dockyard.json';
import { createGuardManager } from '../src/game/guards';
import { createObjectiveController } from '../src/game/objectives';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardRaw as unknown as CompoundData;

describe('Keyholder, locked 2F office, briefcase & extraction objectives', () => {
  it('assigns random Keyholder excluding Security Room guard and unlocks 2F office on neutralize', () => {
    const gm = createGuardManager(dockyard);
    const obj = createObjectiveController(dockyard);

    // Run deterministic rolls across [0..1) and verify security guard is never picked
    for (let i = 0; i < 10; i++) {
      const picked = obj.reset(gm.guards, () => i / 10);
      expect(picked).not.toBeNull();
      expect(picked).not.toBe('guard-security-room');
      expect(obj.officeUnlocked).toBe(false);
    }

    const keyholderId = obj.keyholderGuardId!;

    // Neutralizing a non-keyholder does NOT unlock the office
    const other = gm.guards.find((g) => g.id !== keyholderId)!;
    expect(obj.onGuardNeutralized(other.id).unlockedOffice).toBe(false);
    expect(obj.officeUnlocked).toBe(false);

    // Neutralizing the Keyholder unlocks the 2F office immediately
    const unlock = obj.onGuardNeutralized(keyholderId);
    expect(unlock.unlockedOffice).toBe(true);
    expect(unlock.doorIds).toContain('door-2f-office');
    expect(obj.officeUnlocked).toBe(true);
  });

  it('requires unlocked office -> briefcase pickup -> extraction zone at van', () => {
    const gm = createGuardManager(dockyard);
    const obj = createObjectiveController(dockyard);
    const keyId = obj.reset(gm.guards, () => 0.1)!;

    const brief = dockyard.objective!;
    const van = dockyard.extraction!;

    // Cannot grab briefcase while office is still locked
    expect(obj.canPickupBriefcase(brief.x, brief.z, brief.floor)).toBe(false);

    // Unlock via Keyholder -> grab briefcase -> extract at van
    obj.onGuardNeutralized(keyId);
    expect(obj.canPickupBriefcase(brief.x, brief.z, brief.floor)).toBe(true);
    expect(obj.pickupBriefcase()).toBe(true);
    expect(obj.briefcaseSecured).toBe(true);
    expect(obj.getObjectiveBanner()).toContain('EXTRACT');

    // Extraction fails on wrong floor or away from van, succeeds at van on floor 0
    expect(obj.checkExtraction(0, 0, 0)).toBe(false);
    expect(obj.checkExtraction(van.x, van.z, 1)).toBe(false);
    expect(obj.checkExtraction(van.x, van.z, 0)).toBe(true);
    expect(obj.extracted).toBe(true);
  });

  it('prioritizes E context prompts cleanly (Hide > Drop > Takedown > Briefcase > Terminal > Drag)', () => {
    const gm = createGuardManager(dockyard);
    const obj = createObjectiveController(dockyard);
    obj.reset(gm.guards, () => 0.2);

    const hidePrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: 'g1',
      availableHidingSpot: { id: 'h1', propId: 'd1', x: 0, z: 0, floor: 0 },
      takedownTarget: gm.guards[0],
      draggableBody: null,
      isTerminalDisabled: () => false,
    });
    expect(hidePrompt?.kind).toBe('hideBody');

    const dropPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: 'g1',
      availableHidingSpot: null,
      takedownTarget: gm.guards[0],
      draggableBody: null,
      isTerminalDisabled: () => false,
    });
    expect(dropPrompt?.kind).toBe('dropBody');

    const takedownPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: gm.guards[0],
      draggableBody: null,
      isTerminalDisabled: () => false,
    });
    expect(takedownPrompt?.kind).toBe('takedown');
  });
});
