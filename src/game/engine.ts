import * as THREE from 'three';
import { resolveCircleAABBs, sampleElevation } from './collision';
import { getCutawayTargets } from './cutaway';
import { HoldResetController } from './holdReset';
import { shouldIgnoreGameplayKey } from './input';
import { buildCompoundScene } from '../scene/buildCompound';
import { createOrthoCameraRig } from '../scene/cameraRig';
import { createPlayerMesh } from '../scene/playerMesh';
import type { CompoundData, FloorLevel } from '../types/compound';
import { createHud } from '../ui/hud';

export interface GameEngine {
  start(): void;
  resetInfiltration(): void;
  dispose(): void;
}

const STAND_SPEED = 5.4;
const CROUCH_SPEED = 2.75;
const PLAYER_RADIUS = 0.42;
const RESET_HOLD_SECONDS = 0.6;
const MAX_AIM_LEAD = 0.95;

export function createGameEngine(
  container: HTMLElement,
  compound: CompoundData,
): GameEngine {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080d13);

  const built = buildCompoundScene(compound);
  scene.add(built.root);

  const cameraRig = createOrthoCameraRig(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
  );

  const playerMesh = createPlayerMesh();
  scene.add(playerMesh.root);

  const hud = createHud(container, compound.name);
  const holdReset = new HoldResetController(RESET_HOLD_SECONDS);

  const player = {
    x: compound.spawn.x,
    y: 0,
    z: compound.spawn.z,
    floor: compound.spawn.floor as FloorLevel,
    yaw: compound.spawn.yaw,
    crouched: false,
  };

  const keys = new Set<string>();
  let mouseNdcX = 0;
  let mouseNdcY = 0;
  let hasMouseInput = false;
  let rafId: number | null = null;
  let lastTime = 0;

  const snapCutawaysImmediate = () => {
    for (const building of compound.buildings) {
      const target = getCutawayTargets(player.x, player.z, player.floor, building);
      built.setCutawayOpacity(building.id, target.roofOpacity, target.upperFloorOpacity);
    }
  };

  const resetInfiltration = () => {
    player.x = compound.spawn.x;
    player.y = 0;
    player.z = compound.spawn.z;
    player.floor = compound.spawn.floor;
    player.yaw = compound.spawn.yaw;
    player.crouched = false;
    cameraRig.snapTo(player.x, player.y, player.z);
    playerMesh.setState(player.x, player.y, player.z, player.yaw, player.crouched, 1);
    snapCutawaysImmediate();
  };

  resetInfiltration();

  const onKeyDown = (e: KeyboardEvent) => {
    if (shouldIgnoreGameplayKey(e)) {
      return;
    }
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (code === 'KeyC' && !e.repeat) {
      player.crouched = !player.crouched;
    }
    keys.add(code);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  const onBlur = () => {
    keys.clear();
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
  window.addEventListener('blur', onBlur);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('resize', onResize);

  const step = (dt: number) => {
    // 1. Hold-R reset check
    const resetState = holdReset.update(keys.has('KeyR'), dt);
    if (resetState.triggered) {
      resetInfiltration();
    }

    // 2. Camera-relative WASD movement
    let inputForward = 0;
    let inputRight = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) inputForward += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) inputForward -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) inputRight += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) inputRight -= 1;

    if (inputForward !== 0 || inputRight !== 0) {
      const { forward, right } = cameraRig.getBasisXZ();
      let mx = forward.x * inputForward + right.x * inputRight;
      let mz = forward.z * inputForward + right.z * inputRight;
      const len = Math.hypot(mx, mz);
      if (len > 0) {
        mx /= len;
        mz /= len;
      }

      const speed = player.crouched ? CROUCH_SPEED : STAND_SPEED;
      const nextX = player.x + mx * speed * dt;
      const nextZ = player.z + mz * speed * dt;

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

    // 3. Mouse aim & subtle camera look-lead
    let leadX = 0;
    let leadZ = 0;
    if (hasMouseInput) {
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

    // 4. Smooth building cutaway fade
    let insideBuildingName: string | null = null;
    const fadeAlpha = 1 - Math.exp(-10 * dt);
    for (const building of compound.buildings) {
      const runtime = built.cutaways.get(building.id);
      if (!runtime) continue;
      const targets = getCutawayTargets(player.x, player.z, player.floor, building);
      if (targets.roofOpacity < 1) {
        insideBuildingName = building.name;
      }
      const nextRoof =
        runtime.currentRoofOpacity +
        (targets.roofOpacity - runtime.currentRoofOpacity) * fadeAlpha;
      const nextUpper =
        runtime.currentUpperOpacity +
        (targets.upperFloorOpacity - runtime.currentUpperOpacity) * fadeAlpha;
      built.setCutawayOpacity(building.id, nextRoof, nextUpper);
    }

    // 5. Update visuals, camera, and HUD
    playerMesh.setState(player.x, player.y, player.z, player.yaw, player.crouched, dt);
    cameraRig.update(player.x, player.y, player.z, dt, leadX, leadZ);

    hud.update({
      compoundName: compound.name,
      floor: player.floor,
      crouched: player.crouched,
      insideBuildingName,
      resetActive: resetState.active,
      resetProgress: resetState.progress,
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
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      hud.destroy();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
