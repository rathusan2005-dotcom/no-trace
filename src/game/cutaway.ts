import type { BuildingCutawayDef, FloorLevel, RampDef } from '../types/compound';

export const DOOR_PEEK_RADIUS = 4.2;
export const RAMP_UPPER_PEEK_Y = 0.2;
export const RAMP_APPROACH_PAD = 1.4;

export interface CutawayTargets {
  roofOpacity: number;
  upperFloorOpacity: number;
}

export interface CutawayContext {
  playerY?: number;
  ramps?: readonly RampDef[];
}

export function getCutawayTargets(
  playerX: number,
  playerZ: number,
  floor: FloorLevel,
  building: BuildingCutawayDef,
  context?: CutawayContext,
): CutawayTargets {
  const { minX, maxX, minZ, maxZ } = building.footprint;
  const inside =
    playerX >= minX &&
    playerX <= maxX &&
    playerZ >= minZ &&
    playerZ <= maxZ;

  if (!inside) {
    // When context is supplied (live play), approaching any building doorway peels back
    // the roof early so the player can read guards inside before stepping across the threshold.
    if (context && floor === 0 && building.doorways && building.doorways.length > 0) {
      const peekRadiusSq = DOOR_PEEK_RADIUS * DOOR_PEEK_RADIUS;
      for (const door of building.doorways) {
        const dx = playerX - door.x;
        const dz = playerZ - door.z;
        if (dx * dx + dz * dz <= peekRadiusSq) {
          return { roofOpacity: 0, upperFloorOpacity: 0 };
        }
      }
    }
    return { roofOpacity: 1, upperFloorOpacity: 1 };
  }

  // Approaching or stepping onto an interior ramp reveals 2F early so you can scout upstairs before climbing
  if (floor === 0 && context?.ramps) {
    for (const r of context.ramps) {
      if (r.buildingId && r.buildingId !== building.id) continue;
      const nearRampFoot =
        playerX >= r.minX - RAMP_APPROACH_PAD &&
        playerX <= r.maxX + RAMP_APPROACH_PAD &&
        playerZ >= r.minZ - RAMP_APPROACH_PAD &&
        playerZ <= r.maxZ + RAMP_APPROACH_PAD;
      const onRamp =
        playerX >= r.minX &&
        playerX <= r.maxX &&
        playerZ >= r.minZ &&
        playerZ <= r.maxZ;
      if (nearRampFoot || (onRamp && (context.playerY ?? 0) >= RAMP_UPPER_PEEK_Y)) {
        return { roofOpacity: 0, upperFloorOpacity: 1 };
      }
    }
  }

  return {
    roofOpacity: 0,
    upperFloorOpacity: floor === 0 ? 0 : 1,
  };
}
