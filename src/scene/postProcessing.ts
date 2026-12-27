import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export const NOIR_BLOOM_CONFIG = {
  threshold: 0.88,
  strength: 0.46,
  radius: 0.72,
} as const;

export const NoirGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignetteStrength: { value: 0.34 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.18 },
    uGrainStrength: { value: 0.022 },
    uShadowTint: { value: new THREE.Vector3(0.84, 0.98, 1.08) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uGrainStrength;
    uniform vec3 uShadowTint;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Scene-referred contrast preserving dark readability
      col = max(vec3(0.0), (col - 0.14) * uContrast + 0.14);

      // Richer color saturation (warm sodium amber, crimson room, Prussian-teal shadows)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = max(vec3(0.0), mix(vec3(luma), col, uSaturation));

      // Deep cool Prussian-teal tint in shadows (06-alley-ambience-grading inspo)
      float shadowMask = clamp(1.0 - smoothstep(0.02, 0.42, luma), 0.0, 1.0);
      col *= mix(vec3(1.0), uShadowTint, shadowMask * 0.65);

      // Subtle tactile film grit
      float grain = (hash12(vUv * 1280.0) - 0.5) * uGrainStrength;
      col = max(vec3(0.0), col + grain);

      // Restrained noir radial vignette
      vec2 centered = vUv - 0.5;
      float dist = length(centered) * 1.4142;
      float vig = 1.0 - smoothstep(0.56, 1.12, dist) * uVignetteStrength;
      col *= vig;

      gl_FragColor = vec4(col, texel.a);
    }
  `,
};

export interface NoirPostProcessor {
  render(): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

export function createNoirPostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
): NoirPostProcessor {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(safeW, safeH);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(safeW, safeH),
    NOIR_BLOOM_CONFIG.strength,
    NOIR_BLOOM_CONFIG.radius,
    NOIR_BLOOM_CONFIG.threshold,
  );
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(NoirGradeShader);
  composer.addPass(gradePass);

  // Single AgXToneMapping + sRGB output conversion pass
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    render() {
      composer.render();
    },
    setSize(nextW: number, nextH: number) {
      const w = Math.max(1, nextW);
      const h = Math.max(1, nextH);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    },
    dispose() {
      bloomPass.dispose();
      composer.dispose();
    },
  };
}
