import * as THREE from 'three';
import type { Vec2 } from '../types/compound';

export interface OrthoCameraRig {
  camera: THREE.OrthographicCamera;
  snapTo(x: number, y: number, z: number): void;
  update(targetX: number, targetY: number, targetZ: number, dt: number, leadX?: number, leadZ?: number): void;
  resize(width: number, height: number): void;
  getAimPoint(ndcX: number, ndcY: number, planeY: number): Vec2 | null;
  getBasisXZ(): { forward: Vec2; right: Vec2 };
}

const FRUSTUM_HALF_HEIGHT = 11.2;
const CAMERA_OFFSET = new THREE.Vector3(18, 25, 18);

export function createOrthoCameraRig(width: number, height: number): OrthoCameraRig {
  const safeAspect = Math.max(0.1, width / Math.max(1, height));
  const camera = new THREE.OrthographicCamera(
    -FRUSTUM_HALF_HEIGHT * safeAspect,
    FRUSTUM_HALF_HEIGHT * safeAspect,
    FRUSTUM_HALF_HEIGHT,
    -FRUSTUM_HALF_HEIGHT,
    -40,
    140,
  );

  const currentFocus = new THREE.Vector3(0, 0, 0);
  const desiredFocus = new THREE.Vector3(0, 0, 0);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const intersection = new THREE.Vector3();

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
      syncCamera();
    },

    resize(nextWidth: number, nextHeight: number) {
      const aspect = Math.max(0.1, nextWidth / Math.max(1, nextHeight));
      camera.left = -FRUSTUM_HALF_HEIGHT * aspect;
      camera.right = FRUSTUM_HALF_HEIGHT * aspect;
      camera.top = FRUSTUM_HALF_HEIGHT;
      camera.bottom = -FRUSTUM_HALF_HEIGHT;
      camera.updateProjectionMatrix();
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
