import type {
  CompoundData,
  FloorLevel,
  HidingSpotDef,
  LockedDoorDef,
  TerminalLinkDef,
} from '../types/compound';
import type { BodyRuntime } from './bodies';
import type { GuardRuntime } from './guards';

export const BRIEFCASE_INTERACT_RANGE = 2.25;
export const TERMINAL_INTERACT_RANGE = 2.35;
export const LOCKED_DOOR_HINT_RANGE = 2.15;

export type InteractActionKind =
  | 'hideBody'
  | 'dropBody'
  | 'takedown'
  | 'pickupBriefcase'
  | 'disableTerminal'
  | 'dragBody'
  | 'lockedDoorInfo';

export interface InteractPrompt {
  kind: InteractActionKind;
  label: string;
  targetId: string;
  actionable: boolean;
}

export interface KeyholderUnlockEvent {
  unlockedOffice: boolean;
  doorIds: string[];
}

export interface ObjectiveController {
  readonly keyholderGuardId: string | null;
  readonly officeUnlocked: boolean;
  readonly briefcaseSecured: boolean;
  readonly extracted: boolean;
  reset(guards: readonly GuardRuntime[], rng?: () => number): string | null;
  onGuardNeutralized(guardId: string): KeyholderUnlockEvent;
  canPickupBriefcase(playerX: number, playerZ: number, playerFloor: FloorLevel): boolean;
  pickupBriefcase(): boolean;
  findNearbyLockedDoor(playerX: number, playerZ: number, playerFloor: FloorLevel): LockedDoorDef | null;
  findInteractableTerminal(
    playerX: number,
    playerZ: number,
    playerFloor: FloorLevel,
    isDisabled: (terminalId: string) => boolean,
  ): TerminalLinkDef | null;
  checkExtraction(playerX: number, playerZ: number, playerFloor: FloorLevel): boolean;
  getObjectiveBanner(): string;
  resolveInteractPrompt(ctx: {
    playerX: number;
    playerZ: number;
    playerFloor: FloorLevel;
    draggedBodyId: string | null;
    availableHidingSpot: HidingSpotDef | null;
    takedownTarget: GuardRuntime | null;
    draggableBody: BodyRuntime | null;
    isTerminalDisabled: (terminalId: string) => boolean;
  }): InteractPrompt | null;
}

export function createObjectiveController(compound: CompoundData): ObjectiveController {
  let keyholderGuardId: string | null = null;
  let officeUnlocked = (compound.lockedDoors?.length ?? 0) === 0;
  let briefcaseSecured = false;
  let extracted = false;

  const canPickupBriefcase = (
    playerX: number,
    playerZ: number,
    playerFloor: FloorLevel,
  ): boolean => {
    if (briefcaseSecured || !compound.objective) return false;
    if (!officeUnlocked) return false;
    if (playerFloor !== compound.objective.floor) return false;
    const dist = Math.hypot(
      playerX - compound.objective.x,
      playerZ - compound.objective.z,
    );
    return dist <= BRIEFCASE_INTERACT_RANGE;
  };

  const findNearbyLockedDoor = (
    playerX: number,
    playerZ: number,
    playerFloor: FloorLevel,
  ): LockedDoorDef | null => {
    if (officeUnlocked) return null;
    for (const d of compound.lockedDoors ?? []) {
      if (d.floor !== playerFloor) continue;
      const dist = Math.hypot(playerX - d.x, playerZ - d.z);
      if (dist <= LOCKED_DOOR_HINT_RANGE) return d;
    }
    return null;
  };

  const findInteractableTerminal = (
    playerX: number,
    playerZ: number,
    playerFloor: FloorLevel,
    isDisabled: (terminalId: string) => boolean,
  ): TerminalLinkDef | null => {
    for (const t of compound.terminalLinks) {
      if (t.floor !== playerFloor) continue;
      if (isDisabled(t.id)) continue;
      const dist = Math.hypot(playerX - t.x, playerZ - t.z);
      if (dist <= TERMINAL_INTERACT_RANGE) return t;
    }
    return null;
  };

  return {
    get keyholderGuardId() {
      return keyholderGuardId;
    },

    get officeUnlocked() {
      return officeUnlocked;
    },

    get briefcaseSecured() {
      return briefcaseSecured;
    },

    get extracted() {
      return extracted;
    },

    reset(guards: readonly GuardRuntime[], rng: () => number = Math.random) {
      briefcaseSecured = false;
      extracted = false;
      const hasLockedDoors = (compound.lockedDoors?.length ?? 0) > 0;
      officeUnlocked = !hasLockedDoors;

      if (!hasLockedDoors || guards.length === 0) {
        keyholderGuardId = null;
        return null;
      }

      // Exclude Security Room operator so camera icon and key icon never stack
      const eligible = guards.filter((g) => g.role !== 'security');
      const pool = eligible.length > 0 ? eligible : guards;
      const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
      keyholderGuardId = pool[idx].id;
      return keyholderGuardId;
    },

    onGuardNeutralized(guardId: string): KeyholderUnlockEvent {
      if (!officeUnlocked && keyholderGuardId !== null && guardId === keyholderGuardId) {
        officeUnlocked = true;
        return {
          unlockedOffice: true,
          doorIds: (compound.lockedDoors ?? []).map((d) => d.id),
        };
      }
      return { unlockedOffice: false, doorIds: [] };
    },

    canPickupBriefcase,

    pickupBriefcase() {
      if (briefcaseSecured || !compound.objective || !officeUnlocked) return false;
      briefcaseSecured = true;
      return true;
    },

    findNearbyLockedDoor,
    findInteractableTerminal,

    checkExtraction(playerX: number, playerZ: number, playerFloor: FloorLevel) {
      if (!briefcaseSecured || extracted || !compound.extraction) return false;
      if (playerFloor !== 0) return false;
      const dist = Math.hypot(
        playerX - compound.extraction.x,
        playerZ - compound.extraction.z,
      );
      if (dist <= compound.extraction.radius) {
        extracted = true;
        return true;
      }
      return false;
    },

    getObjectiveBanner() {
      if (extracted) return 'INFILTRATION COMPLETE';
      if (briefcaseSecured) return 'EXTRACT AT VAN · SOUTH GATE';
      if (!officeUnlocked) return 'NEUTRALIZE KEYHOLDER · UNLOCK 2F OFFICE';
      return 'SECURE BRIEFCASE · 2F OFFICE';
    },

    resolveInteractPrompt(ctx): InteractPrompt | null {
      // 1. If currently dragging a body: Hide Body (if near Hiding Spot) or Drop Body
      if (ctx.draggedBodyId !== null) {
        if (ctx.availableHidingSpot) {
          return {
            kind: 'hideBody',
            label: 'HIDE BODY',
            targetId: ctx.availableHidingSpot.id,
            actionable: true,
          };
        }
        return {
          kind: 'dropBody',
          label: 'DROP BODY',
          targetId: ctx.draggedBodyId,
          actionable: true,
        };
      }

      // 2. Silent Takedown (highest priority when not dragging)
      if (ctx.takedownTarget) {
        return {
          kind: 'takedown',
          label: 'SILENT TAKEDOWN',
          targetId: ctx.takedownTarget.id,
          actionable: true,
        };
      }

      // 3. Primary Objective Briefcase
      if (canPickupBriefcase(ctx.playerX, ctx.playerZ, ctx.playerFloor) && compound.objective) {
        return {
          kind: 'pickupBriefcase',
          label: 'TAKE BRIEFCASE',
          targetId: compound.objective.id,
          actionable: true,
        };
      }

      // 4. Security Terminal
      const term = findInteractableTerminal(
        ctx.playerX,
        ctx.playerZ,
        ctx.playerFloor,
        ctx.isTerminalDisabled,
      );
      if (term) {
        return {
          kind: 'disableTerminal',
          label: 'DISABLE CAMERAS',
          targetId: term.id,
          actionable: true,
        };
      }

      // 5. Drag nearby unhidden body
      if (ctx.draggableBody) {
        return {
          kind: 'dragBody',
          label: 'DRAG BODY',
          targetId: ctx.draggableBody.guardId,
          actionable: true,
        };
      }

      // 6. Informative locked door hint
      const lockedDoor = findNearbyLockedDoor(ctx.playerX, ctx.playerZ, ctx.playerFloor);
      if (lockedDoor) {
        return {
          kind: 'lockedDoorInfo',
          label: 'LOCKED · NEED OFFICE KEY',
          targetId: lockedDoor.id,
          actionable: false,
        };
      }

      return null;
    },
  };
}
