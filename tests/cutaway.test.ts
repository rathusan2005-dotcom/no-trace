import { describe, expect, it } from 'vitest';
import { getCutawayTargets } from '../src/game/cutaway';
import type { BuildingCutawayDef } from '../src/types/compound';

const warehouse: BuildingCutawayDef = {
  id: 'warehouse',
  name: 'Warehouse 04',
  footprint: { minX: 1, maxX: 19, minZ: -16, maxZ: 4 },
  upperFloorY: 3.5,
  roofY: 7.0,
};

describe('getCutawayTargets', () => {
  it('keeps roof and upper floor fully opaque when player is outside the building', () => {
    const targets = getCutawayTargets(-5, 6, 0, warehouse);
    expect(targets).toEqual({ roofOpacity: 1, upperFloorOpacity: 1 });
  });

  it('fades both roof and upper floor when player is inside on ground floor (0)', () => {
    const targets = getCutawayTargets(8.5, 3.2, 0, warehouse);
    expect(targets).toEqual({ roofOpacity: 0, upperFloorOpacity: 0 });
  });

  it('fades only the roof and keeps upper floor solid when player is on upper floor (1)', () => {
    const targets = getCutawayTargets(15, -10, 1, warehouse);
    expect(targets).toEqual({ roofOpacity: 0, upperFloorOpacity: 1 });
  });

  it('restores roof immediately when stepping outside the south doorway', () => {
    const outsideDoor = getCutawayTargets(8.5, 4.6, 0, warehouse);
    expect(outsideDoor).toEqual({ roofOpacity: 1, upperFloorOpacity: 1 });
  });
});
