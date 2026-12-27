import * as THREE from 'three';
import type { BodyRuntime } from '../game/bodies';
import type { FloorLevel } from '../types/compound';

export interface BodyVisualManager {
  readonly root: THREE.Group;
  update(
    bodies: readonly BodyRuntime[],
    getCutawayOpacity: (x: number, z: number, floor: FloorLevel) => number,
    highlightGuardId: string | null,
  ): void;
  reset(): void;
  dispose(): void;
}

interface BodyMeshEntry {
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  mats: THREE.MeshStandardMaterial[];
}

export function createBodyVisualManager(): BodyVisualManager {
  const root = new THREE.Group();
  root.name = 'neutralized-bodies-root';

  const entries = new Map<string, BodyMeshEntry>();

  const torsoGeo = new THREE.BoxGeometry(0.56, 0.26, 0.88);
  const headGeo = new THREE.BoxGeometry(0.3, 0.26, 0.3);
  const legGeo = new THREE.BoxGeometry(0.42, 0.22, 0.65);
  const ringGeo = new THREE.RingGeometry(0.56, 0.68, 24);
  ringGeo.rotateX(-Math.PI / 2);

  const createEntry = (guardId: string): BodyMeshEntry => {
    const group = new THREE.Group();
    group.name = `body-${guardId}`;

    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x262d36,
      roughness: 0.82,
      metalness: 0.12,
      transparent: true,
    });
    const vestMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c32,
      roughness: 0.78,
      metalness: 0.14,
      transparent: true,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x9aa9b4,
      roughness: 0.7,
      transparent: true,
    });

    const torso = new THREE.Mesh(torsoGeo, vestMat);
    torso.position.set(0, 0.14, 0.05);
    torso.castShadow = true;
    torso.receiveShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(0, 0.14, 0.62);
    head.castShadow = true;
    group.add(head);

    const legs = new THREE.Mesh(legGeo, suitMat);
    legs.position.set(0, 0.12, -0.62);
    legs.castShadow = true;
    group.add(legs);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffaa33,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.035;
    ring.renderOrder = 6;
    group.add(ring);

    root.add(group);
    return { group, ringMat, mats: [suitMat, vestMat, headMat] };
  };

  const clearAll = () => {
    for (const e of entries.values()) {
      root.remove(e.group);
      e.ringMat.dispose();
      for (const m of e.mats) m.dispose();
    }
    entries.clear();
  };

  return {
    root,

    update(bodies, getCutawayOpacity, highlightGuardId) {
      const seen = new Set<string>();
      for (const b of bodies) {
        seen.add(b.guardId);
        let entry = entries.get(b.guardId);
        if (!entry) {
          entry = createEntry(b.guardId);
          entries.set(b.guardId, entry);
        }

        if (b.hidden) {
          entry.group.visible = false;
          continue;
        }

        const cut = Math.max(0, Math.min(1, getCutawayOpacity(b.x, b.z, b.floor)));
        entry.group.visible = cut > 0.03;
        if (!entry.group.visible) continue;

        entry.group.position.set(b.x, b.y, b.z);
        entry.group.rotation.y = b.yaw;

        for (const m of entry.mats) {
          m.opacity = cut;
          m.depthWrite = cut > 0.65;
        }

        const isFocus = b.beingDragged || b.guardId === highlightGuardId;
        entry.ringMat.color.setHex(b.beingDragged ? 0x8ee3ef : 0xffaa33);
        entry.ringMat.opacity = (isFocus ? 0.72 : 0.24) * cut;
      }

      for (const [id, entry] of entries.entries()) {
        if (!seen.has(id)) {
          root.remove(entry.group);
          entry.ringMat.dispose();
          for (const m of entry.mats) m.dispose();
          entries.delete(id);
        }
      }
    },

    reset: clearAll,

    dispose() {
      clearAll();
      torsoGeo.dispose();
      headGeo.dispose();
      legGeo.dispose();
      ringGeo.dispose();
    },
  };
}
