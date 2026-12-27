import * as THREE from 'three';

export interface PlayerVisual {
  root: THREE.Group;
  setState(x: number, y: number, z: number, yaw: number, crouched: boolean, dt: number): void;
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
      ringMat.color.setHex(crouched ? 0x58c4d4 : 0x89a9ba);
      ringMat.opacity = 0.5 + crouchBlend * 0.28;
      ring.scale.setScalar(1 - crouchBlend * 0.12);
    },
  };
}
