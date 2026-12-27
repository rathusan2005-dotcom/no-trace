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

    const breakerPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      interactableBreaker: {
        id: 'b1',
        propId: 'pb1',
        x: 0,
        z: 0,
        floor: 0,
        lightIds: ['l1'],
      },
      isTerminalDisabled: () => false,
    });
    expect(breakerPrompt?.kind).toBe('sabotageBreaker');
    expect(breakerPrompt?.label).toBe('CUT POWER');
  });

  it('supports multi-door unlocks (terminal/pickup vs keyholder), keyholderCandidate pool, and custom labels', () => {
    const multi: CompoundData = {
      ...dockyard,
      officeLabel: '2F VAULT',
      extractionLabel: 'HARBOR PIER · EAST DOCK',
      guards: [
        { id: 'g-sec', role: 'security', x: 0, z: 0, floor: 0, waypoints: [{ x: 0, z: 0 }] },
        { id: 'g-normal', x: 2, z: 0, floor: 0, waypoints: [{ x: 2, z: 0 }] },
        { id: 'g-cand-a', keyholderCandidate: true, x: 4, z: 0, floor: 0, waypoints: [{ x: 4, z: 0 }] },
        { id: 'g-cand-b', keyholderCandidate: true, x: 6, z: 0, floor: 0, waypoints: [{ x: 6, z: 0 }] },
      ],
      lockedDoors: [
        {
          id: 'door-vault',
          label: 'Vault Key',
          x: 10,
          z: 0,
          width: 2,
          depth: 0.4,
          height: 2.5,
          floor: 1,
          unlockBy: 'keyholder',
        },
        {
          id: 'door-dock',
          label: 'Dock Key or Security Hub',
          x: 12,
          z: 0,
          width: 2,
          depth: 0.4,
          height: 2.5,
          floor: 0,
          unlockBy: 'terminal-or-pickup',
        },
      ],
      keyPickups: [
        {
          id: 'key-dock',
          label: 'Rear Dock Key',
          x: 5,
          z: 5,
          floor: 0,
          doorIds: ['door-dock'],
        },
      ],
    };

    const gm = createGuardManager(multi);
    const obj = createObjectiveController(multi);

    // Strictly selects from keyholderCandidate guards
    for (let i = 0; i < 6; i++) {
      const picked = obj.reset(gm.guards, () => i / 6);
      expect(['g-cand-a', 'g-cand-b']).toContain(picked);
    }

    expect(obj.getObjectiveBanner()).toContain('2F VAULT');
    const kh = obj.keyholderGuardId!;

    // Neutralizing Keyholder unlocks ONLY vault door, not rear dock
    const unlock = obj.onGuardNeutralized(kh);
    expect(unlock.unlockedOffice).toBe(true);
    expect(unlock.doorIds).toEqual(['door-vault']);
    expect(obj.isDoorUnlocked('door-vault')).toBe(true);
    expect(obj.isDoorUnlocked('door-dock')).toBe(false);

    // Key pickup prompt & unlock
    const prompt = obj.resolveInteractPrompt({
      playerX: 5.2,
      playerZ: 5.1,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      isTerminalDisabled: () => false,
    });
    expect(prompt?.kind).toBe('pickupKey');
    expect(prompt?.label).toContain('REAR DOCK KEY');

    const pickedKey = obj.pickupKey('key-dock');
    expect(pickedKey.pickedUp).toBe(true);
    expect(obj.isKeyPickedUp('key-dock')).toBe(true);
    expect(obj.isDoorUnlocked('door-dock')).toBe(true);

    // unlockDoors from terminal is idempotent
    expect(obj.unlockDoors(['door-dock'])).toEqual([]);

    obj.pickupBriefcase();
    expect(obj.getObjectiveBanner()).toContain('HARBOR PIER');
  });

  it('requires all listed objectives[] before extraction unlocks and prioritizes mercy, tool, and breach prompts', () => {
    const multiObj: CompoundData = {
      ...dockyard,
      lockedDoors: [],
      objective: null,
      objectives: [
        { id: 'obj-erased', label: 'ERASED FILE', x: 5, z: 0, floor: 0 },
        { id: 'obj-dockyard', label: 'DOCKYARD TRANSFER', x: 10, z: 0, floor: 0 },
      ],
      extraction: { x: 0, z: -10, radius: 3 },
      extractionLabel: 'SNOWCAT · RIDGE',
    };

    const gm = createGuardManager(multiObj);
    const obj = createObjectiveController(multiObj);
    expect(obj.reset(gm.guards)).toBeNull();
    expect(obj.officeUnlocked).toBe(true);
    expect(obj.allObjectivesSecured).toBe(false);

    // First objective alone does NOT unlock extraction
    expect(obj.findInteractableObjective(5, 0, 0)?.id).toBe('obj-erased');
    expect(obj.pickupObjective('obj-erased')).toBe(true);
    expect(obj.allObjectivesSecured).toBe(false);
    expect(obj.checkExtraction(0, -10, 0)).toBe(false);

    // Second objective completes set and unlocks extraction
    expect(obj.pickupObjective('obj-dockyard')).toBe(true);
    expect(obj.allObjectivesSecured).toBe(true);
    expect(obj.getObjectiveBanner()).toContain('SNOWCAT');
    expect(obj.checkExtraction(0, -10, 0)).toBe(true);

    // Prompt priority: takedown > mercy > pickupTool > breachFence > pickupBriefcase
    const mercyPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      nearbyMercy: { id: 'mercy-1', label: 'Mercy' },
      nearbyTool: { id: 't1', kind: 'wireCutters', label: 'Wire Cutters', x: 0, z: 0, floor: 0 },
      nearbyBreach: { id: 'b1', label: 'CUT FENCE', actionable: true },
      isTerminalDisabled: () => false,
    });
    expect(mercyPrompt?.kind).toBe('mercy');

    const toolPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      nearbyTool: { id: 't1', kind: 'wireCutters', label: 'Wire Cutters', x: 0, z: 0, floor: 0 },
      nearbyBreach: { id: 'b1', label: 'CUT FENCE', actionable: true },
      isTerminalDisabled: () => false,
    });
    expect(toolPrompt?.kind).toBe('pickupTool');

    const breachPrompt = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      nearbyBreach: { id: 'b1', label: 'CUT FENCE', actionable: true },
      isTerminalDisabled: () => false,
    });
    expect(breachPrompt?.kind).toBe('breachFence');
  });
});
