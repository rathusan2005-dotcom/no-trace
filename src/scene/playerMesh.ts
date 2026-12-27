import * as THREE from 'three';

export interface PlayerVisual {
  root: THREE.Group;
  setState(x: number, y: number, z: number, yaw: number, crouched: boolean, dt: number): void;
  setFlashlight(enabled: boolean): void;
}

function addInkOutline(mesh: THREE.Mesh, color = 0x05070a): void {
  const edges = new THREE.EdgesGeometry(mesh.geometry, 25);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }),
  );
  mesh.add(line);
}

export function createPlayerMesh(): PlayerVisual {
  const root = new THREE.Group();
  root.name = 'player-root';

  // Tactical ground ring + subtle facing chevron for crisp silhouette readability
  const ringGeo = new THREE.RingGeometry(0.38, 0.45, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x89a9ba,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.03;
  root.add(ring);

  // Always-visible X-ray pass ring so the player is never lost behind buildings/containers
  const xrayRingMat = new THREE.MeshBasicMaterial({
    color: 0x89a9ba,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });
  const xrayRing = new THREE.Mesh(ringGeo, xrayRingMat);
  xrayRing.name = 'player-xray-ring';
  xrayRing.position.y = 0.035;
  xrayRing.renderOrder = 30;
  root.add(xrayRing);

  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(0, 0.72);
  chevronShape.lineTo(-0.16, 0.5);
  chevronShape.lineTo(0.16, 0.5);
  chevronShape.closePath();
  const chevronGeo = new THREE.ShapeGeometry(chevronShape);
  chevronGeo.rotateX(Math.PI / 2);
  const chevronMat = new THREE.MeshBasicMaterial({
    color: 0xffad4d,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const chevron = new THREE.Mesh(chevronGeo, chevronMat);
  chevron.position.y = 0.035;
  root.add(chevron);

  // Always-visible facing chevron X-ray pass
  const xrayChevronMat = new THREE.MeshBasicMaterial({
    color: 0xffad4d,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });
  const xrayChevron = new THREE.Mesh(chevronGeo, xrayChevronMat);
  xrayChevron.name = 'player-xray-chevron';
  xrayChevron.position.y = 0.04;
  xrayChevron.renderOrder = 31;
  root.add(xrayChevron);

  // Articulated body pivot so crouch smoothly compresses and tilts forward
  const body = new THREE.Group();
  root.add(body);

  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x1b242d,
    roughness: 0.72,
    metalness: 0.15,
  });
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x2a3946,
    emissive: 0x162430,
    emissiveIntensity: 0.45,
    roughness: 0.65,
    metalness: 0.2,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xb7c6d0,
    roughness: 0.6,
    metalness: 0.05,
  });
  const weaponMat = new THREE.MeshStandardMaterial({
    color: 0x10151b,
    roughness: 0.4,
    metalness: 0.65,
  });

  // Legs / lower coat
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.34), coatMat);
  legs.position.y = 0.34;
  legs.castShadow = true;
  legs.receiveShadow = true;
  addInkOutline(legs);
  body.add(legs);

  // Upper torso / tactical shoulders
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.66, 0.38), shoulderMat);
  torso.position.y = 0.98;
  torso.castShadow = true;
  torso.receiveShadow = true;
  addInkOutline(torso);
  body.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), headMat);
  head.position.y = 1.5;
  head.castShadow = true;
  addInkOutline(head);
  body.add(head);

  // Forward-aiming arm + suppressed pistol silhouette along +Z
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.46), coatMat);
  arm.position.set(0.24, 1.06, 0.28);
  arm.castShadow = true;
  addInkOutline(arm);
  body.add(arm);

  const pistol = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.38), weaponMat);
  pistol.position.set(0.24, 1.07, 0.62);
  pistol.castShadow = true;
  addInkOutline(pistol);
  body.add(pistol);

  // --- TOGGLABLE TACTICAL FLASHLIGHT (rotates with player yaw, lowers on crouch) ---
  const flashlight = new THREE.SpotLight(
    0xdceeff,
    0,
    19,
    Math.PI * 0.22,
    0.68,
    1.45,
  );
  flashlight.name = 'player-flashlight';
  flashlight.castShadow = false;
  flashlight.position.set(0.22, 1.08, 0.55);
  const flashTarget = new THREE.Object3D();
  flashTarget.position.set(0.22, 0.3, 9.0);
  body.add(flashlight, flashTarget);
  flashlight.target = flashTarget;

  // Soft additive volumetric flashlight beam cone
  const beamLen = 7.5;
  const beamGeo = new THREE.ConeGeometry(2.3, beamLen, 20, 1, true);
  beamGeo.translate(0, -beamLen * 0.5, 0);
  const beamDir = new THREE.Vector3(0, -0.78, 8.45).normalize();
  beamGeo.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), beamDir),
  );
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xcce4ff) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float vert = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        float edge = pow(abs(dot(vNormalView, vViewDir)), 1.6);
        float alpha = vert * edge * 0.14;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const flashBeam = new THREE.Mesh(beamGeo, beamMat);
  flashBeam.name = 'player-flashlight-beam';
  flashBeam.position.set(0.22, 1.08, 0.55);
  flashBeam.visible = false;
  body.add(flashBeam);

  let crouchBlend = 0;

  return {
    root,

    setState(x: number, y: number, z: number, yaw: number, crouched: boolean, dt: number) {
      root.position.set(x, y, z);
      root.rotation.y = yaw;

      const targetBlend = crouched ? 1 : 0;
      const alpha = 1 - Math.exp(-14 * Math.max(0.001, dt));
      crouchBlend += (targetBlend - crouchBlend) * alpha;

      // Compress posture & lean slightly forward when crouched
      body.scale.set(1 + crouchBlend * 0.06, 1 - crouchBlend * 0.34, 1 + crouchBlend * 0.08);
      body.rotation.x = crouchBlend * 0.18;

      // Shift tactical ring tint between standing slate and stealth teal
      const ringHex = crouched ? 0x58c4d4 : 0x89a9ba;
      ringMat.color.setHex(ringHex);
      ringMat.opacity = 0.5 + crouchBlend * 0.28;
      ring.scale.setScalar(1 - crouchBlend * 0.12);

      xrayRingMat.color.setHex(ringHex);
      xrayRingMat.opacity = 0.36 + crouchBlend * 0.16;
      xrayRing.scale.setScalar(1 - crouchBlend * 0.12);
    },

    setFlashlight(enabled: boolean) {
      flashlight.intensity = enabled ? 92 : 0;
      flashBeam.visible = enabled;
    },
  };
}
