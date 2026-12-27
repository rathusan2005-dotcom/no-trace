import { describe, expect, it } from 'vitest';
import {
  NOIR_BLOOM_CONFIG,
  NoirGradeShader,
} from '../src/scene/postProcessing';

describe('noir post-processing configuration', () => {
  it('keeps selective bloom threshold >= 0.80 and strength <= 0.35 to prevent haze', () => {
    expect(NOIR_BLOOM_CONFIG.threshold).toBeGreaterThanOrEqual(0.8);
    expect(NOIR_BLOOM_CONFIG.strength).toBeLessThanOrEqual(0.35);
    expect(NOIR_BLOOM_CONFIG.strength).toBeGreaterThan(0);
    expect(NOIR_BLOOM_CONFIG.radius).toBeGreaterThan(0);
  });

  it('defines NoirGradeShader uniforms and GLSL sources', () => {
    expect(typeof NoirGradeShader.vertexShader).toBe('string');
    expect(typeof NoirGradeShader.fragmentShader).toBe('string');
    expect(NoirGradeShader.uniforms.tDiffuse).toBeDefined();
    expect(NoirGradeShader.uniforms.uVignetteStrength).toBeDefined();
    expect(NoirGradeShader.uniforms.uContrast).toBeDefined();
    expect(NoirGradeShader.uniforms.uShadowTint).toBeDefined();
  });
});
