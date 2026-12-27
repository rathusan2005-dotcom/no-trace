import type {
  AmmoBoxDef,
  BreakerDef,
  CompoundData,
  FloorLevel,
  HidingSpotDef,
  KeyPickupDef,
  LockedDoorDef,
  LoreItemDef,
  SuppressorPickupDef,
  TerminalLinkDef,
} from '../types/compound';
import type { BodyRuntime } from './bodies';
import type { GuardRuntime } from './guards';

export const BRIEFCASE_INTERACT_RANGE = 2.25;
export const TERMINAL_INTERACT_RANGE = 2.35;
export const KEY_PICKUP_RANGE = 2.15;
export const LOCKED_DOOR_HINT_RANGE = 2.15;

export type InteractActionKind =
  | 'hideBody'
  | 'dropBody'
  | 'takedown'
  | 'pickupBriefcase'
  | 'disableTerminal'
  | 'pickupKey'
  | 'pickupSuppressor'
  | 'pickupAmmo'
  | 'sabotageBreaker'
  | 'dragBody'
  | 'readLore'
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

export interface KeyPickupResult {
  pickedUp: boolean;
  doorIds: string[];
  label: string;
}

export interface ObjectiveController {
  readonly keyholderGuardId: string | null;
  readonly officeUnlocked: boolean;
  readonly briefcaseSecured: boolean;
  readonly extracted: boolean;
  reset(guards: readonly GuardRuntime[], rng?: () => number): string | null;
  onGuardNeutralized(guardId: string): KeyholderUnlockEvent;
  isDoorUnlocked(doorId: string): boolean;
  unlockDoors(doorIds: readonly string[]): string[];
  isKeyPickedUp(keyId: string): boolean;
  findInteractableKeyPickup(
    playerX: number,
    playerZ: number,
    playerFloor: FloorLevel,
  ): KeyPickupDef | null;
  pickupKey(keyId: string): KeyPickupResult;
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
    nearbyAmmoBox?: AmmoBoxDef | null;
    nearbySuppressor?: SuppressorPickupDef | null;
    interactableBreaker?: BreakerDef | null;
    nearbyLore?: LoreItemDef | null;
    isTerminalDisabled: (terminalId: string) => boolean;
  }): InteractPrompt | null;
}

export function createObjectiveController(compound: CompoundData): ObjectiveController {
  let keyholderGuardId: string | null = null;
  let briefcaseSecured = false;
  let extracted = false;
  const unlockedDoorIds = new Set<string>();
  const pickedUpKeyIds = new Set<string>();

  const getKeyholderDoors = (): LockedDoorDef[] =>
    (compound.lockedDoors ?? []).filter(
      (d) => (d.unlockBy ?? 'keyholder') === 'keyholder',
    );

  const isOfficeUnlocked = (): boolean => {
    const khDoors = getKeyholderDoors();
    if (khDoors.length === 0) return true;
    return khDoors.every((d) => unlockedDoorIds.has(d.id));
  };

  const canPickupBriefcase = (
    playerX: number,
    playerZ: number,
    playerFloor: FloorLevel,
  ): boolean => {
    if (briefcaseSecured || !compound.objective) return false;
    if (!isOfficeUnlocked()) return false;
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
    for (const d of compound.lockedDoors ?? []) {
      if (unlockedDoorIds.has(d.id)) continue;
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

  const findInteractableKeyPickup = (
    playerX: number,
    playerZ: number,
    playerFloor: FloorLevel,
  ): KeyPickupDef | null => {
    for (const k of compound.keyPickups ?? []) {
      if (pickedUpKeyIds.has(k.id)) continue;
      if (k.floor !== playerFloor) continue;
      const dist = Math.hypot(playerX - k.x, playerZ - k.z);
      if (dist <= KEY_PICKUP_RANGE) return k;
    }
    return null;
  };

  const unlockDoors = (doorIds: readonly string[]): string[] => {
    const newlyUnlocked: string[] = [];
    for (const id of doorIds) {
      if (!unlockedDoorIds.has(id)) {
        unlockedDoorIds.add(id);
        newlyUnlocked.push(id);
      }
    }
    return newlyUnlocked;
  };

  const officeLabel = compound.officeLabel ?? '2F OFFICE';
  const extractionLabel = compound.extractionLabel ?? 'VAN · SOUTH GATE';

  return {
    get keyholderGuardId() {
      return keyholderGuardId;
    },

    get officeUnlocked() {
      return isOfficeUnlocked();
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
      unlockedDoorIds.clear();
      pickedUpKeyIds.clear();

      const khDoors = getKeyholderDoors();
      if (khDoors.length === 0 || guards.length === 0) {
        keyholderGuardId = null;
        return null;
      }

      const marked = guards.filter(
        (g) => g.role !== 'security' && g.keyholderCandidate === true,
      );
      const nonSecurity = guards.filter((g) => g.role !== 'security');
      const pool = marked.length > 0 ? marked : nonSecurity.length > 0 ? nonSecurity : guards;
      const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
      keyholderGuardId = pool[idx].id;
      return keyholderGuardId;
    },

    onGuardNeutralized(guardId: string): KeyholderUnlockEvent {
      if (!isOfficeUnlocked() && keyholderGuardId !== null && guardId === keyholderGuardId) {
        const doorIds = getKeyholderDoors().map((d) => d.id);
        unlockDoors(doorIds);
        return {
          unlockedOffice: true,
          doorIds,
        };
      }
      return { unlockedOffice: false, doorIds: [] };
    },

    isDoorUnlocked(doorId: string) {
      return unlockedDoorIds.has(doorId);
    },

    unlockDoors,

    isKeyPickedUp(keyId: string) {
      return pickedUpKeyIds.has(keyId);
    },

    findInteractableKeyPickup,

    pickupKey(keyId: string): KeyPickupResult {
      const def = (compound.keyPickups ?? []).find((k) => k.id === keyId);
      if (!def || pickedUpKeyIds.has(keyId)) {
        return { pickedUp: false, doorIds: [], label: '' };
      }
      pickedUpKeyIds.add(keyId);
      const newlyUnlocked = unlockDoors(def.doorIds);
      return {
        pickedUp: true,
        doorIds: newlyUnlocked,
        label: def.label,
      };
    },

    canPickupBriefcase,

    pickupBriefcase() {
      if (briefcaseSecured || !compound.objective || !isOfficeUnlocked()) return false;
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
      if (briefcaseSecured) return `EXTRACT AT ${extractionLabel}`;
      if (!isOfficeUnlocked()) return `NEUTRALIZE KEYHOLDER · UNLOCK ${officeLabel}`;
      return `SECURE BRIEFCASE · ${officeLabel}`;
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

      // 5. Key pickup (e.g. Workshop shortcut key)
      const keyPickup = findInteractableKeyPickup(
        ctx.playerX,
        ctx.playerZ,
        ctx.playerFloor,
      );
      if (keyPickup) {
        return {
          kind: 'pickupKey',
          label: `TAKE ${keyPickup.label.toUpperCase()}`,
          targetId: keyPickup.id,
          actionable: true,
        };
      }

      // 5a. Suppressor pickup (unarmed / M3 hook)
      if (ctx.nearbySuppressor) {
        return {
          kind: 'pickupSuppressor',
          label: 'PICK UP SUPPRESSOR',
          targetId: ctx.nearbySuppressor.id,
          actionable: true,
        };
      }

      // 5b. Placed Ammo Box
      if (ctx.nearbyAmmoBox) {
        const cal = ctx.nearbyAmmoBox.caliber === '9mm' ? '9MM' : '.45';
        return {
          kind: 'pickupAmmo',
          label: `LOOT +${ctx.nearbyAmmoBox.amount} ${cal} AMMO`,
          targetId: ctx.nearbyAmmoBox.id,
          actionable: true,
        };
      }

      // 5c. Electrical Breaker Box sabotage
      if (ctx.interactableBreaker) {
        return {
          kind: 'sabotageBreaker',
          label: 'CUT POWER',
          targetId: ctx.interactableBreaker.id,
          actionable: true,
        };
      }

      // 6. Drag nearby unhidden body
      if (ctx.draggableBody) {
        return {
          kind: 'dragBody',
          label: 'DRAG BODY',
          targetId: ctx.draggableBody.guardId,
          actionable: true,
        };
      }

      // 6b. Interactable lore prop (note / manifest / crate / newspaper)
      if (ctx.nearbyLore) {
        return {
          kind: 'readLore',
          label: `READ ${ctx.nearbyLore.label.toUpperCase()}`,
          targetId: ctx.nearbyLore.id,
          actionable: true,
        };
      }

      // 7. Informative locked door hint
      const lockedDoor = findNearbyLockedDoor(ctx.playerX, ctx.playerZ, ctx.playerFloor);
      if (lockedDoor) {
        return {
          kind: 'lockedDoorInfo',
          label: `LOCKED · ${(lockedDoor.label ?? 'NEED KEY').toUpperCase()}`,
          targetId: lockedDoor.id,
          actionable: false,
        };
      }

      return null;
    },
  };
}
