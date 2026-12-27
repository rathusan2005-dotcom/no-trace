import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export const NOIR_BLOOM_CONFIG = {
  threshold: 0.82,
  strength: 0.26,
  radius: 0.35,
} as const;

export const NoirGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignetteStrength: { value: 0.28 },
    uContrast: { value: 1.02 },
    uShadowTint: { value: new THREE.Vector3(0.95, 1.0, 1.06) },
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
    uniform vec3 uShadowTint;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Gentle scene-referred contrast around darker noir pivot without crushing shadows
      col = max(vec3(0.0), (col - 0.14) * uContrast + 0.14);

      // Gentle cool slate-teal tint in deep shadows only
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shadowMask = clamp(1.0 - smoothstep(0.02, 0.4, luma), 0.0, 1.0);
      col *= mix(vec3(1.0), uShadowTint, shadowMask * 0.55);

      // Restrained noir radial vignette
      vec2 centered = vUv - 0.5;
      float dist = length(centered) * 1.4142;
      float vig = 1.0 - smoothstep(0.58, 1.12, dist) * uVignetteStrength;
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
