import * as THREE from 'three';
import type { SearchlightRuntime } from '../game/searchlights';

export interface SearchlightVisual {
  readonly root: THREE.Group;
  update(lights: readonly SearchlightRuntime[]): void;
  dispose(): void;
}

interface SearchlightEntry {
  id: string;
  pivot: THREE.Group;
  coneMat: THREE.MeshBasicMaterial;
  groundMat: THREE.MeshBasicMaterial;
  housingMat: THREE.MeshStandardMaterial;
  beamGroup: THREE.Group;
  spotLight: THREE.SpotLight;
}

export function createSearchlightVisual(
  lights: readonly SearchlightRuntime[],
): SearchlightVisual {
  const root = new THREE.Group();
  root.name = 'searchlights-root';

  const entries: SearchlightEntry[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const housingGeo = new THREE.BoxGeometry(0.65, 0.45, 0.8);
  disposableGeos.push(housingGeo);

  for (const l of lights) {
    const pivot = new THREE.Group();
    pivot.position.set(l.def.x, l.def.y, l.def.z);
    pivot.rotation.y = l.currentYaw;

    const housingMat = new THREE.MeshStandardMaterial({
      color: 0x1b242d,
      emissive: 0xe6f2ff,
      emissiveIntensity: 0.75,
      roughness: 0.45,
      metalness: 0.6,
    });
    const housing = new THREE.Mesh(housingGeo, housingMat);
    pivot.add(housing);
    disposableMats.push(housingMat);

    const beamGroup = new THREE.Group();
    pivot.add(beamGroup);

    // Ground sweeping projection fan matching fovDeg and range
    const fanGeo = new THREE.CircleGeometry(
      l.def.range,
      20,
      Math.PI / 2 - l.fovRad * 0.5,
      l.fovRad,
    );
    fanGeo.rotateX(-Math.PI / 2);
    // Align circle's +Z axis with searchlight yaw=0 (+Z)
    fanGeo.rotateY(Math.PI);
    disposableGeos.push(fanGeo);

    const groundMat = new THREE.MeshBasicMaterial({
      color: 0xe8f4ff,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const groundFan = new THREE.Mesh(fanGeo, groundMat);
    groundFan.position.y = -(l.def.y - (l.def.floor === 1 ? 3.55 : 0.06));
    groundFan.renderOrder = 6;
    beamGroup.add(groundFan);
    disposableMats.push(groundMat);

    // Subtle volumetric white searchlight beam cone from housing down to ground
    const coneHeight = l.def.range * 0.85;
    const coneRadius = Math.tan(l.fovRad * 0.42) * coneHeight;
    const coneGeo = new THREE.ConeGeometry(coneRadius, coneHeight, 16, 1, true);
    coneGeo.translate(0, -coneHeight * 0.5, 0);
    const dir = new THREE.Vector3(0, -l.def.y, l.def.range * 0.62).normalize();
    coneGeo.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir),
    );
    disposableGeos.push(coneGeo);

    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xdff0ff,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    beamGroup.add(cone);
    disposableMats.push(coneMat);

    // Non-shadow white LED SpotLight to keep 60 FPS
    const spotLight = new THREE.SpotLight(
      0xeef6ff,
      36,
      l.def.range + 6,
      Math.min(Math.PI * 0.35, l.fovRad * 0.8),
      0.65,
      1.3,
    );
    spotLight.castShadow = false;
    const targetObj = new THREE.Object3D();
    targetObj.position.set(0, -l.def.y, l.def.range * 0.65);
    beamGroup.add(spotLight, targetObj);
    spotLight.target = targetObj;

    root.add(pivot);
    entries.push({
      id: l.def.id,
      pivot,
      coneMat,
      groundMat,
      housingMat,
      beamGroup,
      spotLight,
    });
  }

  return {
    root,
    update(nextLights) {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const runtime = nextLights.find((l) => l.def.id === entry.id);
        if (!runtime) continue;
        entry.pivot.rotation.y = runtime.currentYaw;
        entry.beamGroup.visible = runtime.active;
        entry.spotLight.intensity = runtime.active ? 36 : 0;
        entry.housingMat.emissiveIntensity = runtime.active ? 0.75 : 0.05;

        if (runtime.active) {
          const det = runtime.detectionProgress;
          if (det > 0.7) {
            entry.groundMat.color.setHex(0xff5252);
            entry.coneMat.color.setHex(0xff7878);
            entry.groundMat.opacity = 0.28 + det * 0.14;
            entry.coneMat.opacity = 0.13;
          } else if (det > 0.1) {
            entry.groundMat.color.setHex(0xffd66b);
            entry.coneMat.color.setHex(0xffe190);
            entry.groundMat.opacity = 0.22 + det * 0.12;
            entry.coneMat.opacity = 0.11;
          } else {
            entry.groundMat.color.setHex(0xe8f4ff);
            entry.coneMat.color.setHex(0xdff0ff);
            entry.groundMat.opacity = 0.16;
            entry.coneMat.opacity = 0.08;
          }
        }
      }
    },
    dispose() {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
