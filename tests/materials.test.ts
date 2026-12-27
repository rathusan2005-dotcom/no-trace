import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  ALL_MATERIAL_KEYS,
  createMaterialRegistry,
} from '../src/scene/materials';

describe('createMaterialRegistry', () => {
  it('exposes all 16 required MaterialKey entries', () => {
    expect(ALL_MATERIAL_KEYS.length).toBe(16);
    const expected = [
      'asphaltWet',
      'corrugatedSteel',
      'chainLink',
      'weatheredBrick',
      'peelingPlaster',
      'agedStone',
      'wornWoodPlank',
      'cobbleAlley',
      'pouredConcrete',
      'metalGrating',
      'rollingShutter',
      'hazardTrim',
      'tileInterior',
      'snowPacked',
      'snowDrift',
      'frostedConcrete',
    ];
    for (const key of expected) {
      expect(ALL_MATERIAL_KEYS).toContain(key);
    }
  });

  it('builds valid MeshStandardMaterials safely in headless Node for every key', () => {
    const registry = createMaterialRegistry();
    for (const key of ALL_MATERIAL_KEYS) {
      const mat = registry.createSurfaceMaterial(key);
      expect(mat).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(Number.isFinite(mat.roughness)).toBe(true);
      expect(Number.isFinite(mat.metalness)).toBe(true);
    }
    expect(registry.getContactShadowTexture()).toBeNull();
    expect(() => registry.dispose()).not.toThrow();
  });

  it('honors color and opacity overrides and configures chainLink as transparent DoubleSide', () => {
    const registry = createMaterialRegistry();
    const tinted = registry.createSurfaceMaterial('corrugatedSteel', {
      color: '#aabbcc',
      opacity: 0.6,
      transparent: true,
      repeatX: 3,
      repeatY: 2,
    });
    expect(tinted.color.getHexString()).toBe('aabbcc');
    expect(tinted.opacity).toBeCloseTo(0.6, 4);
    expect(tinted.transparent).toBe(true);

    const fence = registry.createSurfaceMaterial('chainLink');
    expect(fence.transparent).toBe(true);
    expect(fence.side).toBe(THREE.DoubleSide);

    registry.dispose();
  });
});
