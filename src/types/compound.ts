export type FloorLevel = 0 | 1;

export type ColliderFloor = FloorLevel | 'all';

export type CutawayLayer = 'roof' | 'upperFloor';

export interface Vec2 {
  x: number;
  z: number;
}

export interface RectBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floor: ColliderFloor;
  /** Height in meters above floor base (defaults to 3.0 = full cover). */
  height?: number;
  /** Whether this collider blocks sightlines & shots (false for railings and thin light poles). */
  blocksSight?: boolean;
  /** Optional dynamic active toggle (e.g. locked doors set to false once unlocked). Defaults to true. */
  active?: boolean;
}

export interface WallDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  y?: number;
  floor: ColliderFloor;
  color?: string;
  blackCap?: boolean;
  buildingId?: string;
  cutawayLayer?: CutawayLayer;
  isRailing?: boolean;
}

export interface SlabDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  thickness: number;
  y: number;
  color: string;
  buildingId: string;
  cutawayLayer: CutawayLayer;
  walkableFloor?: FloorLevel;
}

export interface RampDef {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  startY: number;
  endY: number;
  axis: 'x' | 'z';
  /** Direction along `axis` in which elevation increases (+1 = towards max, -1 = towards min). */
  direction: 1 | -1;
  buildingId?: string;
}

export type PropKind =
  | 'container'
  | 'car'
  | 'van'
  | 'dumpster'
  | 'locker'
  | 'crate'
  | 'desk'
  | 'fencePost'
  | 'lightPole'
  | 'roofUnit';

export interface PropDef {
  id: string;
  kind: PropKind;
  x: number;
  z: number;
  y?: number;
  width: number;
  height: number;
  depth: number;
  color: string;
  floor: ColliderFloor;
  solid?: boolean;
  buildingId?: string;
  cutawayLayer?: CutawayLayer;
  accentColor?: string;
}

export interface LightDef {
  id: string;
  kind: 'sodium' | 'crimson' | 'interior';
  x: number;
  y: number;
  z: number;
  color: string;
  intensity: number;
  distance: number;
  decay?: number;
  buildingId?: string;
  cutawayLayer?: CutawayLayer;
}

export interface BuildingCutawayDef {
  id: string;
  name: string;
  footprint: RectBounds;
  upperFloorY: number;
  roofY: number;
  /** Threshold coordinates where approaching from outside peeks inside early. */
  doorways?: Vec2[];
}

export type EscalationState = 'Patrol' | 'Suspicious' | 'Investigating' | 'Alert';

export type GuardRole = 'patrol' | 'security';

export interface GuardSpawnDef {
  id: string;
  name?: string;
  role?: GuardRole;
  x: number;
  z: number;
  floor: FloorLevel;
  yaw?: number;
  buildingId?: string;
  patrolWaitSec?: number;
  waypoints: Vec2[];
}

export interface CameraDef {
  id: string;
  x: number;
  y: number;
  z: number;
  floor?: FloorLevel;
  yaw: number;
  sweepDeg: number;
  range?: number;
  fovDeg?: number;
  sweepSpeedDeg?: number;
  terminalId?: string;
  buildingId?: string;
}

export interface LockedDoorDef {
  id: string;
  label?: string;
  x: number;
  z: number;
  y?: number;
  width: number;
  depth: number;
  height: number;
  floor: FloorLevel;
  buildingId?: string;
  cutawayLayer?: CutawayLayer;
}

export interface HidingSpotDef {
  id: string;
  propId: string;
  x: number;
  z: number;
  floor: FloorLevel;
}

export interface TerminalLinkDef {
  id: string;
  x: number;
  z: number;
  floor: FloorLevel;
  cameraIds: string[];
}

export interface ObjectiveDef {
  id: string;
  label: string;
  x: number;
  z: number;
  floor: FloorLevel;
}

export interface ExtractionDef {
  x: number;
  z: number;
  radius: number;
}

export interface CompoundData {
  id: string;
  name: string;
  bounds: RectBounds;
  spawn: Vec2 & { floor: FloorLevel; yaw: number };
  buildings: BuildingCutawayDef[];
  walls: WallDef[];
  slabs: SlabDef[];
  ramps: RampDef[];
  props: PropDef[];
  lights: LightDef[];
  // Forward-compatible BETA 2-3 fields
  guards: GuardSpawnDef[];
  cameras: CameraDef[];
  hidingSpots: HidingSpotDef[];
  terminalLinks: TerminalLinkDef[];
  lockedDoors?: LockedDoorDef[];
  objective: ObjectiveDef | null;
  extraction: ExtractionDef | null;
}
