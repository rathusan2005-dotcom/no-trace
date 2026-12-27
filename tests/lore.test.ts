import { describe, expect, it } from 'vitest';
import dockyardRaw from '../src/compounds/dockyard.json';
import smugglersRaw from '../src/compounds/smugglers-haven.json';
import { createGuardManager } from '../src/game/guards';
import { createLoreManager } from '../src/game/lore';
import { createObjectiveController } from '../src/game/objectives';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardRaw as unknown as CompoundData;
const smugglers = smugglersRaw as unknown as CompoundData;

describe('lore manager & compound story data integrity', () => {
  it('finds nearby lore on matching floor and tracks read ids', () => {
    const mgr = createLoreManager(dockyard.loreItems ?? []);
    const first = (dockyard.loreItems ?? [])[0];
    expect(first).toBeDefined();

    expect(mgr.findNearbyLore(first.x - 10, first.z, first.floor)).toBeNull();
    expect(mgr.findNearbyLore(first.x, first.z, 1)).toBeNull();
    expect(mgr.findNearbyLore(first.x + 0.5, first.z, first.floor)?.id).toBe(first.id);

    expect(mgr.isRead(first.id)).toBe(false);
    mgr.markRead(first.id);
    expect(mgr.isRead(first.id)).toBe(true);
    expect(mgr.getReadIds()).toEqual([first.id]);

    mgr.reset();
    expect(mgr.getReadIds()).toEqual([]);
  });

  it('places readLore prompt below dragBody and above lockedDoorInfo', () => {
    const gm = createGuardManager(dockyard);
    const obj = createObjectiveController(dockyard);
    obj.reset(gm.guards, () => 0.1);
    const lore = dockyard.loreItems![0];

    const promptRead = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: null,
      nearbyLore: lore,
      isTerminalDisabled: () => false,
    });
    expect(promptRead?.kind).toBe('readLore');
    expect(promptRead?.targetId).toBe(lore.id);
    expect(promptRead?.actionable).toBe(true);

    const promptDrag = obj.resolveInteractPrompt({
      playerX: 0,
      playerZ: 0,
      playerFloor: 0,
      draggedBodyId: null,
      availableHidingSpot: null,
      takedownTarget: null,
      draggableBody: {
        guardId: 'g1',
        x: 0,
        y: 0,
        z: 0,
        floor: 0,
        yaw: 0,
        hidden: false,
        hiddenSpotId: null,
        fallProgress: 1,
      } as never,
      nearbyLore: lore,
      isTerminalDisabled: () => false,
    });
    expect(promptDrag?.kind).toBe('dragBody');
  });

  it('keeps all M1 and M2 loreItems & overheardDialogues inside bounds with valid guardIds', () => {
    for (const compound of [dockyard, smugglers]) {
      const loreItems = compound.loreItems ?? [];
      const overheard = compound.overheardDialogues ?? [];
      expect(loreItems.length).toBeGreaterThanOrEqual(3);
      expect(overheard.length).toBeGreaterThanOrEqual(2);

      const guardIds = new Set(compound.guards.map((g) => g.id));
      for (const item of loreItems) {
        expect(item.x).toBeGreaterThanOrEqual(compound.bounds.minX);
        expect(item.x).toBeLessThanOrEqual(compound.bounds.maxX);
        expect(item.z).toBeGreaterThanOrEqual(compound.bounds.minZ);
        expect(item.z).toBeLessThanOrEqual(compound.bounds.maxZ);
        expect(item.body.length).toBeGreaterThan(0);
      }

      for (const ov of overheard) {
        expect(ov.x).toBeGreaterThanOrEqual(compound.bounds.minX);
        expect(ov.x).toBeLessThanOrEqual(compound.bounds.maxX);
        expect(ov.z).toBeGreaterThanOrEqual(compound.bounds.minZ);
        expect(ov.z).toBeLessThanOrEqual(compound.bounds.maxZ);
        for (const reqId of ov.requiresGuardIds ?? []) {
          expect(guardIds.has(reqId), `${compound.id}: missing guard ${reqId}`).toBe(true);
        }
        for (const line of ov.lines) {
          if (line.guardId) {
            expect(guardIds.has(line.guardId), `${compound.id}: missing line guard ${line.guardId}`).toBe(true);
          }
        }
      }
    }
  });
});
