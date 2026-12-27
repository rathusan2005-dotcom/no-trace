import * as THREE from 'three';
import type { FloorLevel, RectBounds, Vec2 } from '../types/compound';

export interface IntroCutawayFocus {
  x: number;
  y: number;
  z: number;
  floor: FloorLevel;
}

export interface IntroFlyoverFrame {
  active: boolean;
  phase: 'keyholder' | 'overview' | 'return' | 'done';
  cutawayFocus: IntroCutawayFocus | null;
}

export interface OrthoCameraRig {
  camera: THREE.OrthographicCamera;
  snapTo(x: number, y: number, z: number): void;
  setZoom(halfHeight: number): void;
  getZoom(): number;
  update(
    targetX: number,
    targetY: number,
    targetZ: number,
    dt: number,
    leadX?: number,
    leadZ?: number,
  ): void;
  startIntro(
    keyholderPos: IntroCutawayFocus,
    compoundBounds: RectBounds,
    playerPos: { x: number; y: number; z: number },
  ): void;
  skipIntro(): void;
  isIntroActive(): boolean;
  updateIntro(dt: number): IntroFlyoverFrame;
  resize(width: number, height: number): void;
  getAimPoint(ndcX: number, ndcY: number, planeY: number): Vec2 | null;
  getBasisXZ(): { forward: Vec2; right: Vec2 };
}

export const NORMAL_FRUSTUM_HALF_HEIGHT = 11.2;
export const KEYHOLDER_FRUSTUM_HALF_HEIGHT = 6.2;
export const OVERVIEW_FRUSTUM_HALF_HEIGHT = 23.0;

const BEAT_KEYHOLDER_SEC = 1.65;
const BEAT_OVERVIEW_SEC = 3.25;
const BEAT_TOTAL_SEC = 4.35;

const CAMERA_OFFSET = new THREE.Vector3(18, 25, 18);

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function createOrthoCameraRig(width: number, height: number): OrthoCameraRig {
  let aspect = Math.max(0.1, width / Math.max(1, height));
  let currentZoom = NORMAL_FRUSTUM_HALF_HEIGHT;

  const camera = new THREE.OrthographicCamera(
    -currentZoom * aspect,
    currentZoom * aspect,
    currentZoom,
    -currentZoom,
    -40,
    140,
  );

  const currentFocus = new THREE.Vector3(0, 0, 0);
  const desiredFocus = new THREE.Vector3(0, 0, 0);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const intersection = new THREE.Vector3();

  // Intro flyover runtime state
  let introActive = false;
  let introElapsed = 0;
  let introKeyholder: IntroCutawayFocus | null = null;
  let introOverviewZoom = OVERVIEW_FRUSTUM_HALF_HEIGHT;
  const introOverviewPos = new THREE.Vector3();
  const introPlayerPos = new THREE.Vector3();

  const applyProjection = () => {
    camera.left = -currentZoom * aspect;
    camera.right = currentZoom * aspect;
    camera.top = currentZoom;
    camera.bottom = -currentZoom;
    camera.updateProjectionMatrix();
  };

  const syncCamera = () => {
    camera.position.copy(currentFocus).add(CAMERA_OFFSET);
    camera.lookAt(currentFocus);
    camera.updateMatrixWorld();
  };

  syncCamera();

  const forwardVec = new THREE.Vector3(-CAMERA_OFFSET.x, 0, -CAMERA_OFFSET.z).normalize();
  const rightVec = new THREE.Vector3()
    .crossVectors(forwardVec, new THREE.Vector3(0, 1, 0))
    .normalize();

  return {
    camera,

    snapTo(x: number, y: number, z: number) {
      currentFocus.set(x, y, z);
      desiredFocus.set(x, y, z);
      syncCamera();
    },

    setZoom(halfHeight: number) {
      currentZoom = Math.max(4.0, halfHeight);
      applyProjection();
    },

    getZoom() {
      return currentZoom;
    },

    update(
      targetX: number,
      targetY: number,
      targetZ: number,
      dt: number,
      leadX = 0,
      leadZ = 0,
    ) {
      desiredFocus.set(targetX + leadX, targetY, targetZ + leadZ);
      const alpha = 1 - Math.exp(-8.5 * Math.max(0, dt));
      currentFocus.lerp(desiredFocus, alpha);
      if (Math.abs(currentZoom - NORMAL_FRUSTUM_HALF_HEIGHT) > 0.01) {
        currentZoom += (NORMAL_FRUSTUM_HALF_HEIGHT - currentZoom) * alpha;
        applyProjection();
      }
      syncCamera();
    },

    startIntro(keyholderPos, compoundBounds, playerPos) {
      introActive = true;
      introElapsed = 0;
      introKeyholder = { ...keyholderPos };
      const spanX = compoundBounds.maxX - compoundBounds.minX;
      const spanZ = compoundBounds.maxZ - compoundBounds.minZ;
      introOverviewZoom = Math.max(
        OVERVIEW_FRUSTUM_HALF_HEIGHT,
        Math.max(spanX, spanZ) * 0.34,
      );
      introOverviewPos.set(
        (compoundBounds.minX + compoundBounds.maxX) * 0.5,
        0,
        (compoundBounds.minZ + compoundBounds.maxZ) * 0.5,
      );
      introPlayerPos.set(playerPos.x, playerPos.y, playerPos.z);

      // Start zoomed directly onto the randomly rolled Keyholder
      currentFocus.set(keyholderPos.x, keyholderPos.y, keyholderPos.z);
      currentZoom = KEYHOLDER_FRUSTUM_HALF_HEIGHT;
      applyProjection();
      syncCamera();
    },

    skipIntro() {
      if (!introActive) return;
      introActive = false;
      currentZoom = NORMAL_FRUSTUM_HALF_HEIGHT;
      currentFocus.copy(introPlayerPos);
      desiredFocus.copy(introPlayerPos);
      applyProjection();
      syncCamera();
    },

    isIntroActive() {
      return introActive;
    },

    updateIntro(dt: number): IntroFlyoverFrame {
      if (!introActive || !introKeyholder) {
        return { active: false, phase: 'done', cutawayFocus: null };
      }

      introElapsed += Math.max(0, dt);

      if (introElapsed < BEAT_KEYHOLDER_SEC) {
        // Beat 1: Tight zoom on the Keyholder so player sees their face & key icon
        const t = smoothstep(introElapsed / 0.45);
        currentFocus.set(introKeyholder.x, introKeyholder.y, introKeyholder.z);
        currentZoom =
          KEYHOLDER_FRUSTUM_HALF_HEIGHT + (1 - t) * 1.6;
        applyProjection();
        syncCamera();
        return {
          active: true,
          phase: 'keyholder',
          cutawayFocus: introKeyholder,
        };
      }

      if (introElapsed < BEAT_OVERVIEW_SEC) {
        // Beat 2: Zoom out to full Compound overview so player sees Keyholder in map context
        const span = BEAT_OVERVIEW_SEC - BEAT_KEYHOLDER_SEC;
        const u = smoothstep(Math.min(1, (introElapsed - BEAT_KEYHOLDER_SEC) / (span * 0.58)));
        currentFocus.set(
          introKeyholder.x + (introOverviewPos.x - introKeyholder.x) * u,
          introKeyholder.y * (1 - u),
          introKeyholder.z + (introOverviewPos.z - introKeyholder.z) * u,
        );
        currentZoom =
          KEYHOLDER_FRUSTUM_HALF_HEIGHT +
          (introOverviewZoom - KEYHOLDER_FRUSTUM_HALF_HEIGHT) * u;
        applyProjection();
        syncCamera();
        return {
          active: true,
          phase: 'overview',
          cutawayFocus: introKeyholder,
        };
      }

      if (introElapsed < BEAT_TOTAL_SEC) {
        // Beat 3: Smooth glide back to player framing
        const span = BEAT_TOTAL_SEC - BEAT_OVERVIEW_SEC;
        const u = smoothstep((introElapsed - BEAT_OVERVIEW_SEC) / span);
        currentFocus.set(
          introOverviewPos.x + (introPlayerPos.x - introOverviewPos.x) * u,
          introOverviewPos.y + (introPlayerPos.y - introOverviewPos.y) * u,
          introOverviewPos.z + (introPlayerPos.z - introOverviewPos.z) * u,
        );
        currentZoom =
          introOverviewZoom +
          (NORMAL_FRUSTUM_HALF_HEIGHT - introOverviewZoom) * u;
        applyProjection();
        syncCamera();
        return {
          active: true,
          phase: 'return',
          cutawayFocus: null,
        };
      }

      // Finished
      introActive = false;
      currentZoom = NORMAL_FRUSTUM_HALF_HEIGHT;
      currentFocus.copy(introPlayerPos);
      desiredFocus.copy(introPlayerPos);
      applyProjection();
      syncCamera();
      return { active: false, phase: 'done', cutawayFocus: null };
    },

    resize(nextWidth: number, nextHeight: number) {
      aspect = Math.max(0.1, nextWidth / Math.max(1, nextHeight));
      applyProjection();
    },

    getAimPoint(ndcX: number, ndcY: number, planeY: number): Vec2 | null {
      ndc.set(ndcX, ndcY);
      raycaster.setFromCamera(ndc, camera);
      aimPlane.set(new THREE.Vector3(0, 1, 0), -planeY);
      const hit = raycaster.ray.intersectPlane(aimPlane, intersection);
      if (!hit) return null;
      return { x: hit.x, z: hit.z };
    },

    getBasisXZ() {
      return {
        forward: { x: forwardVec.x, z: forwardVec.z },
        right: { x: rightVec.x, z: rightVec.z },
      };
    },
  };
}
