import * as THREE from 'three';
import {
  createGameAudio,
  detectPlayerSurface,
  type FootstepIntensity,
} from './audio';
import {
  BREAKER_DISPATCH_RADIUS,
  createBreakerManager,
  getNearestGeneratorDistance,
  isMaskedByGenerator,
} from './breakers';
import {
  createBetrayalCutscene,
  getMissionIntroLines,
  getMissionOutroLines,
  getVaultPickupLines,
} from './cutscenes';
import { createDialogueController, type DialogueAnchor, type DialogueSfx } from './dialogue';
import { createLoreManager } from './lore';
import { createOverheardManager } from './overheard';
import { createBodyManager } from './bodies';
import { createCameraManager } from './cameras';
import { resolveCircleAABBs, sampleElevation } from './collision';
import {
  computeAimLaser,
  createCombatController,
  createEmpDartController,
  EMP_DART_MAX_RANGE,
  findTakedownCandidate,
  GUARD_HIT_RADIUS_45,
  GUARD_HIT_RADIUS_9MM,
} from './combat';
import {
  getCutawayTargets,
  isBlackoutEngaged,
  isUnderOverheadSpan,
} from './cutaway';
import {
  computeDarkEntityVisibility,
  computeEffectiveFocusBlend,
  getDarkInteriorAt,
} from './darkness';
import { createFocusController } from './focus';
import { createGuardManager, SPRINT_HEAR_RADIUS } from './guards';
import { HoldResetController } from './holdReset';
import { createImpactFeelController } from './impactFeel';
import { shouldIgnoreGameplayKey } from './input';
import { createLoadoutController, type ActiveTool } from './loadout';
import { computeLurePreview, createLureSystem } from './lure';
import { buildCompoundNavGrids } from './navGrid';
import { createObjectiveController, type InteractPrompt } from './objectives';
import { createRunStatsTracker, type RunSummary } from './ratings';
import {
  loadSettings,
  saveSettings,
  updateSettings,
  type GameSettings,
} from './settings';
import { computeSmokePreview, createSmokeSystem } from './smoke';
import { createStaminaController } from './stamina';
import { createAtmosphereSystem } from '../scene/atmosphere';
import { createBodyVisualManager } from '../scene/bodyMesh';
import { buildCompoundScene } from '../scene/buildCompound';
import { createCombatVfxVisual } from '../scene/combatVfx';
import {
  createNoirPostProcessing,
  VISUAL_MODE_LABELS,
  type VisualStyleMode,
} from '../scene/postProcessing';
import {
  createCameraVisual,
  createGlobalAlarmBeacons,
  type CameraVisual,
} from '../scene/cameraMesh';
import {
  createOrthoCameraRig,
  type IntroCutawayFocus,
} from '../scene/cameraRig';
import { createGuardVisual, type GuardVisual } from '../scene/guardMesh';
import { createLootVisuals } from '../scene/lootMesh';
import { createStealthEffectsVisual } from '../scene/lureMesh';
import { createObjectiveVisuals } from '../scene/objectiveMesh';
import { createPlayerMesh } from '../scene/playerMesh';
import { createSmokeVisualManager } from '../scene/smokeMesh';
import type { CompoundData, EscalationState, FloorLevel } from '../types/compound';
import { createCutsceneOverlay } from '../ui/cutsceneOverlay';
import { createDialogueOverlay } from '../ui/dialogueOverlay';
import { createHud } from '../ui/hud';
import { createLoreModal } from '../ui/loreModal';
import { createPauseModal } from '../ui/pauseModal';
import { createSettingsModal } from '../ui/settingsModal';

export interface GameEngineOptions {
  compounds?: readonly { id: string; name: string }[];
  onSelectCompound?: (compoundId: string) => void;
  onOpenDossier?: () => void;
  onMissionComplete?: (
    compoundId: string,
    summary: RunSummary,
    loreReadIds: string[],
  ) => void;
  onLoreRead?: (compoundId: string, loreReadIds: string[]) => void;
  skipStoryIntro?: boolean;
}

export interface GameEngine {
  start(): void;
  resetInfiltration(): void;
  dispose(): void;
}

const STAND_SPEED = 6.1;
const SPRINT_SPEED = 7.8;
const CROUCH_SPEED = 3.0;
const DRAG_SPEED_MULT = 0.8;
const PLAYER_RADIUS = 0.42;
const MAX_PLAYER_HP = 3;
const RESET_HOLD_SECONDS = 0.6;
const MAX_AIM_LEAD = 0.95;
const FOCUS_TIME_SCALE = 0.5;
const SPRINT_RIPPLE_INTERVAL = 0.34;

export function createGameEngine(
  container: HTMLElement,
  compound: CompoundData,
  options: GameEngineOptions = {},
): GameEngine {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
  );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 0.96;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04070c);

  const built = buildCompoundScene(compound);
  scene.add(built.root);

  const atmosphere = createAtmosphereSystem(compound);
  scene.add(atmosphere.root);

  const forceUnarmed =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('unarmed') === '1';
  const navGrids = buildCompoundNavGrids(compound, built.colliders);
  const guardManager = createGuardManager(compound, built.colliders, navGrids);
  const combatCtrl = createCombatController();
  const loadoutCtrl = createLoadoutController(compound, { forceUnarmed });
  const empCtrl = createEmpDartController(compound.loadout?.empDarts ?? 1);
  const smokeSystem = createSmokeSystem(compound.loadout?.smokeCanisters ?? 2);
  const bodyManager = createBodyManager(compound.hidingSpots);
  const cameraManager = createCameraManager(compound, built.colliders);
  const objectiveCtrl = createObjectiveController(compound);
  const breakerManager = createBreakerManager(compound);
  const focusCtrl = createFocusController();
  const impactFeel = createImpactFeelController();
  const lureSystem = createLureSystem();
  const staminaCtrl = createStaminaController();
  const audio = createGameAudio();
  const runStats = createRunStatsTracker();
  const dialogueCtrl = createDialogueController();
  const overheardMgr = createOverheardManager(compound.overheardDialogues ?? []);
  const loreMgr = createLoreManager(compound.loreItems ?? []);
  const betrayalCutscene = createBetrayalCutscene();

  const cameraRig = createOrthoCameraRig(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
  );

  const postProcessing = createNoirPostProcessing(
    renderer,
    scene,
    cameraRig.camera,
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
  );

  const playerMesh = createPlayerMesh();
  scene.add(playerMesh.root);

  const guardVisuals: GuardVisual[] = [];
  for (const g of guardManager.guards) {
    const visual = createGuardVisual(g.id);
    scene.add(visual.root);
    guardVisuals.push(visual);
  }

  const cameraVisuals: CameraVisual[] = [];
  for (const cam of cameraManager.cameras) {
    const visual = createCameraVisual(cam);
    scene.add(visual.root);
    cameraVisuals.push(visual);
  }

  const globalBeacons = createGlobalAlarmBeacons(compound);
  scene.add(globalBeacons.root);

  const bodyVisuals = createBodyVisualManager();
  scene.add(bodyVisuals.root);

  const objectiveVisuals = createObjectiveVisuals(compound);
  scene.add(objectiveVisuals.root);

  const lootVisuals = createLootVisuals(
    compound,
    loadoutCtrl.getActiveSuppressorPickups(),
  );
  scene.add(lootVisuals.root);

  const effectsVisual = createStealthEffectsVisual();
  scene.add(effectsVisual.root);

  const combatVfx = createCombatVfxVisual();
  scene.add(combatVfx.root);

  const smokeVisuals = createSmokeVisualManager();
  scene.add(smokeVisuals.root);

  const VISUAL_MODES: readonly VisualStyleMode[] = ['retro', 'cleanInk'];
  let currentSettings: GameSettings = loadSettings();
  let visualMode: VisualStyleMode = currentSettings.visualMode;
  postProcessing.setVisualMode(visualMode);
  audio.setMusicVolume(currentSettings.musicVolume);
  audio.setSfxVolume(currentSettings.sfxVolume);

  const applySettings = (next: GameSettings) => {
    currentSettings = next;
    saveSettings(next);
    if (next.visualMode !== visualMode) {
      visualMode = next.visualMode;
      postProcessing.setVisualMode(visualMode);
    }
    audio.setMusicVolume(next.musicVolume);
    audio.setSfxVolume(next.sfxVolume);
  };

  const cycleVisualMode = () => {
    const idx = VISUAL_MODES.indexOf(visualMode);
    visualMode = VISUAL_MODES[(idx + 1) % VISUAL_MODES.length];
    postProcessing.setVisualMode(visualMode);
    currentSettings = updateSettings({ visualMode });
    showToast(`STYLE · ${VISUAL_MODE_LABELS[visualMode]}`, 'info', 1.6);
  };

  const settingsModal = createSettingsModal(container, {
    initialSettings: currentSettings,
    onChange: applySettings,
  });

  const pauseModal = createPauseModal(container, {
    compoundName: compound.name,
    onResume: () => {
      keys.clear();
      setBgmDuck('none');
    },
    onOpenSettings: () => {
      settingsModal.open(currentSettings);
    },
    onRestart: () => {
      resetInfiltration();
    },
    onOpenDossier: options.onOpenDossier,
  });

  const hud = createHud(container, compound.name, {
    compoundId: compound.id,
    compounds: options.compounds,
    onSelectCompound: options.onSelectCompound,
    onCycleVisualMode: cycleVisualMode,
    onOpenDossier: options.onOpenDossier,
    onOpenPause: () => {
      if (player.alive && !objectiveCtrl.extracted) {
        keys.clear();
        aimingLure = false;
        pauseModal.open();
      }
    },
    onSelectTool: (tool) => {
      if (tool === 'emp') {
        if (empCtrl.charges > 0) {
          activeTool = 'emp';
          aimingLure = false;
          weaponHudTimer = 3.5;
          showToast(`EMP DART READY · ${empCtrl.charges} LEFT`, 'info', 1.5);
        } else {
          showToast('NO EMP DARTS REMAINING', 'warn', 1.6);
        }
      } else if (tool === 'smoke') {
        if (smokeSystem.charges > 0) {
          activeTool = 'smoke';
          aimingLure = false;
          weaponHudTimer = 3.5;
          showToast(
            `SMOKE READY · ${smokeSystem.charges} LEFT (LMB TO THROW)`,
            'info',
            1.6,
          );
        } else {
          showToast('NO SMOKE CANISTERS REMAINING', 'warn', 1.6);
        }
      } else if (tool === 'loud45') {
        if (loadoutCtrl.getSnapshot().hasLoud45) {
          activeTool = 'loud45';
          aimingLure = false;
          weaponHudTimer = 3.5;
        }
      } else {
        activeTool = loadoutCtrl.getSnapshot().hasSilenced9mm
          ? 'silenced9mm'
          : loadoutCtrl.getDefaultTool();
        weaponHudTimer = 3.5;
      }
    },
    onToggleMute: () => {
      const nextMuted = audio.toggleMute();
      showToast(nextMuted ? 'AUDIO MUTED' : 'AUDIO ENABLED', 'info', 1.4);
    },
  });
  const holdReset = new HoldResetController(RESET_HOLD_SECONDS);

  const player = {
    x: compound.spawn.x,
    y: 0,
    z: compound.spawn.z,
    floor: compound.spawn.floor as FloorLevel,
    yaw: compound.spawn.yaw,
    crouched: false,
    hp: MAX_PLAYER_HP,
    alive: true,
  };

  const keys = new Set<string>();
  let mouseNdcX = 0;
  let mouseNdcY = 0;
  let hasMouseInput = false;
  let focusBlend = 0;
  let lastFocusDepleted = false;
  let hitFlash = 0;
  let activeTool: ActiveTool = loadoutCtrl.getDefaultTool();
  let weaponHudTimer = 3.5;
  let objectiveHudTimer = 5.0;
  let lastObjectiveBanner = '';
  let aimingLure = false;
  let sprintRippleTimer = 0;
  let footstepTimer = 0.08;
  let dragScrapeTimer = 0.14;
  let compoundAlert: EscalationState = 'Patrol';
  let runSummary: RunSummary | null = null;
  let currentPrompt: InteractPrompt | null = null;
  let toastText: string | null = null;
  let toastTone: 'info' | 'warn' | 'alert' = 'info';
  let toastTimer = 0;
  let rafId: number | null = null;
  let lastTime = 0;
  let elapsedTime = 0;
  let flashlightOn = false;
  let lastLocationName = '';
  let locationBannerTimer = 0;
  let godMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('god') === '1';
  const blackoutOpacities = new Map<string, number>();

  // Story / Lore / Cutscene runtime state
  let hasPlayedStoryIntro = Boolean(options.skipStoryIntro);
  let storyIntroActive = false;
  let pendingKeyholderFocus: IntroCutawayFocus | null = null;
  let m1OutroActive = false;
  let m1OutroDone = false;
  let betrayalDone = false;
  let lastCutsceneDuck: 'none' | 'duck' | 'silence' = 'none';

  const setBgmDuck = (mode: 'none' | 'duck' | 'silence') => {
    if (mode !== lastCutsceneDuck) {
      lastCutsceneDuck = mode;
      audio.setCutsceneBgmDuck(mode);
    }
  };

  const dispatchDialogueSfx = (sfx: DialogueSfx | 'takedown' | 'radio_static') => {
    if (sfx === 'radio_click') audio.playRadioClick();
    else if (sfx === 'bag_crinkle') audio.playBagCrinkle();
    else if (sfx === 'crt_static') audio.playCrtStatic();
    else if (sfx === 'takedown') audio.playTakedown();
    else if (sfx === 'radio_static') audio.playRadioStatic();
  };

  const dialogueOverlay = createDialogueOverlay(container);
  const loreModal = createLoreModal(container, () => {
    keys.clear();
  });
  const cutsceneOverlay = createCutsceneOverlay(container, {
    onAdvance: () => {
      if (betrayalCutscene.state.active) {
        betrayalCutscene.advance();
        if (betrayalCutscene.state.done) {
          betrayalDone = true;
        }
      }
    },
    onSkip: () => {
      if (betrayalCutscene.state.active) {
        betrayalCutscene.skipToEnd();
        betrayalDone = true;
      }
    },
  });

  const resolveDialogueAnchor = (
    anchor: DialogueAnchor,
  ): { x: number; y: number; z: number } | null => {
    if (anchor.kind === 'player') {
      return { x: player.x, y: player.y + (player.crouched ? 1.55 : 1.95), z: player.z };
    }
    if (anchor.kind === 'guard') {
      const g = guardManager.guards.find((cand) => cand.id === anchor.guardId);
      if (!g || !g.alive) return null;
      return { x: g.x, y: g.y + 2.05, z: g.z };
    }
    if (anchor.kind === 'world') {
      return { x: anchor.x, y: anchor.y, z: anchor.z };
    }
    return null;
  };

  const showToast = (
    text: string,
    tone: 'info' | 'warn' | 'alert' = 'info',
    duration = 3.2,
  ) => {
    toastText = text;
    toastTone = tone;
    toastTimer = duration;
  };

  const getLureAimCoords = () => {
    let aimX = player.x + Math.sin(player.yaw) * 5.0;
    let aimZ = player.z + Math.cos(player.yaw) * 5.0;
    if (hasMouseInput) {
      const aim = cameraRig.getAimPoint(mouseNdcX, mouseNdcY, player.y);
      if (aim) {
        aimX = aim.x;
        aimZ = aim.z;
      }
    }
    return { aimX, aimZ };
  };

  const getCutawayOpacityAt = (x: number, z: number, floor: FloorLevel): number => {
    for (const b of compound.buildings) {
      const fp = b.footprint;
      const inFootprint =
        x >= fp.minX && x <= fp.maxX && z >= fp.minZ && z <= fp.maxZ;
      if (!inFootprint) continue;
      const runtime = built.cutaways.get(b.id);
      if (!runtime) continue;
      if (floor === 1) {
        return runtime.currentUpperOpacity * (1 - runtime.currentRoofOpacity);
      }
      return Math.max(0, 1 - runtime.currentRoofOpacity);
    }
    return 1;
  };

  const applyCutawaysForFocus = (
    fx: number,
    fy: number,
    fz: number,
    floor: FloorLevel,
    immediate: boolean,
    dt: number,
  ): number => {
    const fadeAlpha = immediate ? 1 : 1 - Math.exp(-14 * dt);
    let activeUpperOpacity = floor === 1 ? 1 : 0;
    let foundInside = false;
    for (const building of compound.buildings) {
      const runtime = built.cutaways.get(building.id);
      if (!runtime) continue;
      const targets = getCutawayTargets(fx, fz, floor, building, {
        playerY: fy,
        ramps: compound.ramps,
        slabs: compound.slabs,
      });
      const nextRoof =
        runtime.currentRoofOpacity +
        (targets.roofOpacity - runtime.currentRoofOpacity) * fadeAlpha;
      const nextUpper =
        runtime.currentUpperOpacity +
        (targets.upperFloorOpacity - runtime.currentUpperOpacity) * fadeAlpha;
      built.setCutawayOpacity(building.id, nextRoof, nextUpper);

      const fp = building.footprint;
      if (fx >= fp.minX && fx <= fp.maxX && fz >= fp.minZ && fz <= fp.maxZ) {
        activeUpperOpacity = nextUpper * (1 - nextRoof);
        foundInside = true;
      } else if (!foundInside && targets.roofOpacity === 0) {
        activeUpperOpacity = nextUpper * (1 - nextRoof);
      }

      if (building.darkInterior) {
        const targetBlackout = isBlackoutEngaged(fx, fz, floor, building) ? 1 : 0;
        const prevBlackout = blackoutOpacities.get(building.id) ?? 0;
        const nextBlackout = prevBlackout + (targetBlackout - prevBlackout) * fadeAlpha;
        blackoutOpacities.set(building.id, nextBlackout);
        built.setBlackoutOpacity(building.id, nextBlackout);
      }
    }

    for (const span of built.overheadSpans) {
      const targetSpan = isUnderOverheadSpan(fx, fz, floor, span.slab) ? 0.26 : 1.0;
      const nextSpan = span.currentOpacity + (targetSpan - span.currentOpacity) * fadeAlpha;
      built.setOverheadSpanOpacity(span.slab.id, nextSpan);
    }

    return activeUpperOpacity;
  };

  const buildLoadoutHudProps = () => {
    const snap = loadoutCtrl.getSnapshot();
    const activeLowAmmo =
      (activeTool === 'silenced9mm' && snap.hasSilenced9mm && snap.silenced9mmAmmo <= 2) ||
      (activeTool === 'loud45' && snap.hasLoud45 && snap.loud45Ammo <= 2);
    return {
      activeTool,
      hasSilenced9mm: snap.hasSilenced9mm,
      silenced9mmAmmo: snap.silenced9mmAmmo,
      hasLoud45: snap.hasLoud45,
      loud45Ammo: snap.loud45Ammo,
      loud45Suppressed: snap.loud45Suppressed,
      hudSettings: currentSettings.hud,
      weaponHudActive:
        weaponHudTimer > 0 || aimingLure || activeTool === 'smoke' || activeLowAmmo,
      objectiveHudActive: objectiveHudTimer > 0 || focusBlend > 0.08,
    };
  };

  const handleGuardNeutralized = (guard: {
    id: string;
    x: number;
    z: number;
    floor: FloorLevel;
  }) => {
    runStats.recordGuardNeutralized();
    loadoutCtrl.spawnGuardDrop(guard);
    const unlock = objectiveCtrl.onGuardNeutralized(guard.id);
    if (unlock.unlockedOffice) {
      for (const doorId of unlock.doorIds) {
        built.setDoorUnlocked(doorId, true);
      }
      audio.playKeyUnlock();
      hud.pushPickupFeed({ text: 'OFFICE KEY ACQUIRED', tone: 'key' });
      showToast('OFFICE KEY ACQUIRED · 2F OFFICE UNLOCKED', 'info', 4.0);
    }
  };

  const resetInfiltration = () => {
    player.x = compound.spawn.x;
    player.y = 0;
    player.z = compound.spawn.z;
    player.floor = compound.spawn.floor;
    player.yaw = compound.spawn.yaw;
    player.crouched = false;
    player.hp = MAX_PLAYER_HP;
    player.alive = true;
    focusBlend = 0;
    lastFocusDepleted = false;
    hitFlash = 0;
    loadoutCtrl.reset();
    activeTool = loadoutCtrl.getDefaultTool();
    weaponHudTimer = 3.5;
    objectiveHudTimer = 5.0;
    lastObjectiveBanner = '';
    hud.clearPickupFeed();
    settingsModal.close();
    pauseModal.close();
    aimingLure = false;
    sprintRippleTimer = 0;
    footstepTimer = 0.08;
    dragScrapeTimer = 0.14;
    compoundAlert = 'Patrol';
    runSummary = null;
    currentPrompt = null;
    toastText = null;
    toastTimer = 0;
    lastLocationName = '';
    locationBannerTimer = 0;
    flashlightOn = false;
    playerMesh.setFlashlight(false);

    guardManager.reset();
    combatCtrl.reset();
    empCtrl.reset(compound.loadout?.empDarts ?? 1);
    smokeSystem.reset(compound.loadout?.smokeCanisters ?? 2);
    bodyManager.reset();
    cameraManager.reset();
    breakerManager.reset();
    focusCtrl.reset();
    impactFeel.reset();
    postProcessing.setImpactEffects(0, 0);
    built.resetDynamicProps();
    cameraRig.clearTrauma();
    combatVfx.reset();
    lureSystem.reset();
    staminaCtrl.reset();
    runStats.reset();
    effectsVisual.reset();
    smokeVisuals.reset();
    bodyVisuals.reset();
    holdReset.reset();
    dialogueCtrl.reset();
    overheardMgr.reset();
    loreMgr.reset();
    loreModal.close();
    betrayalCutscene.reset();
    storyIntroActive = false;
    pendingKeyholderFocus = null;
    m1OutroActive = false;
    m1OutroDone = false;
    betrayalDone = false;
    lastCutsceneDuck = 'none';
    audio.resetRunState();

    // Re-lock dynamic security doors (unless God Mode is active for full compound inspection)
    for (const door of compound.lockedDoors ?? []) {
      built.setDoorUnlocked(door.id, godMode);
    }

    // Roll a fresh random Keyholder (excluding Security Room guard)
    const keyholderId = objectiveCtrl.reset(guardManager.guards);
    guardManager.setKeyholder(keyholderId);

    const keyholderGuard = guardManager.guards.find((g) => g.id === keyholderId) ?? null;
    const introLines = !hasPlayedStoryIntro ? getMissionIntroLines(compound.id) : [];

    if (introLines.length > 0) {
      hasPlayedStoryIntro = true;
      storyIntroActive = true;
      pendingKeyholderFocus = keyholderGuard
        ? {
            x: keyholderGuard.x,
            y: keyholderGuard.y,
            z: keyholderGuard.z,
            floor: keyholderGuard.floor,
          }
        : null;
      cameraRig.snapTo(player.x, player.y, player.z);
      cameraRig.setZoom(8.5);
      applyCutawaysForFocus(player.x, player.y, player.z, player.floor, true, 0);
      dialogueCtrl.enqueueStory(introLines);
      setBgmDuck('duck');
    } else if (keyholderGuard) {
      cameraRig.startIntro(
        {
          x: keyholderGuard.x,
          y: keyholderGuard.y,
          z: keyholderGuard.z,
          floor: keyholderGuard.floor,
        },
        compound.bounds,
        { x: player.x, y: player.y, z: player.z },
      );
      applyCutawaysForFocus(
        keyholderGuard.x,
        keyholderGuard.y,
        keyholderGuard.z,
        keyholderGuard.floor,
        true,
        0,
      );
    } else {
      cameraRig.snapTo(player.x, player.y, player.z);
      applyCutawaysForFocus(player.x, player.y, player.z, player.floor, true, 0);
    }

    playerMesh.setState(player.x, player.y, player.z, player.yaw, player.crouched, 1);

    for (let i = 0; i < guardManager.guards.length; i++) {
      const g = guardManager.guards[i];
      const cut = getCutawayOpacityAt(g.x, g.z, g.floor);
      guardVisuals[i]?.update(
        g,
        built.colliders,
        0,
        cut,
        1,
        player.x,
        player.z,
        cameraRig.isIntroActive(),
      );
    }

    for (let i = 0; i < cameraManager.cameras.length; i++) {
      const cam = cameraManager.cameras[i];
      const cut = getCutawayOpacityAt(cam.x, cam.z, cam.floor);
      cameraVisuals[i]?.update(cam, built.colliders, 0, cut, 0.016);
    }
  };

  resetInfiltration();

  const releaseLureThrow = () => {
    if (!player.alive || objectiveCtrl.extracted || !lureSystem.canThrow()) return;
    const { aimX, aimZ } = getLureAimCoords();
    lureSystem.throwLure(
      player.x,
      player.z,
      player.y,
      player.floor,
      aimX,
      aimZ,
      built.colliders,
      compound.bounds,
    );
    audio.playLureThrow();
  };

  const releaseSmokeThrow = () => {
    if (!player.alive || objectiveCtrl.extracted || !smokeSystem.canThrow()) return;
    const { aimX, aimZ } = getLureAimCoords();
    if (
      smokeSystem.throwSmoke(
        player.x,
        player.z,
        player.y,
        player.floor,
        aimX,
        aimZ,
        built.colliders,
        compound.bounds,
      )
    ) {
      audio.playSmokeThrow();
      weaponHudTimer = 3.5;
      if (smokeSystem.charges <= 0 && activeTool === 'smoke') {
        activeTool = loadoutCtrl.getDefaultTool();
      }
    }
  };

  const fireEmpDart = () => {
    if (
      !player.alive ||
      objectiveCtrl.extracted ||
      cameraRig.isIntroActive() ||
      aimingLure
    ) {
      return;
    }
    if (empCtrl.charges <= 0) {
      showToast('NO EMP DARTS REMAINING', 'warn', 1.6);
      activeTool = loadoutCtrl.getDefaultTool();
      return;
    }
    if (bodyManager.draggedBodyId !== null) {
      bodyManager.dropDrag();
    }

    const shot = empCtrl.fire(
      player.x,
      player.y,
      player.z,
      player.yaw,
      player.floor,
      player.crouched,
      built.colliders,
      guardManager.guards,
      cameraManager.cameras,
    );
    if (!shot.fired) return;

    weaponHudTimer = 3.5;
    audio.playEmpDartFire();
    effectsVisual.spawnEmpTracer(
      shot.fromX,
      shot.fromY,
      shot.fromZ,
      shot.toX,
      shot.toY,
      shot.toZ,
    );
    guardManager.notifyNoise(player.x, player.z, player.floor, shot.shotNoiseRadius);

    if (shot.hitKind === 'camera' && shot.targetId) {
      const looped = cameraManager.loopCamera(shot.targetId);
      if (looped) {
        audio.playEmpCameraLoop();
        lureSystem.spawnSoundRing(
          shot.toX,
          player.y,
          shot.toZ,
          player.floor,
          2.6,
          'emp',
        );
        showToast('CAMERA LOOPED · PERMANENT (ZERO EVIDENCE)', 'info', 2.8);
      }
    } else {
      audio.playBulletImpact('wall');
      showToast('EMP DART · NO CAMERA HIT', 'warn', 1.8);
    }

    if (empCtrl.charges <= 0) {
      activeTool = loadoutCtrl.getDefaultTool();
    }
  };

  const launchPendingKeyholderIntro = () => {
    storyIntroActive = false;
    setBgmDuck('none');
    dialogueCtrl.clearStory();
    dialogueOverlay.render(
      [],
      resolveDialogueAnchor,
      cameraRig.camera,
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
      false,
    );
    if (pendingKeyholderFocus) {
      const kh = pendingKeyholderFocus;
      pendingKeyholderFocus = null;
      cameraRig.startIntro(kh, compound.bounds, {
        x: player.x,
        y: player.y,
        z: player.z,
      });
      applyCutawaysForFocus(kh.x, kh.y, kh.z, kh.floor, true, 0);
    } else {
      cameraRig.setZoom(11.2);
      cameraRig.snapTo(player.x, player.y, player.z);
      applyCutawaysForFocus(player.x, player.y, player.z, player.floor, true, 0);
    }
  };

  const finishM1Outro = () => {
    m1OutroActive = false;
    m1OutroDone = true;
    setBgmDuck('none');
    dialogueCtrl.clearStory();
  };

  const executeInteract = () => {
    if (!player.alive || objectiveCtrl.extracted || cameraRig.isIntroActive()) return;
    if (!currentPrompt || !currentPrompt.actionable) return;

    switch (currentPrompt.kind) {
      case 'hideBody': {
        const spot = compound.hidingSpots.find((s) => s.id === currentPrompt!.targetId);
        const prop = spot ? compound.props.find((p) => p.id === spot.propId) : undefined;
        if (bodyManager.hideDraggedBody(currentPrompt.targetId)) {
          runStats.recordBodyHidden();
          if (spot) {
            built.triggerHidingSpotOpen(spot.propId);
          }
          audio.playHideBody(prop?.kind === 'locker' ? 'locker' : 'dumpster');
          showToast('BODY HIDDEN · ZERO EVIDENCE', 'info', 2.4);
        }
        break;
      }
      case 'dropBody': {
        bodyManager.dropDrag();
        break;
      }
      case 'takedown': {
        const neutralized = guardManager.neutralizeGuard(currentPrompt.targetId);
        if (neutralized) {
          audio.playTakedown();
          impactFeel.triggerTakedown();
          cameraRig.addTrauma(0.24);
          cameraRig.punchZoom(0.26);
          bodyManager.spawnBody(neutralized);
          handleGuardNeutralized(neutralized);
        }
        break;
      }
      case 'sabotageBreaker': {
        const res = breakerManager.sabotageBreaker(currentPrompt.targetId);
        if (res) {
          built.setBreakerSabotaged(res.breaker.propId, true);
          for (const lightId of res.lightIds) {
            built.setLightPowered(lightId, false);
          }
          const camsKilled =
            res.cameraIds.length > 0
              ? cameraManager.disableCameras(res.cameraIds)
              : 0;
          combatVfx.spawnImpactSparks(
            res.breaker.x,
            1.05,
            res.breaker.z,
            player.yaw,
            'camera',
          );
          cameraRig.addTrauma(0.16);
          audio.playBreakerCut();
          lureSystem.spawnSoundRing(
            res.breaker.x,
            0.05,
            res.breaker.z,
            res.breaker.floor,
            3.8,
            'footstep',
          );
          const dispatched = guardManager.dispatchNearestGuardTo(
            res.breaker.x,
            res.breaker.z,
            res.breaker.floor,
            BREAKER_DISPATCH_RADIUS,
          );
          const msg =
            camsKilled > 0
              ? dispatched
                ? 'POWER CUT · LIGHTS & CAMERA OFF (GUARD INVESTIGATING)'
                : 'POWER CUT · LIGHTS & CAMERA OFF'
              : dispatched
                ? 'POWER CUT · LIGHTS OUT (GUARD INVESTIGATING)'
                : 'POWER CUT · LIGHTS OUT';
          showToast(msg, 'info', 3.2);
        }
        break;
      }
      case 'pickupBriefcase': {
        if (objectiveCtrl.pickupBriefcase()) {
          audio.playBriefcasePickup();
          const vaultLines = getVaultPickupLines(compound.id);
          if (vaultLines.length > 0) {
            dialogueCtrl.enqueueStory(vaultLines);
          }
          showToast(
            `BRIEFCASE SECURED · EXTRACT AT ${compound.extractionLabel ?? 'VAN'}`,
            'info',
            3.8,
          );
        }
        break;
      }
      case 'disableTerminal': {
        const term = compound.terminalLinks.find((t) => t.id === currentPrompt!.targetId);
        const count = cameraManager.disableTerminal(currentPrompt.targetId);
        const newlyUnlocked = term?.doorIds?.length
          ? objectiveCtrl.unlockDoors(term.doorIds)
          : [];
        for (const doorId of newlyUnlocked) {
          built.setDoorUnlocked(doorId, true);
        }
        audio.playTerminalDisable();
        runStats.recordTerminalDisabled(count);
        if (newlyUnlocked.length > 0) {
          audio.playKeyUnlock();
          showToast(
            `SECURITY HUB · ${count} CAMERAS OFF & DOCK UNLOCKED`,
            'info',
            3.8,
          );
        } else if (count > 0) {
          showToast(
            `SECURITY TERMINAL · ${count} CAMERAS DISABLED`,
            'info',
            3.4,
          );
        } else {
          showToast('SECURITY TERMINAL · CAMERAS OFFLINE', 'info', 2.4);
        }
        break;
      }
      case 'pickupKey': {
        const res = objectiveCtrl.pickupKey(currentPrompt.targetId);
        if (res.pickedUp) {
          for (const doorId of res.doorIds) {
            built.setDoorUnlocked(doorId, true);
          }
          audio.playKeyUnlock();
          hud.pushPickupFeed({ text: `${res.label.toUpperCase()}`, tone: 'key' });
          showToast(
            `${res.label.toUpperCase()} ACQUIRED · SHORTCUT UNLOCKED`,
            'info',
            3.4,
          );
        }
        break;
      }
      case 'pickupAmmo': {
        const ev = loadoutCtrl.collectAmmoBox(currentPrompt.targetId);
        if (ev) {
          audio.playAmmoPickup();
          hud.pushPickupFeed(ev);
          weaponHudTimer = 3.5;
          if (activeTool === 'unarmed') {
            activeTool = loadoutCtrl.getDefaultTool();
          }
        }
        break;
      }
      case 'pickupSuppressor': {
        const ev = loadoutCtrl.collectSuppressor(currentPrompt.targetId);
        if (ev) {
          audio.playAmmoPickup();
          hud.pushPickupFeed(ev);
          weaponHudTimer = 3.5;
        }
        break;
      }
      case 'dragBody': {
        aimingLure = false;
        if (activeTool === 'smoke') activeTool = loadoutCtrl.getDefaultTool();
        bodyManager.startDrag(currentPrompt.targetId);
        break;
      }
      case 'readLore': {
        const loreItem = loreMgr.getItemById(currentPrompt.targetId);
        if (loreItem) {
          loreMgr.markRead(loreItem.id);
          options.onLoreRead?.(compound.id, loreMgr.getReadIds());
          audio.playPaperRustle();
          keys.clear();
          aimingLure = false;
          loreModal.open(loreItem);
        }
        break;
      }
      default:
        break;
    }
  };

  const fireSilencedPistol = () => {
    if (
      !player.alive ||
      objectiveCtrl.extracted ||
      pauseModal.isOpen() ||
      settingsModal.isOpen() ||
      storyIntroActive ||
      m1OutroActive ||
      betrayalCutscene.state.active ||
      loreModal.isOpen() ||
      cameraRig.isIntroActive() ||
      aimingLure ||
      activeTool === 'smoke'
    ) {
      return;
    }

    if (activeTool === 'unarmed') {
      weaponHudTimer = 3.5;
      showToast('UNARMED · USE [E] TAKEDOWN', 'warn', 1.6);
      return;
    }

    if (!combatCtrl.canFire()) return;

    const ammoAttempt = loadoutCtrl.consumeFirearmShot(activeTool);
    if (!ammoAttempt.ok) {
      weaponHudTimer = 3.5;
      if (ammoAttempt.reason === 'empty') {
        audio.playDryFire();
        showToast(
          ammoAttempt.weapon === 'silenced9mm' ? 'OUT OF 9MM AMMO' : 'OUT OF .45 AMMO',
          'warn',
          1.6,
        );
      } else {
        showToast('UNARMED · USE [E] TAKEDOWN', 'warn', 1.6);
      }
      return;
    }

    // Auto-drop dragged body on Left-Click so players are never jammed in combat
    if (bodyManager.draggedBodyId !== null) {
      bodyManager.dropDrag();
    }

    const is45 = ammoAttempt.weapon === 'loud45';
    const shot = combatCtrl.fire(
      player.x,
      player.y,
      player.z,
      player.yaw,
      player.floor,
      player.crouched,
      built.colliders,
      guardManager.guards,
      cameraManager.cameras,
      undefined,
      ammoAttempt.noiseRadius,
      is45 ? GUARD_HIT_RADIUS_45 : GUARD_HIT_RADIUS_9MM,
    );
    if (!shot.fired) return;

    weaponHudTimer = 3.5;
    runStats.recordShotFired();
    if (ammoAttempt.suppressed) {
      audio.playSilencedShot();
      cameraRig.addTrauma(is45 ? 0.26 : 0.14);
      if (is45) cameraRig.punchZoom(0.18);
      combatVfx.spawnMuzzleFlash(shot.fromX, shot.fromY, shot.fromZ, player.yaw, is45);
    } else {
      audio.playLoudPistolShot();
      cameraRig.addTrauma(0.42);
      cameraRig.punchZoom(0.28);
      combatVfx.spawnMuzzleFlash(shot.fromX, shot.fromY, shot.fromZ, player.yaw, true);
    }
    playerMesh.triggerRecoil();
    const shotSurf = detectPlayerSurface(
      player.x,
      player.z,
      player.y,
      player.floor,
      compound,
    );
    audio.playBrassClink(shotSurf);
    combatVfx.spawnBrassCasing(
      player.x,
      player.y + (player.crouched ? 0.72 : 1.07),
      player.z,
      player.yaw,
      player.y,
    );
    if (shot.hitKind === 'cover') {
      audio.playBulletImpact('wall');
      combatVfx.spawnImpactSparks(shot.toX, shot.toY, shot.toZ, player.yaw, 'wall');
    } else if (shot.hitKind === 'guard' || shot.hitKind === 'camera') {
      audio.playBulletImpact(shot.hitKind);
      if (shot.hitKind === 'camera') {
        combatVfx.spawnImpactSparks(shot.toX, shot.toY, shot.toZ, player.yaw, 'camera');
        cameraRig.addTrauma(0.18);
      }
    }

    effectsVisual.spawnPlayerTracer(
      shot.fromX,
      shot.fromY,
      shot.fromZ,
      shot.toX,
      shot.toY,
      shot.toZ,
      is45,
    );

    // Muffled suppressed ring (~4.2m) vs loud .45 gunshot ring (~16m)
    lureSystem.spawnSoundRing(
      player.x,
      player.y,
      player.z,
      player.floor,
      shot.shotNoiseRadius,
      ammoAttempt.suppressed ? 'footstep' : 'lure',
    );
    guardManager.notifyNoise(
      player.x,
      player.z,
      player.floor,
      shot.shotNoiseRadius,
    );

    if (shot.impactNoiseRadius > 0) {
      guardManager.notifyNoise(
        shot.toX,
        shot.toZ,
        player.floor,
        shot.impactNoiseRadius,
      );
    }

    if (shot.hitKind === 'guard' && shot.targetId) {
      const dmg = guardManager.damageGuard(shot.targetId, player.x, player.z, {
        lethalOneShot: is45,
      });
      // Visual-only directional blood splatter (rain washes away; not Evidence)
      combatVfx.spawnBloodSplatter(
        shot.toX,
        shot.toY,
        shot.toZ,
        Math.sin(player.yaw),
        Math.cos(player.yaw),
        player.floor,
        player.y,
        dmg.neutralized,
      );
      if (dmg.neutralized && dmg.guard) {
        impactFeel.triggerGunKill(is45);
        cameraRig.addTrauma(is45 ? 0.34 : 0.16);
        cameraRig.punchZoom(is45 ? 0.38 : 0.22);
        audio.playKillConfirm(is45);
        bodyManager.spawnBody(dmg.guard);
        handleGuardNeutralized(dmg.guard);
      }
    } else if (shot.hitKind === 'camera' && shot.targetId) {
      const camEvt = cameraManager.shootCamera(shot.targetId);
      if (camEvt) {
        runStats.recordCameraDestroyed();
        const secGuard = guardManager.getSecurityGuard();
        if (secGuard) {
          guardManager.dispatchGuard(secGuard.id, camEvt.x, camEvt.z, false);
          showToast('CAMERA SHOT · SECURITY WATCH DISPATCHED', 'warn', 3.4);
        } else {
          showToast('CAMERA DESTROYED · NO OPERATOR ON DUTY', 'info', 2.8);
        }
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (shouldIgnoreGameplayKey(e)) {
      return;
    }
    audio.unlock();

    const code = e.code;
    if (code === 'KeyF' && !e.repeat) {
      flashlightOn = !flashlightOn;
      playerMesh.setFlashlight(flashlightOn);
      showToast(flashlightOn ? 'FLASHLIGHT ON' : 'FLASHLIGHT OFF', 'info', 1.4);
      return;
    }
    if (code === 'KeyG' && !e.repeat) {
      godMode = !godMode;
      if (godMode) {
        player.hp = MAX_PLAYER_HP;
        player.alive = true;
        hitFlash = 0;
        for (const door of compound.lockedDoors ?? []) {
          built.setDoorUnlocked(door.id, true);
        }
        showToast('GOD MODE ON · INVINCIBLE & UNDETECTABLE', 'info', 2.4);
      } else {
        for (const door of compound.lockedDoors ?? []) {
          built.setDoorUnlocked(door.id, objectiveCtrl.isDoorUnlocked(door.id));
        }
        showToast('GOD MODE OFF', 'info', 1.6);
      }
      return;
    }
    if (code === 'KeyM' && !e.repeat) {
      const nextMuted = audio.toggleMute();
      showToast(nextMuted ? 'AUDIO MUTED' : 'AUDIO ENABLED', 'info', 1.4);
      return;
    }
    if (code === 'KeyV' && !e.repeat) {
      cycleVisualMode();
      return;
    }
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    // Settings / Pause modal priority on Escape
    if (settingsModal.isOpen()) {
      if (!e.repeat && code === 'Escape') {
        e.preventDefault();
        settingsModal.close();
      }
      return;
    }

    if (pauseModal.isOpen()) {
      if (!e.repeat && code === 'Escape') {
        e.preventDefault();
        pauseModal.close();
        setBgmDuck('none');
      }
      return;
    }

    // Skip or advance active story/outro/lore overlays cleanly
    if (loreModal.isOpen()) {
      if (!e.repeat && (code === 'Escape' || code === 'KeyE' || code === 'Space')) {
        e.preventDefault();
        loreModal.close();
        keys.clear();
      }
      return;
    }

    if (betrayalCutscene.state.active) {
      if (!e.repeat) {
        if (code === 'Escape') {
          e.preventDefault();
          betrayalCutscene.skipToEnd();
          betrayalDone = true;
        } else if (code === 'Space' || code === 'Enter') {
          e.preventDefault();
          betrayalCutscene.advance();
          if (betrayalCutscene.state.done) betrayalDone = true;
        }
      }
      return;
    }

    if (storyIntroActive) {
      if (!e.repeat) {
        if (code === 'Escape') {
          e.preventDefault();
          launchPendingKeyholderIntro();
        } else if (code === 'Space' || code === 'Enter') {
          e.preventDefault();
          dialogueCtrl.advanceOrSkipStory();
          if (!dialogueCtrl.isStoryActive()) {
            launchPendingKeyholderIntro();
          }
        }
      }
      return;
    }

    if (m1OutroActive) {
      if (!e.repeat) {
        if (code === 'Escape') {
          e.preventDefault();
          finishM1Outro();
        } else if (code === 'Space' || code === 'Enter') {
          e.preventDefault();
          dialogueCtrl.advanceOrSkipStory();
          if (!dialogueCtrl.isStoryActive()) {
            finishM1Outro();
          }
        }
      }
      return;
    }

    // Skip intro flyover cleanly on Space or Escape
    if (cameraRig.isIntroActive() && (code === 'Space' || code === 'Escape')) {
      if (!e.repeat) {
        cameraRig.skipIntro();
        applyCutawaysForFocus(player.x, player.y, player.z, player.floor, true, 0);
      }
      return;
    }

    // Single-tap R resets immediately when Downed or Extracted
    if (code === 'KeyR' && !e.repeat && (!player.alive || objectiveCtrl.extracted)) {
      resetInfiltration();
      return;
    }

    if (code === 'Escape') {
      if (aimingLure || activeTool === 'smoke') {
        aimingLure = false;
        if (activeTool === 'smoke') activeTool = loadoutCtrl.getDefaultTool();
        return;
      }
      if (!e.repeat && player.alive && !objectiveCtrl.extracted) {
        keys.clear();
        pauseModal.open();
        return;
      }
    }

    if (player.alive && !objectiveCtrl.extracted && !cameraRig.isIntroActive()) {
      if (code === 'Digit1' && !e.repeat) {
        activeTool = loadoutCtrl.toggleOrSelectPrimaryFirearm(activeTool);
        weaponHudTimer = 3.5;
        return;
      }
      if (code === 'Digit4' && !e.repeat) {
        if (loadoutCtrl.getSnapshot().hasLoud45) {
          activeTool = 'loud45';
          aimingLure = false;
          weaponHudTimer = 3.5;
        }
        return;
      }
      if (code === 'Digit2' && !e.repeat) {
        if (activeTool === 'emp') {
          activeTool = loadoutCtrl.getDefaultTool();
        } else if (empCtrl.charges > 0) {
          activeTool = 'emp';
          aimingLure = false;
          weaponHudTimer = 3.5;
          showToast(`EMP DART READY · ${empCtrl.charges} LEFT`, 'info', 1.6);
        } else {
          showToast('NO EMP DARTS REMAINING', 'warn', 1.6);
        }
        return;
      }
      if (code === 'KeyX' && !e.repeat) {
        fireEmpDart();
        return;
      }

      if (code === 'KeyC' && !e.repeat) {
        player.crouched = !player.crouched;
      }

      if (code === 'KeyE' && !e.repeat) {
        executeInteract();
      }

      // Hold Q to aim Lure trajectory & sound ring; release Q to throw
      if (
        code === 'KeyQ' &&
        !e.repeat &&
        lureSystem.canThrow() &&
        bodyManager.draggedBodyId === null
      ) {
        if (activeTool === 'smoke') activeTool = loadoutCtrl.getDefaultTool();
        aimingLure = true;
      }

      // Press 3 or Z to select Smoke Canister (continuously shows arc; LMB throws)
      if ((code === 'Digit3' || code === 'KeyZ') && !e.repeat) {
        if (activeTool === 'smoke') {
          activeTool = loadoutCtrl.getDefaultTool();
        } else if (smokeSystem.charges > 0) {
          aimingLure = false;
          activeTool = 'smoke';
          weaponHudTimer = 3.5;
          showToast(
            `SMOKE READY · ${smokeSystem.charges} LEFT (LMB TO THROW)`,
            'info',
            1.6,
          );
        } else {
          showToast('NO SMOKE CANISTERS REMAINING', 'warn', 1.6);
        }
        return;
      }
    }

    keys.add(code);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    keys.delete(code);

    if (code === 'KeyQ' && aimingLure) {
      aimingLure = false;
      if (player.alive && !objectiveCtrl.extracted) {
        releaseLureThrow();
      }
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    audio.unlock();

    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        '.hud-map-select, .hud-style-btn, .hud-pause-btn, .hud-dossier-btn, .hud-dossier-switch, .hud-loadout-pill, .lore-modal-backdrop, .cutscene-overlay, .pause-modal-backdrop, .settings-modal-backdrop',
      )
    ) {
      return;
    }

    if (
      loreModal.isOpen() ||
      pauseModal.isOpen() ||
      settingsModal.isOpen() ||
      betrayalCutscene.state.active
    ) {
      return;
    }

    if (storyIntroActive && e.button === 0) {
      dialogueCtrl.advanceOrSkipStory();
      if (!dialogueCtrl.isStoryActive()) {
        launchPendingKeyholderIntro();
      }
      return;
    }

    if (m1OutroActive && e.button === 0) {
      dialogueCtrl.advanceOrSkipStory();
      if (!dialogueCtrl.isStoryActive()) {
        finishM1Outro();
      }
      return;
    }

    if (cameraRig.isIntroActive() && e.button === 0) {
      cameraRig.skipIntro();
      applyCutawaysForFocus(player.x, player.y, player.z, player.floor, true, 0);
      return;
    }

    // Right-click cancels active Hold-Q lure or selected Smoke mode
    if (e.button === 2 && (aimingLure || activeTool === 'smoke')) {
      aimingLure = false;
      if (activeTool === 'smoke') activeTool = loadoutCtrl.getDefaultTool();
      return;
    }

    if (e.button === 0) {
      if (activeTool === 'smoke') {
        if (smokeSystem.canThrow() && bodyManager.draggedBodyId === null) {
          releaseSmokeThrow();
        }
      } else if (activeTool === 'emp') {
        fireEmpDart();
      } else {
        fireSilencedPistol();
      }
    }
  };

  const onContextMenu = (e: MouseEvent) => {
    if (aimingLure || activeTool === 'smoke' || keys.has('KeyQ')) {
      e.preventDefault();
    }
  };

  const onBlur = () => {
    keys.clear();
    aimingLure = false;
    holdReset.reset();
  };

  const onPointerMove = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    mouseNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    hasMouseInput = true;
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(w, h);
    cameraRig.resize(w, h);
    postProcessing.setSize(w, h);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('resize', onResize);

  const step = (dt: number) => {
    elapsedTime += dt;
    built.updateLights(elapsedTime);
    atmosphere.update(player.x, player.z, dt);

    // 0. Toast fade timer (unscaled dt)
    if (toastTimer > 0) {
      toastTimer = Math.max(0, toastTimer - dt);
      if (toastTimer <= 0) {
        toastText = null;
      }
    }

    // 0b. Story Intro (Escapists-style floating dialogue over spawn/van) before Keyholder flyover
    if (storyIntroActive) {
      const dlgTick = dialogueCtrl.update(dt);
      for (const sfx of dlgTick.sfxEvents) dispatchDialogueSfx(sfx);
      for (const v of dlgTick.garbleVoices) audio.playGarbleBlip(v);
      if (dlgTick.storyCompleted || !dialogueCtrl.isStoryActive()) {
        launchPendingKeyholderIntro();
      }
      const upperOp = applyCutawaysForFocus(
        player.x,
        player.y,
        player.z,
        player.floor,
        false,
        dt,
      );
      for (let i = 0; i < guardManager.guards.length; i++) {
        const g = guardManager.guards[i];
        const cut = getCutawayOpacityAt(g.x, g.z, g.floor);
        guardVisuals[i]?.update(g, built.colliders, 0, cut, dt, player.x, player.z, true);
      }
      for (let i = 0; i < cameraManager.cameras.length; i++) {
        const cam = cameraManager.cameras[i];
        const cut = getCutawayOpacityAt(cam.x, cam.z, cam.floor);
        cameraVisuals[i]?.update(cam, built.colliders, 0, cut, dt);
      }
      effectsVisual.setAimLaser(null);
      effectsVisual.setLurePreview(null, null);
      effectsVisual.update(lureSystem.projectiles, lureSystem.rings, upperOp, 0);
      audio.update({
        insideBuilding: false,
        terminalDistance: Infinity,
        terminalDisabled: false,
        generatorDistance: getNearestGeneratorDistance(
          player.x,
          player.z,
          player.floor,
          compound.props,
        ),
        focusBlend: 0,
        escalation: 'Patrol',
        globalAlarmActive: false,
        hp: player.hp,
        alive: player.alive,
        extracted: false,
        dt,
      });
      dialogueOverlay.render(
        dialogueCtrl.getActiveViews(),
        resolveDialogueAnchor,
        cameraRig.camera,
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
        true,
      );
      hud.update({
        compoundName: compound.name,
        floor: player.floor,
        crouched: player.crouched,
        sprinting: false,
        draggingBody: false,
        stamina: staminaCtrl.stamina,
        staminaExhausted: staminaCtrl.exhausted,
        insideBuildingName: null,
        resetActive: false,
        resetProgress: 0,
        hp: player.hp,
        maxHp: MAX_PLAYER_HP,
        alive: player.alive,
        extracted: false,
        runSummary,
        elapsedSeconds: runStats.elapsedSeconds,
        muted: audio.muted,
        escalation: compoundAlert,
        globalAlarmActive: false,
        focusBlend: 0,
        godMode,
        visualMode,
        ...buildLoadoutHudProps(),
        empCharges: empCtrl.charges,
        empMaxCharges: empCtrl.maxCharges,
        smokeCharges: smokeSystem.charges,
        smokeMaxCharges: smokeSystem.maxCharges,
        smokeReady: smokeSystem.canThrow(),
        lureReady: true,
        aimingLure: false,
        hitFlash: 0,
        objectiveText: objectiveCtrl.getObjectiveBanner(),
        interactPrompt: null,
        toastText,
        toastTone,
        introActive: true,
        storyBlocking: true,
      });
      return;
    }

    // 0c. Mission 2 Betrayal Cutscene overlay (keeps rain running, silences music on cue)
    if (betrayalCutscene.state.active) {
      const bTick = betrayalCutscene.update(dt);
      setBgmDuck(bTick.bgmDuckMode);
      for (const sfx of bTick.sfxEvents) dispatchDialogueSfx(sfx);
      for (const v of bTick.garbleVoices) audio.playGarbleBlip(v);
      cutsceneOverlay.update(betrayalCutscene.state);
      if (bTick.finished || betrayalCutscene.state.done) {
        betrayalDone = true;
      }
      dialogueOverlay.render(
        [],
        resolveDialogueAnchor,
        cameraRig.camera,
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
        false,
      );
      audio.update({
        insideBuilding: false,
        terminalDistance: Infinity,
        terminalDisabled: true,
        generatorDistance: Infinity,
        focusBlend: 0,
        escalation: compoundAlert,
        globalAlarmActive: false,
        hp: player.hp,
        alive: player.alive,
        extracted: true,
        dt,
      });
      return;
    }
    cutsceneOverlay.update(betrayalCutscene.state);

    // 0d. Mission 1 Outro mini-cutscene beside extraction van
    if (m1OutroActive) {
      const dlgTick = dialogueCtrl.update(dt);
      for (const sfx of dlgTick.sfxEvents) dispatchDialogueSfx(sfx);
      for (const v of dlgTick.garbleVoices) audio.playGarbleBlip(v);
      if (dlgTick.storyCompleted || !dialogueCtrl.isStoryActive()) {
        finishM1Outro();
      }
      const exX = compound.extraction?.x ?? player.x;
      const exZ = compound.extraction?.z ?? player.z;
      cameraRig.setZoom(8.4);
      cameraRig.update(exX, 0, exZ, dt, 0, 0, 0);
      dialogueOverlay.render(
        dialogueCtrl.getActiveViews(),
        resolveDialogueAnchor,
        cameraRig.camera,
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
        true,
      );
      audio.update({
        insideBuilding: false,
        terminalDistance: Infinity,
        terminalDisabled: true,
        generatorDistance: Infinity,
        focusBlend: 0,
        escalation: compoundAlert,
        globalAlarmActive: false,
        hp: player.hp,
        alive: player.alive,
        extracted: true,
        dt,
      });
      hud.update({
        compoundName: compound.name,
        floor: player.floor,
        crouched: player.crouched,
        sprinting: false,
        draggingBody: false,
        stamina: staminaCtrl.stamina,
        staminaExhausted: staminaCtrl.exhausted,
        insideBuildingName: null,
        resetActive: false,
        resetProgress: 0,
        hp: player.hp,
        maxHp: MAX_PLAYER_HP,
        alive: player.alive,
        extracted: false,
        runSummary,
        elapsedSeconds: runStats.elapsedSeconds,
        muted: audio.muted,
        escalation: compoundAlert,
        globalAlarmActive: false,
        focusBlend: 0,
        godMode,
        visualMode,
        ...buildLoadoutHudProps(),
        empCharges: empCtrl.charges,
        empMaxCharges: empCtrl.maxCharges,
        smokeCharges: smokeSystem.charges,
        smokeMaxCharges: smokeSystem.maxCharges,
        smokeReady: smokeSystem.canThrow(),
        lureReady: true,
        aimingLure: false,
        hitFlash: 0,
        objectiveText: objectiveCtrl.getObjectiveBanner(),
        interactPrompt: null,
        toastText,
        toastTone,
        introActive: false,
        storyBlocking: true,
      });
      return;
    }

    // 0e. Pause world simulation while reading a Lore Modal or Pause/Settings open
    if (loreModal.isOpen() || pauseModal.isOpen() || settingsModal.isOpen()) {
      postProcessing.setImpactEffects(0, 0);
      setBgmDuck(pauseModal.isOpen() || settingsModal.isOpen() ? 'duck' : 'none');
      audio.update({
        insideBuilding: lastLocationName !== 'EXTERIOR',
        terminalDistance: Infinity,
        terminalDisabled: false,
        generatorDistance: getNearestGeneratorDistance(
          player.x,
          player.z,
          player.floor,
          compound.props,
        ),
        focusBlend: 0,
        escalation: compoundAlert,
        globalAlarmActive: cameraManager.globalAlarmActive,
        hp: player.hp,
        alive: player.alive,
        extracted: objectiveCtrl.extracted,
        dt,
      });
      hud.update({
        compoundName: compound.name,
        floor: player.floor,
        crouched: player.crouched,
        sprinting: false,
        draggingBody: bodyManager.draggedBodyId !== null,
        stamina: staminaCtrl.stamina,
        staminaExhausted: staminaCtrl.exhausted,
        insideBuildingName: null,
        resetActive: false,
        resetProgress: 0,
        hp: player.hp,
        maxHp: MAX_PLAYER_HP,
        alive: player.alive,
        extracted: objectiveCtrl.extracted,
        runSummary,
        elapsedSeconds: runStats.elapsedSeconds,
        muted: audio.muted,
        escalation: compoundAlert,
        globalAlarmActive: cameraManager.globalAlarmActive,
        focusBlend,
        concentration: focusCtrl.concentration,
        concentrationDepleted: focusCtrl.depleted,
        focusActive: false,
        godMode,
        visualMode,
        ...buildLoadoutHudProps(),
        empCharges: empCtrl.charges,
        empMaxCharges: empCtrl.maxCharges,
        smokeCharges: smokeSystem.charges,
        smokeMaxCharges: smokeSystem.maxCharges,
        smokeReady: smokeSystem.canThrow(),
        lureReady: lureSystem.canThrow(),
        aimingLure,
        hitFlash,
        objectiveText: objectiveCtrl.getObjectiveBanner(),
        interactPrompt: null,
        toastText,
        toastTone,
        introActive: cameraRig.isIntroActive(),
      });
      return;
    }

    // 1. Intro Camera Flyover — pauses live AI/movement so Compound stays fair
    if (cameraRig.isIntroActive()) {
      dialogueOverlay.render(
        [],
        resolveDialogueAnchor,
        cameraRig.camera,
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
        false,
      );
      const introFrame = cameraRig.updateIntro(dt);
      const focusTarget = introFrame.cutawayFocus ?? {
        x: player.x,
        y: player.y,
        z: player.z,
        floor: player.floor,
      };
      const upperOp = applyCutawaysForFocus(
        focusTarget.x,
        focusTarget.y,
        focusTarget.z,
        focusTarget.floor,
        false,
        dt,
      );

      for (let i = 0; i < guardManager.guards.length; i++) {
        const g = guardManager.guards[i];
        const cut = getCutawayOpacityAt(g.x, g.z, g.floor);
        guardVisuals[i]?.update(g, built.colliders, 0, cut, dt, player.x, player.z, true);
      }
      for (let i = 0; i < cameraManager.cameras.length; i++) {
        const cam = cameraManager.cameras[i];
        const cut = getCutawayOpacityAt(cam.x, cam.z, cam.floor);
        cameraVisuals[i]?.update(cam, built.colliders, 0, cut, dt);
      }
      effectsVisual.setAimLaser(null);
      effectsVisual.setLurePreview(null, null);
      effectsVisual.update(lureSystem.projectiles, lureSystem.rings, upperOp, 0);
      objectiveVisuals.update({
        briefcaseSecured: objectiveCtrl.briefcaseSecured,
        officeUnlocked: objectiveCtrl.officeUnlocked,
        draggingBody: false,
        terminalDisabled: false,
        playerFloor: player.floor,
        getCutawayOpacity: getCutawayOpacityAt,
        getSpotCount: bodyManager.getSpotCount,
        dt,
      });

      hud.update({
        compoundName: compound.name,
        floor: player.floor,
        crouched: player.crouched,
        sprinting: false,
        draggingBody: false,
        stamina: staminaCtrl.stamina,
        staminaExhausted: staminaCtrl.exhausted,
        insideBuildingName: null,
        resetActive: false,
        resetProgress: 0,
        hp: player.hp,
        maxHp: MAX_PLAYER_HP,
        alive: player.alive,
        extracted: objectiveCtrl.extracted,
        runSummary,
        elapsedSeconds: runStats.elapsedSeconds,
        muted: audio.muted,
        escalation: compoundAlert,
        globalAlarmActive: false,
        focusBlend: 0,
        godMode,
        visualMode,
        ...buildLoadoutHudProps(),
        empCharges: empCtrl.charges,
        empMaxCharges: empCtrl.maxCharges,
        smokeCharges: smokeSystem.charges,
        smokeMaxCharges: smokeSystem.maxCharges,
        smokeReady: smokeSystem.canThrow(),
        lureReady: true,
        aimingLure: false,
        hitFlash: 0,
        objectiveText: objectiveCtrl.getObjectiveBanner(),
        interactPrompt: null,
        toastText,
        toastTone,
        introActive: true,
      });
      return;
    }

    // 2. Hold-R reset check (unscaled dt)
    const playable = player.alive && !objectiveCtrl.extracted;
    const resetState = holdReset.update(playable && keys.has('KeyR'), dt);
    if (resetState.triggered) {
      resetInfiltration();
      return;
    }

    // 3. Hold-Space Tactical Focus with limited Concentration meter + smooth 0.5x timescale
    const inCombat = compoundAlert === 'Alert' || cameraManager.globalAlarmActive;
    const focusHeld = playable && keys.has('Space');
    const focusState = focusCtrl.update(focusHeld, inCombat, dt);
    focusBlend = focusState.blend;
    if (focusState.depleted && !lastFocusDepleted) {
      audio.playFocusDepleted();
    }
    lastFocusDepleted = focusState.depleted;

    const impactState = impactFeel.update(dt);
    postProcessing.setImpactEffects(impactState.sinCity, impactState.punch);
    const timeScale = 1 - focusBlend * (1 - FOCUS_TIME_SCALE);
    const simDt = objectiveCtrl.extracted ? 0 : dt * timeScale * impactState.simScale;

    if (playable) {
      runStats.tick(simDt);
    }

    combatCtrl.update(simDt);
    empCtrl.update(simDt);

    // Advance smooth guard fall animations & trigger floor-impact thud
    const fallenBodies = bodyManager.updateFalls(simDt);
    for (const fallen of fallenBodies) {
      const surf = detectPlayerSurface(
        fallen.x,
        fallen.z,
        fallen.y,
        fallen.floor,
        compound,
      );
      audio.playBodyFall(surf);
    }

    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - dt * 2.8);
    }

    // 4. Camera-relative WASD movement + Shift stamina sprint + 80% drag speed
    const isDragging = bodyManager.draggedBodyId !== null;
    let playerMoving = false;
    let inputForward = 0;
    let inputRight = 0;
    if (playable) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) inputForward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inputForward -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inputRight += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inputRight -= 1;
    }

    const hasMoveInput = inputForward !== 0 || inputRight !== 0;
    const shiftHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const wantSprint = playable && !isDragging && shiftHeld && hasMoveInput;
    if (wantSprint && player.crouched && !staminaCtrl.exhausted && staminaCtrl.stamina > 0) {
      player.crouched = false;
    }

    const staminaState = staminaCtrl.update(wantSprint, hasMoveInput, simDt);
    const isSprinting = staminaState.sprinting && hasMoveInput && playable && !isDragging;

    if (playable && hasMoveInput) {
      const { forward, right } = cameraRig.getBasisXZ();
      let mx = forward.x * inputForward + right.x * inputRight;
      let mz = forward.z * inputForward + right.z * inputRight;
      const len = Math.hypot(mx, mz);
      if (len > 0) {
        mx /= len;
        mz /= len;
      }

      const baseSpeed = isSprinting
        ? SPRINT_SPEED
        : player.crouched
          ? CROUCH_SPEED
          : STAND_SPEED;
      const speed = isDragging ? baseSpeed * DRAG_SPEED_MULT : baseSpeed;

      const prevX = player.x;
      const prevZ = player.z;
      const nextX = player.x + mx * speed * simDt;
      const nextZ = player.z + mz * speed * simDt;

      const resolved = resolveCircleAABBs(
        nextX,
        nextZ,
        PLAYER_RADIUS,
        built.colliders,
        player.floor,
        compound.bounds,
      );
      player.x = resolved.x;
      player.z = resolved.z;
      playerMoving = Math.hypot(player.x - prevX, player.z - prevZ) > 0.001;

      const elev = sampleElevation(
        player.x,
        player.z,
        player.y,
        player.floor,
        compound.ramps,
        compound.slabs,
      );
      player.y = elev.y;
      player.floor = elev.floor;
    }

    // Update dragged body physics behind player
    if (isDragging) {
      bodyManager.updateDrag(
        player.x,
        player.y,
        player.z,
        player.floor,
        player.yaw,
        built.colliders,
        compound.bounds,
        simDt,
      );
    }

    // Check extraction once briefcase is secured
    if (playable && objectiveCtrl.checkExtraction(player.x, player.z, player.floor)) {
      aimingLure = false;
      if (activeTool === 'smoke') activeTool = loadoutCtrl.getDefaultTool();
      dialogueCtrl.clearAmbient();
      dialogueCtrl.clearStory();
      const unhiddenBodies = bodyManager.bodies.filter((b) => !b.hidden).length;
      runSummary = runStats.summarize(unhiddenBodies);
      options.onMissionComplete?.(compound.id, runSummary, loreMgr.getReadIds());

      if (compound.id === 'smugglers-haven') {
        audio.playExtraction(runSummary.audioTone, true);
        betrayalCutscene.start(unhiddenBodies + runSummary.camerasDestroyed);
        cutsceneOverlay.update(betrayalCutscene.state);
        return;
      }

      audio.playExtraction(runSummary.audioTone, false);
      const outroLines = getMissionOutroLines(compound.id, runSummary.rating);
      if (outroLines.length > 0 && !m1OutroDone) {
        m1OutroActive = true;
        dialogueCtrl.enqueueStory(outroLines);
        setBgmDuck('duck');
      }
    }

    // Surface-matched footsteps & body-drag scrape foley
    if (playable && playerMoving) {
      const surface = detectPlayerSurface(
        player.x,
        player.z,
        player.y,
        player.floor,
        compound,
      );
      const stepIntensity: FootstepIntensity = isDragging
        ? 'drag'
        : isSprinting
          ? 'sprint'
          : player.crouched
            ? 'crouch'
            : 'walk';
      const stepInterval =
        stepIntensity === 'sprint'
          ? 0.26
          : stepIntensity === 'walk'
            ? 0.37
            : stepIntensity === 'drag'
              ? 0.48
              : 0.5;
      footstepTimer -= simDt;
      if (footstepTimer <= 0) {
        audio.playFootstep(surface, stepIntensity);
        footstepTimer = stepInterval;
      }

      if (isDragging) {
        dragScrapeTimer -= simDt;
        if (dragScrapeTimer <= 0) {
          audio.playBodyDragScrape(surface);
          dragScrapeTimer = 0.54;
        }
      } else {
        dragScrapeTimer = 0.14;
      }
    } else {
      footstepTimer = 0.08;
      dragScrapeTimer = 0.14;
    }

    // Subtle acoustic ripple rings radiating off feet while sprinting
    if (isSprinting && playerMoving) {
      sprintRippleTimer -= simDt;
      if (sprintRippleTimer <= 0) {
        lureSystem.spawnSoundRing(
          player.x,
          player.y,
          player.z,
          player.floor,
          SPRINT_HEAR_RADIUS,
          'footstep',
        );
        sprintRippleTimer = SPRINT_RIPPLE_INTERVAL;
      }
    } else {
      sprintRippleTimer = 0.06;
    }

    // 5. Mouse aim, live suppressed-pistol aim laser & subtle camera look-lead
    let leadX = 0;
    let leadZ = 0;
    if (hasMouseInput && playable) {
      const aim = cameraRig.getAimPoint(mouseNdcX, mouseNdcY, player.y);
      if (aim) {
        const dx = aim.x - player.x;
        const dz = aim.z - player.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08) {
          player.yaw = Math.atan2(dx, dz);
          const leadScale = Math.min(MAX_AIM_LEAD, dist * 0.14);
          leadX = (dx / dist) * leadScale;
          leadZ = (dz / dist) * leadScale;
        }
      }
    }

    const showSmokeArc =
      activeTool === 'smoke' &&
      playable &&
      !aimingLure &&
      !isDragging &&
      smokeSystem.canThrow();

    if (
      playable &&
      !aimingLure &&
      (activeTool === 'silenced9mm' || activeTool === 'loud45' || activeTool === 'emp')
    ) {
      const laser = computeAimLaser(
        player.x,
        player.y,
        player.z,
        player.yaw,
        player.floor,
        player.crouched,
        built.colliders,
        guardManager.guards,
        cameraManager.cameras,
        activeTool === 'emp' ? EMP_DART_MAX_RANGE : undefined,
        activeTool === 'loud45' ? GUARD_HIT_RADIUS_45 : GUARD_HIT_RADIUS_9MM,
      );
      const laserMode =
        activeTool === 'emp'
          ? 'emp'
          : activeTool === 'loud45'
            ? 'loud'
            : 'pistol';
      effectsVisual.setAimLaser(laser, laserMode);
    } else {
      effectsVisual.setAimLaser(null);
    }

    // 6. Hold-Q Lure / Selected Smoke Aim Preview + update active throws & clouds
    if (aimingLure && playable && lureSystem.canThrow()) {
      const { aimX, aimZ } = getLureAimCoords();
      const preview = computeLurePreview(
        player.x,
        player.z,
        player.y,
        player.floor,
        aimX,
        aimZ,
        built.colliders,
        compound.bounds,
      );
      const targetGuard = guardManager.findLureTargetGuard(
        preview.targetX,
        preview.targetZ,
        player.floor,
        preview.soundRadius,
      );
      effectsVisual.setLurePreview(
        preview,
        targetGuard
          ? { x: targetGuard.x, y: targetGuard.y, z: targetGuard.z }
          : null,
        'lure',
      );
    } else if (showSmokeArc) {
      const { aimX, aimZ } = getLureAimCoords();
      const preview = computeSmokePreview(
        player.x,
        player.z,
        player.y,
        player.floor,
        aimX,
        aimZ,
        built.colliders,
        compound.bounds,
      );
      effectsVisual.setLurePreview(
        {
          arcPoints: preview.arcPoints,
          targetX: preview.targetX,
          targetY: preview.targetY,
          targetZ: preview.targetZ,
          radius: preview.smokeRadius,
        },
        null,
        'smoke',
      );
    } else {
      effectsVisual.setLurePreview(null, null);
    }

    const lureImpacts = lureSystem.update(simDt);
    for (const impact of lureImpacts) {
      guardManager.notifyLure(impact.x, impact.z, impact.floor, impact.radius);
      const surf = detectPlayerSurface(
        impact.x,
        impact.z,
        impact.y,
        impact.floor,
        compound,
      );
      audio.playLureImpact(surf);
    }

    const smokeDeploys = smokeSystem.update(simDt);
    for (const deploy of smokeDeploys) {
      audio.playSmokeDeploy();
      lureSystem.spawnSoundRing(
        deploy.x,
        deploy.y,
        deploy.z,
        deploy.floor,
        deploy.noiseRadius,
        'footstep',
      );
      guardManager.notifyNoise(deploy.x, deploy.z, deploy.floor, deploy.noiseRadius);
    }
    const smokeOccluders = smokeSystem.getOccluders();

    // 7. Update Security Cameras & Dual Sirens
    const camStep = cameraManager.update(
      simDt,
      {
        x: player.x,
        z: player.z,
        floor: player.floor,
        crouched: player.crouched,
        alive: playable && !godMode,
      },
      bodyManager.bodies,
      smokeOccluders,
    );

    if (camStep.globalAlarmTriggered && camStep.globalAlarmTarget) {
      runStats.recordGlobalAlarmTriggered();
      guardManager.triggerGlobalAlarm(
        camStep.globalAlarmTarget.x,
        camStep.globalAlarmTarget.z,
        camStep.globalAlarmTarget.floor,
      );
      showToast('GLOBAL ALARM · CAMERA DETECTED INTRUDER', 'alert', 3.6);
    }

    for (const bodyAlarm of camStep.localBodyAlarms) {
      guardManager.notifyNoise(
        bodyAlarm.x,
        bodyAlarm.z,
        bodyAlarm.floor,
        bodyAlarm.sirenRadius,
      );
      lureSystem.spawnSoundRing(
        bodyAlarm.x,
        0.05,
        bodyAlarm.z,
        bodyAlarm.floor,
        bodyAlarm.sirenRadius,
        'gunshot',
      );
      showToast('CAMERA SPOTTED BODY · LOCAL SIREN', 'warn', 3.6);
    }

    for (const disp of camStep.securityDispatches) {
      const sec = guardManager.getSecurityGuard();
      if (sec) {
        guardManager.dispatchGuard(
          sec.id,
          disp.x,
          disp.z,
          disp.reason === 'player',
          disp.floor,
        );
      }
    }

    const globalAlarmOn = camStep.globalAlarmActive && playable;
    globalBeacons.update(globalAlarmOn, dt);

    // 8. Check Guard Evidence sightings (unhidden bodies & broken cameras) + Update Guards
    if (simDt > 0) {
      const evidenceItems = [
        ...bodyManager.getVisibleEvidence(),
        ...cameraManager.getBrokenCameraEvidence(),
      ];
      const discoveries = guardManager.checkEvidenceSightings(
        evidenceItems,
        smokeOccluders,
      );
      if (discoveries.length > 0) {
        runStats.recordEvidenceDiscovered(discoveries.length);
        const first = discoveries[0];
        showToast(
          first.kind === 'body'
            ? 'GUARD DISCOVERED A BODY'
            : 'GUARD SPOTTED BROKEN CAMERA',
          'warn',
          3.2,
        );
      }
    }

    const prevAlert = compoundAlert;
    const noiseMasked = isMaskedByGenerator(
      player.x,
      player.z,
      player.floor,
      compound.props,
    );
    const sightRangeMult = breakerManager.computeDarknessSightMult(
      player.x,
      player.z,
    );
    const guardResult = guardManager.update(
      simDt,
      {
        x: player.x,
        y: player.y,
        z: player.z,
        floor: player.floor,
        crouched: player.crouched,
        moving: playerMoving,
        sprinting: isSprinting && playerMoving,
        noiseMasked,
        sightRangeMult,
        alive: playable && !godMode,
      },
      smokeOccluders,
    );
    compoundAlert = guardResult.highestState;
    if (prevAlert !== 'Alert' && compoundAlert === 'Alert') {
      runStats.recordAlertTriggered();
    }

    for (const evt of guardResult.radioEvents) {
      if (evt.kind === 'checkIn') {
        const d = Math.hypot(evt.x - player.x, evt.z - player.z);
        audio.playRadioCheckIn(d);
      } else if (evt.kind === 'missedCheckIn') {
        audio.playRadioMissedDispatch();
        showToast('RADIO CHECK-IN MISSED · GUARD DISPATCHED', 'warn', 3.6);
      } else if (evt.kind === 'alertCallout') {
        audio.playRadioCheckIn(0);
        showToast('RADIO OFFICER CALLED BACKUP', 'warn', 3.0);
      }
    }

    for (const shot of guardResult.shots) {
      audio.playGuardShot();
      effectsVisual.spawnTracer(shot);
      const shooterIdx = guardManager.guards.findIndex((g) => g.id === shot.guardId);
      const shooter = shooterIdx >= 0 ? guardManager.guards[shooterIdx] : undefined;
      if (shooterIdx >= 0) {
        guardVisuals[shooterIdx]?.triggerRecoil();
      }
      const shotYaw =
        shooter?.yaw ?? Math.atan2(shot.toX - shot.fromX, shot.toZ - shot.fromZ);
      combatVfx.spawnMuzzleFlash(shot.fromX, shot.fromY, shot.fromZ, shotYaw, true);
      combatVfx.spawnBrassCasing(
        shot.fromX,
        shot.fromY,
        shot.fromZ,
        shotYaw,
        shooter?.y ?? 0,
      );
      if (!shot.hitPlayer) {
        combatVfx.spawnImpactSparks(shot.toX, shot.toY, shot.toZ, shotYaw, 'wall');
      }
      lureSystem.spawnSoundRing(
        shot.fromX,
        shot.fromY - 1.15,
        shot.fromZ,
        shot.floor,
        shot.noiseRadius,
        'gunshot',
      );
      if (shot.hitPlayer && playable && !godMode) {
        player.hp = Math.max(0, player.hp - 1);
        hitFlash = 1.0;
        cameraRig.addTrauma(0.48);
        audio.playPlayerHit();
        if (player.hp <= 0) {
          player.alive = false;
          aimingLure = false;
          if (activeTool === 'smoke') activeTool = loadoutCtrl.getDefaultTool();
          bodyManager.dropDrag();
          audio.playPlayerDown();
        }
      }
    }

    // 8c. Walk-over guard .45 drops (never collected immediately on takedown)
    if (playable) {
      const lootRes = loadoutCtrl.updateAndCollectWalkedOverDrops(
        player.x,
        player.z,
        player.floor,
        simDt,
      );
      if (lootRes.events.length > 0) {
        audio.playAmmoPickup();
        weaponHudTimer = 3.5;
        for (const ev of lootRes.events) {
          hud.pushPickupFeed(ev);
        }
      }
      if (lootRes.autoEquipLoud45 && activeTool === 'unarmed') {
        activeTool = 'loud45';
      }
    }

    // 9. Resolve context-sensitive [E] interaction prompt
    const takedownTarget =
      playable && !isDragging
        ? findTakedownCandidate(
            player.x,
            player.z,
            player.floor,
            guardManager.guards,
            built.colliders,
          )
        : null;
    const draggableBody =
      playable && !isDragging
        ? bodyManager.findDraggableBody(player.x, player.z, player.floor)
        : null;
    const availableHidingSpot =
      playable && isDragging
        ? bodyManager.findAvailableHidingSpot(player.x, player.z, player.floor)
        : null;
    const interactableBreaker =
      playable && !isDragging
        ? breakerManager.findInteractableBreaker(player.x, player.z, player.floor)
        : null;
    const nearbyAmmoBox =
      playable && !isDragging
        ? loadoutCtrl.findInteractableAmmoBox(player.x, player.z, player.floor)
        : null;
    const nearbySuppressor =
      playable && !isDragging
        ? loadoutCtrl.findInteractableSuppressor(player.x, player.z, player.floor)
        : null;
    const nearbyLore =
      playable && !isDragging
        ? loreMgr.findNearbyLore(player.x, player.z, player.floor)
        : null;

    currentPrompt = playable
      ? objectiveCtrl.resolveInteractPrompt({
          playerX: player.x,
          playerZ: player.z,
          playerFloor: player.floor,
          draggedBodyId: bodyManager.draggedBodyId,
          availableHidingSpot,
          takedownTarget,
          draggableBody,
          nearbyAmmoBox,
          nearbySuppressor,
          interactableBreaker,
          nearbyLore,
          isTerminalDisabled: cameraManager.isTerminalDisabled,
        })
      : null;

    // 9b. Proximity overheard guard dialogues + non-blocking Vault pickup dialogue
    if (playable) {
      if (
        dialogueCtrl.isAmbientActive() &&
        overheardMgr.shouldAbortActiveOverheard(
          dialogueCtrl.activeAmbientId,
          guardManager.guards,
        )
      ) {
        dialogueCtrl.clearAmbient();
      }
      if (!dialogueCtrl.isAmbientActive() && !dialogueCtrl.isStoryActive()) {
        const triggered = overheardMgr.update(
          player.x,
          player.z,
          player.floor,
          guardManager.guards,
        );
        if (triggered) {
          dialogueCtrl.playAmbient(triggered.lines, triggered.defId);
        }
      }
    }
    const liveDlgTick = dialogueCtrl.update(dt);
    for (const sfx of liveDlgTick.sfxEvents) dispatchDialogueSfx(sfx);
    for (const v of liveDlgTick.garbleVoices) {
      audio.playGarbleBlip(v, dialogueCtrl.isStoryActive() ? 1 : 0.72);
    }
    dialogueOverlay.render(
      dialogueCtrl.getActiveViews(),
      resolveDialogueAnchor,
      cameraRig.camera,
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
      false,
    );

    // 10. Smooth building cutaway fade with doorway & ramp peek (unscaled dt)
    let insideBuildingName: string | null = null;
    for (const building of compound.buildings) {
      const fp = building.footprint;
      if (
        player.x >= fp.minX &&
        player.x <= fp.maxX &&
        player.z >= fp.minZ &&
        player.z <= fp.maxZ
      ) {
        insideBuildingName = building.name;
      }
    }
    const warehouseUpperOpacity = applyCutawaysForFocus(
      player.x,
      player.y,
      player.z,
      player.floor,
      false,
      dt,
    );

    // 11. Sync visuals, camera, and HUD
    playerMesh.setState(
      player.x,
      player.y,
      player.z,
      player.yaw,
      player.crouched || !player.alive,
      simDt,
      isDragging,
      playerMoving,
    );

    const effectiveFocus = computeEffectiveFocusBlend(
      focusBlend,
      player.x,
      player.z,
      compound,
    );

    for (let i = 0; i < guardManager.guards.length; i++) {
      const g = guardManager.guards[i];
      const cut = getCutawayOpacityAt(g.x, g.z, g.floor);
      const darkVis = computeDarkEntityVisibility(
        g.x,
        g.z,
        g.floor,
        player.x,
        player.z,
        player.floor,
        compound,
        g.state === 'Alert' && g.aimProgress > 0.08,
      );
      const inDark = getDarkInteriorAt(g.x, g.z, compound) !== null;
      guardVisuals[i]?.update(
        g,
        built.colliders,
        effectiveFocus,
        cut * darkVis,
        dt,
        player.x,
        player.z,
        false,
        !inDark || darkVis > 0.25,
        smokeOccluders,
      );
    }

    for (let i = 0; i < cameraManager.cameras.length; i++) {
      const cam = cameraManager.cameras[i];
      const cut = getCutawayOpacityAt(cam.x, cam.z, cam.floor);
      cameraVisuals[i]?.update(
        cam,
        built.colliders,
        effectiveFocus,
        cut,
        dt,
        smokeOccluders,
      );
    }

    bodyVisuals.update(
      bodyManager.bodies,
      (bx, bz, bFloor) =>
        getCutawayOpacityAt(bx, bz, bFloor) *
        computeDarkEntityVisibility(
          bx,
          bz,
          bFloor,
          player.x,
          player.z,
          player.floor,
          compound,
        ),
      draggableBody?.guardId ?? null,
    );

    const anyTermDisabled = compound.terminalLinks.every((t) =>
      cameraManager.isTerminalDisabled(t.id),
    );

    // Compute nearest Security Terminal distance for subtle electrical hum
    let nearestTermDist = Infinity;
    for (const t of compound.terminalLinks) {
      if (t.floor !== player.floor || cameraManager.isTerminalDisabled(t.id)) continue;
      const d = Math.hypot(player.x - t.x, player.z - t.z);
      if (d < nearestTermDist) nearestTermDist = d;
    }

    const nearestGenDist = getNearestGeneratorDistance(
      player.x,
      player.z,
      player.floor,
      compound.props,
    );

    audio.update({
      insideBuilding: insideBuildingName !== null,
      terminalDistance: nearestTermDist,
      terminalDisabled: anyTermDisabled,
      generatorDistance: nearestGenDist,
      focusBlend,
      escalation: compoundAlert,
      globalAlarmActive: globalAlarmOn,
      hp: player.hp,
      alive: player.alive,
      extracted: objectiveCtrl.extracted,
      dt,
    });

    objectiveVisuals.update({
      briefcaseSecured: objectiveCtrl.briefcaseSecured,
      officeUnlocked: objectiveCtrl.officeUnlocked,
      draggingBody: isDragging,
      terminalDisabled: anyTermDisabled,
      playerFloor: player.floor,
      getCutawayOpacity: getCutawayOpacityAt,
      getSpotCount: bodyManager.getSpotCount,
      isKeyPickedUp: objectiveCtrl.isKeyPickedUp,
      isLoreRead: loreMgr.isRead,
      dt,
    });

    lootVisuals.update({
      loadout: loadoutCtrl,
      focusBlend,
      playerFloor: player.floor,
      getCutawayOpacity: getCutawayOpacityAt,
      dt,
    });

    effectsVisual.update(
      lureSystem.projectiles,
      lureSystem.rings,
      warehouseUpperOpacity,
      simDt,
    );

    built.updateProps(elapsedTime, simDt);
    combatVfx.update(simDt, getCutawayOpacityAt);

    smokeVisuals.update(
      smokeSystem.projectiles,
      smokeSystem.clouds,
      getCutawayOpacityAt,
      simDt,
    );

    cameraRig.update(player.x, player.y, player.z, dt, leadX, leadZ, focusBlend);

    let currentLocationName = 'EXTERIOR';
    if (insideBuildingName) {
      currentLocationName =
        player.floor === 1
          ? `${insideBuildingName.toUpperCase()} · 2F`
          : insideBuildingName.toUpperCase();
    } else if (player.floor === 1) {
      currentLocationName = 'FLOOR 2';
    }
    if (currentLocationName !== lastLocationName) {
      lastLocationName = currentLocationName;
      locationBannerTimer = 2.4;
    } else if (locationBannerTimer > 0) {
      locationBannerTimer = Math.max(0, locationBannerTimer - dt);
    }

    const currentObjectiveBanner = objectiveCtrl.getObjectiveBanner();
    if (currentObjectiveBanner !== lastObjectiveBanner) {
      lastObjectiveBanner = currentObjectiveBanner;
      objectiveHudTimer = 5.0;
    } else if (objectiveHudTimer > 0) {
      objectiveHudTimer = Math.max(0, objectiveHudTimer - dt);
    }
    if (weaponHudTimer > 0) {
      weaponHudTimer = Math.max(0, weaponHudTimer - dt);
    }

    hud.update({
      compoundName: compound.name,
      floor: player.floor,
      crouched: player.crouched,
      sprinting: isSprinting && playerMoving,
      draggingBody: isDragging,
      stamina: staminaState.stamina,
      staminaExhausted: staminaState.exhausted,
      insideBuildingName,
      locationBannerText: locationBannerTimer > 0 ? currentLocationName : null,
      resetActive: resetState.active,
      resetProgress: resetState.progress,
      hp: player.hp,
      maxHp: MAX_PLAYER_HP,
      alive: player.alive,
      extracted: objectiveCtrl.extracted && !m1OutroActive && !betrayalCutscene.state.active,
      runSummary,
      elapsedSeconds: runStats.elapsedSeconds,
      muted: audio.muted,
      escalation: compoundAlert,
      globalAlarmActive: globalAlarmOn,
      focusBlend,
      concentration: focusState.concentration,
      concentrationDepleted: focusState.depleted,
      focusActive: focusState.active,
      godMode,
      visualMode,
      ...buildLoadoutHudProps(),
      empCharges: empCtrl.charges,
      empMaxCharges: empCtrl.maxCharges,
      smokeCharges: smokeSystem.charges,
      smokeMaxCharges: smokeSystem.maxCharges,
      smokeReady: smokeSystem.canThrow(),
      lureReady: lureSystem.canThrow(),
      aimingLure,
      hitFlash,
      objectiveText: currentObjectiveBanner,
      interactPrompt: currentPrompt,
      toastText,
      toastTone,
      introActive: false,
      erasedOverride: compound.id === 'smugglers-haven' && betrayalDone,
    });
  };

  const loop = (now: number) => {
    rafId = window.requestAnimationFrame(loop);
    const dt = lastTime === 0 ? 1 / 60 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    step(dt);
    postProcessing.render(elapsedTime);
  };

  return {
    start() {
      if (rafId !== null) return;
      lastTime = 0;
      rafId = window.requestAnimationFrame(loop);
    },

    resetInfiltration,

    dispose() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      audio.dispose();
      postProcessing.dispose();
      atmosphere.dispose();
      built.dispose();
      for (const gv of guardVisuals) gv.dispose();
      for (const cv of cameraVisuals) cv.dispose();
      globalBeacons.dispose();
      bodyVisuals.dispose();
      objectiveVisuals.dispose();
      lootVisuals.dispose();
      effectsVisual.dispose();
      combatVfx.dispose();
      smokeVisuals.dispose();
      dialogueOverlay.dispose();
      loreModal.dispose();
      cutsceneOverlay.dispose();
      pauseModal.dispose();
      settingsModal.dispose();
      hud.destroy();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
