import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createMaterialRegistry } from '../src/scene/materials';
import {
  ALL_PROP_KINDS,
  buildPropVisual,
  type PropBuildContext,
} from '../src/scene/propBuilders';
import type { PropDef } from '../src/types/compound';

function makeContext(): PropBuildContext {
  const materials = createMaterialRegistry();
  return {
    materials,
    registerCutaway: () => {},
    addInkEdges: (mesh, _buildingId, _layer, opacity = 0.85) => {
      const edges = new THREE.EdgesGeometry(mesh.geometry, 24);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x06090d, transparent: true, opacity }),
      );
      mesh.add(line);
    },
  };
}

describe('buildPropVisual', () => {
  it('supports all 29 prop kinds (10 Dockyard + 16 Tier 1 + 3 floor decals)', () => {
    expect(ALL_PROP_KINDS.length).toBe(29);
    const ctx = makeContext();

    for (const kind of ALL_PROP_KINDS) {
      const prop: PropDef = {
        id: `test-${kind}`,
        kind,
        x: 3,
        y: 0,
        z: -2,
        width: 2.0,
        height: 1.5,
        depth: 1.2,
        color: '#3a4a55',
        floor: 0,
        rotationY: 0.45,
      };
      const group = buildPropVisual(prop, ctx);
      expect(group).toBeInstanceOf(THREE.Group);
      expect(group.name).toBe(`prop-test-${kind}`);
      expect(group.position.x).toBeCloseTo(3, 4);
      expect(group.position.z).toBeCloseTo(-2, 4);
      expect(group.rotation.y).toBeCloseTo(0.45, 4);

      let meshCount = 0;
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshCount += 1;
      });
      expect(meshCount, `prop kind ${kind} produced no meshes`).toBeGreaterThanOrEqual(1);
    }

    ctx.materials.dispose();
  });

  it('places bayShutter and hazardDecal at exact world positions', () => {
    const ctx = makeContext();
    const shutter = buildPropVisual(
      {
        id: 'wh-bay-shutter',
        kind: 'bayShutter',
        x: 8.5,
        y: 2.6,
        z: 4.0,
        width: 4.1,
        height: 0.9,
        depth: 0.35,
        color: '#455561',
        floor: 0,
        solid: false,
      },
      ctx,
    );
    expect(shutter.position.x).toBeCloseTo(8.5, 4);
    expect(shutter.position.y).toBeCloseTo(2.6, 4);
    expect(shutter.position.z).toBeCloseTo(4.0, 4);

    const hazard = buildPropVisual(
      {
        id: 'wh-bay-hazard',
        kind: 'hazardDecal',
        x: 8.5,
        y: 0,
        z: 4.35,
        width: 4.2,
        height: 0.05,
        depth: 0.42,
        color: '#ffffff',
        floor: 0,
        solid: false,
      },
      ctx,
    );
    expect(hazard.position.x).toBeCloseTo(8.5, 4);
    expect(hazard.position.z).toBeCloseTo(4.35, 4);

    ctx.materials.dispose();
  });

  it('includes warm emissive flame meshes on candleCluster', () => {
    const ctx = makeContext();
    const cluster = buildPropVisual(
      {
        id: 'chapel-candles',
        kind: 'candleCluster',
        x: 0,
        z: 0,
        width: 0.6,
        height: 0.5,
        depth: 0.6,
        color: '#d8cfb8',
        floor: 0,
      },
      ctx,
    );

    const flameMeshes: THREE.Mesh[] = [];
    cluster.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
        flameMeshes.push(obj);
      }
    });
    expect(flameMeshes.length).toBeGreaterThanOrEqual(2);
    ctx.materials.dispose();
  });

  it('builds rug, paperScatter, and oilStain decals with castShadow disabled', () => {
    const ctx = makeContext();
    for (const kind of ['rug', 'paperScatter', 'oilStain'] as const) {
      const group = buildPropVisual(
        {
          id: `decal-${kind}`,
          kind,
          x: 2,
          z: -3,
          width: 2.2,
          height: 0.04,
          depth: 1.6,
          color: '#6d2e28',
          floor: 0,
        },
        ctx,
      );
      let count = 0;
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          count += 1;
          expect(obj.castShadow).toBe(false);
        }
      });
      expect(count).toBeGreaterThanOrEqual(1);
    }
    ctx.materials.dispose();
  });
});
