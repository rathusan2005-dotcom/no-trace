import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import dockyardRaw from '../src/compounds/dockyard.json';
import { createAtmosphereSystem } from '../src/scene/atmosphere';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardRaw as unknown as CompoundData;

describe('createAtmosphereSystem', () => {
  it('creates rain-streaks, puddle-ripples, and atmosphere-motes with expected types', () => {
    const atm = createAtmosphereSystem(dockyard);
    const rain = atm.root.getObjectByName('rain-streaks');
    const ripples = atm.root.getObjectByName('puddle-ripples');
    const motes = atm.root.getObjectByName('atmosphere-motes');

    expect(rain).toBeInstanceOf(THREE.InstancedMesh);
    expect(ripples).toBeInstanceOf(THREE.InstancedMesh);
    expect(motes).toBeInstanceOf(THREE.Points);
    atm.dispose();
  });

  it('updates cleanly for 30 frames and keeps every puddle ripple outside building footprints', () => {
    const atm = createAtmosphereSystem(dockyard);
    const ripples = atm.root.getObjectByName('puddle-ripples') as THREE.InstancedMesh;
    const mat = new THREE.Matrix4();
    const pos = new THREE.Vector3();

    for (let f = 0; f < 30; f++) {
      expect(() => atm.update(0, 0, 0.016)).not.toThrow();
    }

    for (let i = 0; i < ripples.count; i++) {
      ripples.getMatrixAt(i, mat);
      pos.setFromMatrixPosition(mat);
      for (const b of dockyard.buildings) {
        const fp = b.footprint;
        const inside =
          pos.x >= fp.minX && pos.x <= fp.maxX && pos.z >= fp.minZ && pos.z <= fp.maxZ;
        expect(inside, `ripple ${i} landed inside ${b.id} at (${pos.x}, ${pos.z})`).toBe(false);
      }
    }

    atm.dispose();
  });

  it('builds alpineSnow blowing snow, breath puffs, and footprints cleanly while disabling puddle ripples', () => {
    const snowCompound: CompoundData = { ...dockyard, theme: 'alpineSnow' };
    const atm = createAtmosphereSystem(snowCompound);
    expect(atm.root.getObjectByName('snow-flakes')).toBeInstanceOf(THREE.InstancedMesh);
    expect(atm.root.getObjectByName('cold-breath-puffs')).toBeInstanceOf(THREE.InstancedMesh);
    const fpMesh = atm.root.getObjectByName('snow-footprints') as THREE.InstancedMesh;
    const rimMesh = atm.root.getObjectByName('snow-footprints-sprint-rim') as THREE.InstancedMesh;
    expect(fpMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(rimMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(atm.root.getObjectByName('puddle-ripples')?.visible).toBe(false);
    expect(() =>
      atm.update(0, 0, 0.016, [{ x: 0, y: 1.5, z: 0, yaw: 0, cold: true }]),
    ).not.toThrow();

    atm.syncFootprints([
      {
        id: 1,
        x: 2,
        z: 3,
        yaw: 0,
        floor: 0,
        permanent: true,
        age: 0,
        fadeSec: 14,
        isPlayer: true,
        side: 1,
        opacity: 0.85,
      },
      {
        id: 2,
        x: 4,
        z: 5,
        yaw: 0,
        floor: 0,
        permanent: false,
        age: 0,
        fadeSec: 14,
        isPlayer: true,
        side: -1,
        opacity: 0.65,
      },
    ]);

    const mat = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    // Permanent sprint print sits cleanly above snow with rim enabled
    fpMesh.getMatrixAt(0, mat);
    mat.decompose(pos, quat, scale);
    expect(pos.y).toBeGreaterThanOrEqual(0.04);
    expect(scale.x).toBeGreaterThan(1.0);

    rimMesh.getMatrixAt(0, mat);
    mat.decompose(pos, quat, scale);
    expect(pos.y).toBeGreaterThanOrEqual(0.04);
    expect(scale.x).toBeGreaterThan(1.0);

    // Non-permanent walk print sits above snow with rim hidden
    fpMesh.getMatrixAt(1, mat);
    mat.decompose(pos, quat, scale);
    expect(pos.y).toBeGreaterThanOrEqual(0.04);
    expect(scale.x).toBeGreaterThan(0.5);

    rimMesh.getMatrixAt(1, mat);
    mat.decompose(pos, quat, scale);
    expect(scale.x).toBe(0);
    expect(pos.y).toBeLessThan(0);

    // Empty sync clears both meshes
    atm.syncFootprints([]);
    fpMesh.getMatrixAt(0, mat);
    mat.decompose(pos, quat, scale);
    expect(scale.x).toBe(0);
    rimMesh.getMatrixAt(0, mat);
    mat.decompose(pos, quat, scale);
    expect(scale.x).toBe(0);

    atm.dispose();
  });
});
