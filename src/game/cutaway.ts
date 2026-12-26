import type { BuildingCutawayDef, FloorLevel } from '../types/compound';

export interface CutawayTargets {
  roofOpacity: number;
  upperFloorOpacity: number;
}

export function getCutawayTargets(
  playerX: number,
  playerZ: number,
  floor: FloorLevel,
  building: BuildingCutawayDef,
): CutawayTargets {
  const { minX, maxX, minZ, maxZ } = building.footprint;
  const inside =
    playerX >= minX &&
    playerX <= maxX &&
    playerZ >= minZ &&
    playerZ <= maxZ;

  if (!inside) {
    return { roofOpacity: 1, upperFloorOpacity: 1 };
  }

  return {
    roofOpacity: 0,
    upperFloorOpacity: floor === 0 ? 0 : 1,
  };
}
