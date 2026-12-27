import * as THREE from 'three';
import type { CompoundData, RectBounds } from '../types/compound';

export interface AtmosphereSystem {
  root: THREE.Group;
  update(focusX: number, focusZ: number, dt: number): void;
  dispose(): void;
}

const RAIN_COUNT = 240;
const RIPPLE_COUNT = 36;
const MOTE_COUNT = 72;
const RAIN_BOX_SIZE = 38;
const RAIN_TOP_Y = 14;
const WIND_VX = -2.2;
const WIND_VY = -14.5;
const WIND_VZ = 1.25;

function makeRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function isInsideAnyBuilding(x: number, z: number, footprints: readonly RectBounds[]): boolean {
  for (let i = 0; i < footprints.length; i++) {
    const fp = footprints[i];
    if (x >= fp.minX && x <= fp.maxX && z >= fp.minZ && z <= fp.maxZ) {
      return true;
    }
  }
  return false;
}

export function createAtmosphereSystem(compound: CompoundData): AtmosphereSystem {
  const root = new THREE.Group();
  root.name = 'atmosphere-root';

  const rand = makeRng(8087);
  const footprints: RectBounds[] = compound.buildings.map((b) => b.footprint);
  const bounds = compound.bounds;

  // --- 1. SLANTED RAIN STREAKS (camera-wrapped InstancedMesh, zero per-frame alloc) ---
  const rainGeo = new THREE.PlaneGeometry(0.024, 0.72);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0x8fb2c8,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
  rainMesh.name = 'rain-streaks';
  rainMesh.frustumCulled = false;

  const rainX = new Float32Array(RAIN_COUNT);
  const rainY = new Float32Array(RAIN_COUNT);
  const rainZ = new Float32Array(RAIN_COUNT);
  const rainSpeed = new Float32Array(RAIN_COUNT);

  for (let i = 0; i < RAIN_COUNT; i++) {
    rainX[i] = (rand() - 0.5) * RAIN_BOX_SIZE;
    rainY[i] = rand() * RAIN_TOP_Y;
    rainZ[i] = (rand() - 0.5) * RAIN_BOX_SIZE;
    rainSpeed[i] = 0.85 + rand() * 0.35;
  }

  // --- 2. EXTERIOR PUDDLE RIPPLE RINGS (guaranteed outside building footprints) ---
  const rippleGeo = new THREE.RingGeometry(0.09, 0.112, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0x96bed4,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rippleMesh = new THREE.InstancedMesh(rippleGeo, rippleMat, RIPPLE_COUNT);
  rippleMesh.name = 'puddle-ripples';
  rippleMesh.frustumCulled = false;

  const rippleX = new Float32Array(RIPPLE_COUNT);
  const rippleZ = new Float32Array(RIPPLE_COUNT);
  const rippleAge = new Float32Array(RIPPLE_COUNT);
  const rippleLife = new Float32Array(RIPPLE_COUNT);

  const pickExteriorPoint = (outIdx: number) => {
    const spanX = bounds.maxX - bounds.minX - 2;
    const spanZ = bounds.maxZ - bounds.minZ - 2;
    for (let attempt = 0; attempt < 24; attempt++) {
      const px = bounds.minX + 1 + rand() * spanX;
      const pz = bounds.minZ + 1 + rand() * spanZ;
      if (!isInsideAnyBuilding(px, pz, footprints)) {
        rippleX[outIdx] = px;
        rippleZ[outIdx] = pz;
        return;
      }
    }
    rippleX[outIdx] = bounds.minX + 1.5;
    rippleZ[outIdx] = bounds.maxZ - 1.5;
  };

  for (let i = 0; i < RIPPLE_COUNT; i++) {
    pickExteriorPoint(i);
    rippleLife[i] = 0.65 + rand() * 0.45;
    rippleAge[i] = rand() * rippleLife[i];
  }

  // --- 3. DRIFTING MIST / DUST MOTES NEAR LIGHT POOLS ---
  const anchors = compound.lights.filter(
    (l) => l.kind === 'sodium' || l.kind === 'crimson' || l.kind === 'interior',
  );
  const moteBaseX = new Float32Array(MOTE_COUNT);
  const moteBaseY = new Float32Array(MOTE_COUNT);
  const moteBaseZ = new Float32Array(MOTE_COUNT);
  const motePhase = new Float32Array(MOTE_COUNT);
  const motePositions = new Float32Array(MOTE_COUNT * 3);

  for (let i = 0; i < MOTE_COUNT; i++) {
    const anchor =
      anchors.length > 0
        ? anchors[i % anchors.length]
        : { x: (bounds.minX + bounds.maxX) / 2, y: 2.5, z: (bounds.minZ + bounds.maxZ) / 2 };
    moteBaseX[i] = anchor.x + (rand() - 0.5) * 7.5;
    moteBaseY[i] = 0.7 + rand() * 3.4;
    moteBaseZ[i] = anchor.z + (rand() - 0.5) * 7.5;
    motePhase[i] = rand() * Math.PI * 2;
    motePositions[i * 3] = moteBaseX[i];
    motePositions[i * 3 + 1] = moteBaseY[i];
    motePositions[i * 3 + 2] = moteBaseZ[i];
  }

  const moteGeo = new THREE.BufferGeometry();
  const motePosAttr = new THREE.BufferAttribute(motePositions, 3);
  moteGeo.setAttribute('position', motePosAttr);
  const moteMat = new THREE.PointsMaterial({
    color: 0xc8d8e2,
    size: 0.14,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.name = 'atmosphere-motes';

  root.add(rainMesh, rippleMesh, motePoints);

  // Scratch transform object reused every frame (zero allocations)
  const dummy = new THREE.Object3D();
  const rainRotZ = Math.atan2(WIND_VX, -WIND_VY);
  const rainRotX = Math.atan2(-WIND_VZ, -WIND_VY);
  const halfBox = RAIN_BOX_SIZE * 0.5;
  let elapsed = 0;

  const update = (focusX: number, focusZ: number, dt: number) => {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    elapsed += safeDt;

    // Update rain streaks wrapping around focus
    for (let i = 0; i < RAIN_COUNT; i++) {
      const s = rainSpeed[i];
      rainX[i] += WIND_VX * s * safeDt;
      rainY[i] += WIND_VY * s * safeDt;
      rainZ[i] += WIND_VZ * s * safeDt;

      if (rainY[i] < 0) {
        rainY[i] += RAIN_TOP_Y;
      }

      const relX = ((rainX[i] - focusX + halfBox) % RAIN_BOX_SIZE + RAIN_BOX_SIZE) % RAIN_BOX_SIZE - halfBox;
      const relZ = ((rainZ[i] - focusZ + halfBox) % RAIN_BOX_SIZE + RAIN_BOX_SIZE) % RAIN_BOX_SIZE - halfBox;
      const wx = focusX + relX;
      const wz = focusZ + relZ;

      const underRoof = isInsideAnyBuilding(wx, wz, footprints) && rainY[i] < 7.2;
      if (underRoof) {
        dummy.position.set(wx, -10, wz);
        dummy.scale.set(0, 0, 0);
      } else {
        dummy.position.set(wx, rainY[i], wz);
        dummy.rotation.set(rainRotX, 0.35, rainRotZ);
        dummy.scale.set(1, 1, 1);
      }
      dummy.updateMatrix();
      rainMesh.setMatrixAt(i, dummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;

    // Update exterior puddle ripples
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      rippleAge[i] += safeDt;
      if (rippleAge[i] >= rippleLife[i]) {
        rippleAge[i] -= rippleLife[i];
        pickExteriorPoint(i);
      }
      const t = rippleAge[i] / rippleLife[i];
      const scale = 0.3 + t * 2.9;
      const fadeScale = t > 0.85 ? scale * (1 - (t - 0.85) / 0.15) : scale;
      dummy.position.set(rippleX[i], 0.026, rippleZ[i]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(fadeScale, 1, fadeScale);
      dummy.updateMatrix();
      rippleMesh.setMatrixAt(i, dummy.matrix);
    }
    rippleMesh.instanceMatrix.needsUpdate = true;

    // Gentle light-pool dust mote drift
    for (let i = 0; i < MOTE_COUNT; i++) {
      const p = motePhase[i];
      motePositions[i * 3] = moteBaseX[i] + Math.sin(elapsed * 0.42 + p) * 0.55;
      motePositions[i * 3 + 1] = moteBaseY[i] + Math.sin(elapsed * 0.65 + p * 1.3) * 0.28;
      motePositions[i * 3 + 2] = moteBaseZ[i] + Math.cos(elapsed * 0.38 + p * 0.8) * 0.55;
    }
    motePosAttr.needsUpdate = true;
  };

  // Seed initial instance matrices
  update((bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2, 0);

  return {
    root,
    update,
    dispose() {
      rainGeo.dispose();
      rainMat.dispose();
      rippleGeo.dispose();
      rippleMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
    },
  };
}
