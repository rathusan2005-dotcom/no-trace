import * as THREE from 'three';
import type { CompoundData, FloorLevel } from '../types/compound';

export interface ObjectiveVisuals {
  readonly root: THREE.Group;
  update(params: {
    briefcaseSecured: boolean;
    officeUnlocked: boolean;
    draggingBody: boolean;
    terminalDisabled: boolean;
    playerFloor: FloorLevel;
    getCutawayOpacity: (x: number, z: number, floor: FloorLevel) => number;
    getSpotCount: (spotId: string) => number;
    isKeyPickedUp?: (keyId: string) => boolean;
    dt: number;
  }): void;
  dispose(): void;
}

export function createObjectiveVisuals(compound: CompoundData): ObjectiveVisuals {
  const root = new THREE.Group();
  root.name = 'objective-visuals-root';

  // --- 1. PRIMARY OBJECTIVE BRIEFCASE (on 2F office desk) ---
  const briefcaseGroup = new THREE.Group();
  const briefcaseMats: THREE.Material[] = [];
  if (compound.objective) {
    const deskProp = compound.props.find(
      (p) =>
        p.floor === compound.objective!.floor &&
        Math.hypot(p.x - compound.objective!.x, p.z - compound.objective!.z) < 1.2,
    );
    const baseY =
      (compound.objective.floor === 1 ? 3.52 : 0) + (deskProp ? deskProp.height : 0.05);
    briefcaseGroup.position.set(compound.objective.x, baseY, compound.objective.z);

    const caseMat = new THREE.MeshStandardMaterial({
      color: 0x1b242c,
      emissive: 0x26758c,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.6,
      transparent: true,
    });
    const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.48), caseMat);
    caseMesh.position.y = 0.12;
    caseMesh.castShadow = true;
    briefcaseGroup.add(caseMesh);
    briefcaseMats.push(caseMat);

    const latchMat = new THREE.MeshBasicMaterial({
      color: 0xffc864,
      transparent: true,
    });
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.06), latchMat);
    latch.position.set(0, 0.15, 0.25);
    briefcaseGroup.add(latch);
    briefcaseMats.push(latchMat);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x6ce0f0,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.58, 28).rotateX(-Math.PI / 2),
      haloMat,
    );
    halo.position.y = 0.02;
    briefcaseGroup.add(halo);
    briefcaseMats.push(haloMat);

    root.add(briefcaseGroup);
  }

  // --- 2. EXTRACTION ZONE RING AT VAN ---
  const extractGroup = new THREE.Group();
  const extractRingMat = new THREE.MeshBasicMaterial({
    color: 0x6ce0f0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const extractInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffc864,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  if (compound.extraction) {
    const r = compound.extraction.radius;
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.18, r, 48).rotateX(-Math.PI / 2),
      extractRingMat,
    );
    outerRing.renderOrder = 7;
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(r * 0.5, r * 0.56, 36).rotateX(-Math.PI / 2),
      extractInnerMat,
    );
    innerRing.renderOrder = 7;
    extractGroup.position.set(compound.extraction.x, 0.055, compound.extraction.z);
    extractGroup.add(outerRing, innerRing);
    extractGroup.visible = false;
    root.add(extractGroup);
  }

  // --- 3. HIDING SPOT RINGS (light up smoothly when dragging a body!) ---
  const spotRings: {
    id: string;
    x: number;
    z: number;
    floor: FloorLevel;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }[] = [];
  const spotRingGeo = new THREE.RingGeometry(0.55, 0.72, 28).rotateX(-Math.PI / 2);

  for (const spot of compound.hidingSpots) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x6ce0f0,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(spotRingGeo, mat);
    mesh.position.set(spot.x, spot.floor === 1 ? 3.55 : 0.05, spot.z);
    mesh.renderOrder = 7;
    mesh.visible = false;
    root.add(mesh);
    spotRings.push({ id: spot.id, x: spot.x, z: spot.z, floor: spot.floor, mesh, mat });
  }

  // --- 4. SECURITY TERMINAL INTERACTION RING ---
  const termRings: {
    x: number;
    z: number;
    floor: FloorLevel;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }[] = [];
  for (const term of compound.terminalLinks) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff4d4f,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(spotRingGeo, mat);
    mesh.position.set(term.x - 1.15, term.floor === 1 ? 3.55 : 0.05, term.z);
    mesh.renderOrder = 7;
    root.add(mesh);
    termRings.push({ x: term.x, z: term.z, floor: term.floor, mesh, mat });
  }

  // --- 5. OPTIONAL KEY PICKUP BEACONS (e.g. Workshop shortcut key) ---
  const keyPickupsVisual: {
    id: string;
    x: number;
    z: number;
    floor: FloorLevel;
    group: THREE.Group;
    mats: THREE.Material[];
  }[] = [];
  const keyGeo = new THREE.BoxGeometry(0.42, 0.08, 0.22);
  const keyRingGeo = new THREE.RingGeometry(0.32, 0.44, 24).rotateX(-Math.PI / 2);

  for (const k of compound.keyPickups ?? []) {
    const deskProp = compound.props.find(
      (p) =>
        (p.floor === 'all' || p.floor === k.floor) &&
        Math.hypot(p.x - k.x, p.z - k.z) < 1.2,
    );
    const baseY = (k.floor === 1 ? 3.52 : 0) + (deskProp ? deskProp.height + 0.04 : 0.1);
    const group = new THREE.Group();
    group.name = `key-pickup-${k.id}`;
    group.position.set(k.x, baseY, k.z);

    const kMat = new THREE.MeshStandardMaterial({
      color: 0xffc864,
      emissive: 0xd98f1e,
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.7,
      transparent: true,
    });
    const keyMesh = new THREE.Mesh(keyGeo, kMat);
    keyMesh.position.y = 0.08;
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xffc864,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(keyRingGeo, rMat);
    rMesh.position.y = 0.02;
    group.add(keyMesh, rMesh);
    root.add(group);
    keyPickupsVisual.push({ id: k.id, x: k.x, z: k.z, floor: k.floor, group, mats: [kMat, rMat] });
  }

  let elapsed = 0;

  return {
    root,

    update({
      briefcaseSecured,
      draggingBody,
      terminalDisabled,
      playerFloor,
      getCutawayOpacity,
      getSpotCount,
      isKeyPickedUp,
      dt,
    }) {
      elapsed += Math.max(0, dt);
      const pulse = 0.72 + 0.28 * Math.sin(elapsed * 4.2);

      // Briefcase visibility & subtle hover shimmer
      if (compound.objective) {
        if (briefcaseSecured) {
          briefcaseGroup.visible = false;
        } else {
          const cut = getCutawayOpacity(
            compound.objective.x,
            compound.objective.z,
            compound.objective.floor,
          );
          briefcaseGroup.visible = cut > 0.04;
          for (const m of briefcaseMats) {
            m.opacity = (m instanceof THREE.MeshBasicMaterial ? 0.78 * pulse : 1) * cut;
          }
        }
      }

      // Extraction zone pulses brightly once briefcase is secured
      if (compound.extraction) {
        extractGroup.visible = briefcaseSecured;
        if (briefcaseSecured) {
          extractRingMat.opacity = 0.45 + 0.35 * pulse;
          const innerPhase = (elapsed * 0.9) % 1;
          extractGroup.children[1].scale.setScalar(0.6 + innerPhase * 0.85);
          extractInnerMat.opacity = (1 - innerPhase) * 0.65;
        }
      }

      // Hiding Spot highlights when dragging a body on that floor
      for (const sr of spotRings) {
        const available = getSpotCount(sr.id) < 2;
        const cut = getCutawayOpacity(sr.x, sr.z, sr.floor);
        const show = draggingBody && available && sr.floor === playerFloor && cut > 0.05;
        sr.mesh.visible = show;
        if (show) {
          sr.mat.opacity = 0.65 * pulse * cut;
          sr.mesh.scale.setScalar(0.95 + 0.1 * pulse);
        }
      }

      // Security Terminal ring dims to cool teal once disabled
      for (const tr of termRings) {
        const cut = getCutawayOpacity(tr.x, tr.z, tr.floor);
        tr.mesh.visible = cut > 0.05 && !terminalDisabled;
        if (tr.mesh.visible) {
          tr.mat.opacity = 0.48 * pulse * cut;
        }
      }

      // Key pickup beacons hide once collected
      for (const kv of keyPickupsVisual) {
        const collected = isKeyPickedUp ? isKeyPickedUp(kv.id) : false;
        const cut = getCutawayOpacity(kv.x, kv.z, kv.floor);
        kv.group.visible = !collected && cut > 0.05;
        if (kv.group.visible) {
          kv.group.children[0].rotation.y = elapsed * 1.4;
          for (const m of kv.mats) {
            m.opacity = (m instanceof THREE.MeshBasicMaterial ? 0.72 * pulse : 1) * cut;
          }
        }
      }
    },

    dispose() {
      spotRingGeo.dispose();
      keyGeo.dispose();
      keyRingGeo.dispose();
      extractRingMat.dispose();
      extractInnerMat.dispose();
      for (const m of briefcaseMats) m.dispose();
      for (const sr of spotRings) sr.mat.dispose();
      for (const tr of termRings) tr.mat.dispose();
      for (const kv of keyPickupsVisual) {
        for (const m of kv.mats) m.dispose();
      }
    },
  };
}
