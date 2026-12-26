import * as THREE from 'three';
import { resolveCircleAABBs, sampleElevation } from './collision';
import { getCutawayTargets } from './cutaway';
import { createGuardManager, SPRINT_HEAR_RADIUS } from './guards';
import { HoldResetController } from './holdReset';
import { shouldIgnoreGameplayKey } from './input';
import { computeLurePreview, createLureSystem } from './lure';
import { buildCompoundNavGrids } from './navGrid';
import { createStaminaController } from './stamina';
import { buildCompoundScene } from '../scene/buildCompound';
import { createOrthoCameraRig } from '../scene/cameraRig';
import { createGuardVisual, type GuardVisual } from '../scene/guardMesh';
import { createStealthEffectsVisual } from '../scene/lureMesh';
import { createPlayerMesh } from '../scene/playerMesh';
import type { CompoundData, EscalationState, FloorLevel } from '../types/compound';
import { createHud } from '../ui/hud';

export interface GameEngine {
  start(): void;
  resetInfiltration(): void;
  dispose(): void;
}

const STAND_SPEED = 5.4;
const SPRINT_SPEED = 7.8;
const CROUCH_SPEED = 2.75;
const PLAYER_RADIUS = 0.42;
const MAX_PLAYER_HP = 3;
const RESET_HOLD_SECONDS = 0.6;
const MAX_AIM_LEAD = 0.95;
const FOCUS_TIME_SCALE = 0.5;
const SPRINT_RIPPLE_INTERVAL = 0.34;

export function createGameEngine(
  container: HTMLElement,
  compound: CompoundData,
): GameEngine {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
  );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080d13);

  const built = buildCompoundScene(compound);
  scene.add(built.root);

  const navGrids = buildCompoundNavGrids(compound, built.colliders);
  const guardManager = createGuardManager(compound, built.colliders, navGrids);
  const lureSystem = createLureSystem();
  const staminaCtrl = createStaminaController();

  const cameraRig = createOrthoCameraRig(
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

  const effectsVisual = createStealthEffectsVisual();
  scene.add(effectsVisual.root);

  const hud = createHud(container, compound.name);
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
  let hitFlash = 0;
  let aimingLure = false;
  let sprintRippleTimer = 0;
  let compoundAlert: EscalationState = 'Patrol';
  let rafId: number | null = null;
  let lastTime = 0;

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

  const snapCutawaysImmediate = () => {
    for (const building of compound.buildings) {
      const target = getCutawayTargets(player.x, player.z, player.floor, building, {
        playerY: player.y,
        ramps: compound.ramps,
      });
      built.setCutawayOpacity(building.id, target.roofOpacity, target.upperFloorOpacity);
    }
  };

  const getGuardCutawayOpacity = (x: number, z: number, floor: FloorLevel): number => {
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
    hitFlash = 0;
    aimingLure = false;
    sprintRippleTimer = 0;
    compoundAlert = 'Patrol';

    guardManager.reset();
    lureSystem.reset();
    staminaCtrl.reset();
    effectsVisual.reset();
    holdReset.reset();

    cameraRig.snapTo(player.x, player.y, player.z);
    playerMesh.setState(player.x, player.y, player.z, player.yaw, player.crouched, 1);
    snapCutawaysImmediate();

    for (let i = 0; i < guardManager.guards.length; i++) {
      const g = guardManager.guards[i];
      const cut = getGuardCutawayOpacity(g.x, g.z, g.floor);
      guardVisuals[i]?.update(g, built.colliders, 0, cut, 1, player.x, player.z);
    }
  };

  resetInfiltration();

  const releaseLureThrow = () => {
    if (!player.alive || !lureSystem.canThrow()) return;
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
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (shouldIgnoreGameplayKey(e)) {
      return;
    }
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'KeyR' && !e.repeat && !player.alive) {
      resetInfiltration();
      return;
    }

    if (code === 'Escape' && aimingLure) {
      aimingLure = false;
      return;
    }

    if (player.alive && code === 'KeyC' && !e.repeat) {
      player.crouched = !player.crouched;
    }

    // Hold Q to aim Lure trajectory & sound ring; release Q to throw
    if (player.alive && code === 'KeyQ' && !e.repeat && lureSystem.canThrow()) {
      aimingLure = true;
    }

    keys.add(code);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    keys.delete(code);

    if (code === 'KeyQ' && aimingLure) {
      aimingLure = false;
      if (player.alive) {
        releaseLureThrow();
      }
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    // Right-click cancels an active Hold-Q lure aim without throwing
    if (e.button === 2 && aimingLure) {
      aimingLure = false;
    }
  };

  const onContextMenu = (e: MouseEvent) => {
    if (aimingLure || keys.has('KeyQ')) {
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
    renderer.setSize(w, h);
    cameraRig.resize(w, h);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('resize', onResize);

  const step = (dt: number) => {
    // 1. Hold-R reset check (unscaled dt)
    const resetState = holdReset.update(player.alive && keys.has('KeyR'), dt);
    if (resetState.triggered) {
      resetInfiltration();
      return;
    }

    // 2. Hold-Space Tactical Focus blend + smooth 0.5x timescale
    const focusHeld = player.alive && keys.has('Space');
    const targetFocus = focusHeld ? 1 : 0;
    const focusAlpha = 1 - Math.exp(-12 * dt);
    focusBlend += (targetFocus - focusBlend) * focusAlpha;
    if (focusBlend < 0.002 && targetFocus === 0) focusBlend = 0;

    const timeScale = 1 - focusBlend * (1 - FOCUS_TIME_SCALE);
    const simDt = dt * timeScale;

    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - dt * 2.8);
    }

    // 3. Camera-relative WASD movement + Shift stamina sprint
    let playerMoving = false;
    let inputForward = 0;
    let inputRight = 0;
    if (player.alive) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) inputForward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inputForward -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inputRight += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inputRight -= 1;
    }

    const hasMoveInput = inputForward !== 0 || inputRight !== 0;
    const shiftHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const wantSprint = player.alive && shiftHeld && hasMoveInput;
    if (wantSprint && player.crouched && !staminaCtrl.exhausted && staminaCtrl.stamina > 0) {
      player.crouched = false;
    }

    const staminaState = staminaCtrl.update(wantSprint, hasMoveInput, simDt);
    const isSprinting = staminaState.sprinting && hasMoveInput && player.alive;

    if (player.alive && hasMoveInput) {
      const { forward, right } = cameraRig.getBasisXZ();
      let mx = forward.x * inputForward + right.x * inputRight;
      let mz = forward.z * inputForward + right.z * inputRight;
      const len = Math.hypot(mx, mz);
      if (len > 0) {
        mx /= len;
        mz /= len;
      }

      const speed = isSprinting
        ? SPRINT_SPEED
        : player.crouched
          ? CROUCH_SPEED
          : STAND_SPEED;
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

    // 4. Mouse aim & subtle camera look-lead
    let leadX = 0;
    let leadZ = 0;
    if (hasMouseInput && player.alive) {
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

    // 5. Hold-Q Lure Aim Preview + update active Lures
    if (aimingLure && player.alive && lureSystem.canThrow()) {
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
      );
    } else {
      effectsVisual.setLurePreview(null, null);
    }

    const lureImpacts = lureSystem.update(simDt);
    for (const impact of lureImpacts) {
      guardManager.notifyLure(impact.x, impact.z, impact.floor, impact.radius);
    }

    // 6. Update Guards
    const guardResult = guardManager.update(simDt, {
      x: player.x,
      y: player.y,
      z: player.z,
      floor: player.floor,
      crouched: player.crouched,
      moving: playerMoving,
      sprinting: isSprinting && playerMoving,
      alive: player.alive,
    });
    compoundAlert = guardResult.highestState;

    for (const shot of guardResult.shots) {
      effectsVisual.spawnTracer(shot);
      lureSystem.spawnSoundRing(
        shot.fromX,
        shot.fromY - 1.15,
        shot.fromZ,
        shot.floor,
        shot.noiseRadius,
        'gunshot',
      );
      if (shot.hitPlayer && player.alive) {
        player.hp = Math.max(0, player.hp - 1);
        hitFlash = 1.0;
        if (player.hp <= 0) {
          player.alive = false;
          aimingLure = false;
        }
      }
    }

    // 7. Smooth building cutaway fade with doorway & ramp peek (unscaled dt)
    let insideBuildingName: string | null = null;
    const fadeAlpha = 1 - Math.exp(-10 * dt);
    let warehouseUpperOpacity = 0;
    for (const building of compound.buildings) {
      const runtime = built.cutaways.get(building.id);
      if (!runtime) continue;
      const fp = building.footprint;
      if (
        player.x >= fp.minX &&
        player.x <= fp.maxX &&
        player.z >= fp.minZ &&
        player.z <= fp.maxZ
      ) {
        insideBuildingName = building.name;
      }
      const targets = getCutawayTargets(player.x, player.z, player.floor, building, {
        playerY: player.y,
        ramps: compound.ramps,
      });
      const nextRoof =
        runtime.currentRoofOpacity +
        (targets.roofOpacity - runtime.currentRoofOpacity) * fadeAlpha;
      const nextUpper =
        runtime.currentUpperOpacity +
        (targets.upperFloorOpacity - runtime.currentUpperOpacity) * fadeAlpha;
      built.setCutawayOpacity(building.id, nextRoof, nextUpper);
      warehouseUpperOpacity = nextUpper * (1 - nextRoof);
    }

    // 8. Sync visuals, camera, and HUD
    playerMesh.setState(
      player.x,
      player.y,
      player.z,
      player.yaw,
      player.crouched || !player.alive,
      simDt,
    );

    for (let i = 0; i < guardManager.guards.length; i++) {
      const g = guardManager.guards[i];
      const cut = getGuardCutawayOpacity(g.x, g.z, g.floor);
      guardVisuals[i]?.update(g, built.colliders, focusBlend, cut, dt, player.x, player.z);
    }

    effectsVisual.update(
      lureSystem.projectiles,
      lureSystem.rings,
      warehouseUpperOpacity,
      simDt,
    );

    cameraRig.update(player.x, player.y, player.z, dt, leadX, leadZ);

    hud.update({
      compoundName: compound.name,
      floor: player.floor,
      crouched: player.crouched,
      sprinting: isSprinting && playerMoving,
      stamina: staminaState.stamina,
      staminaExhausted: staminaState.exhausted,
      insideBuildingName,
      resetActive: resetState.active,
      resetProgress: resetState.progress,
      hp: player.hp,
      maxHp: MAX_PLAYER_HP,
      alive: player.alive,
      escalation: compoundAlert,
      focusBlend,
      lureReady: lureSystem.canThrow(),
      aimingLure,
      hitFlash,
    });
  };

  const loop = (now: number) => {
    rafId = window.requestAnimationFrame(loop);
    const dt = lastTime === 0 ? 1 / 60 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    step(dt);
    renderer.render(scene, cameraRig.camera);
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
      for (const gv of guardVisuals) gv.dispose();
      effectsVisual.dispose();
      hud.destroy();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
